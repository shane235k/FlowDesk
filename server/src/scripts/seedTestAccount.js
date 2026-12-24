import 'dotenv/config';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import env from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../modules/users/user.model.js';
import Workspace from '../modules/workspaces/workspace.model.js';
import WorkspaceMember from '../modules/memberships/workspaceMember.model.js';
import Invitation from '../modules/invitations/invitation.model.js';
import Project from '../modules/projects/project.model.js';
import Task from '../modules/tasks/task.model.js';
import Comment from '../modules/comments/comment.model.js';
import Attachment from '../modules/attachments/attachment.model.js';
import ActivityLog from '../modules/activity/activity.model.js';
import Notification from '../modules/notifications/notification.model.js';

const TARGET_EMAIL = 'test@mail.com';
const TARGET_PASSWORD = 'fdesktest';
const TARGET_NAME = 'Test User';

function daysFromNow(days, hourUtc = 12) {
  const d = new Date();
  d.setUTCHours(hourUtc, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function makeSlug(name) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

async function purgeExistingAccount() {
  const existingUsers = await User.find({
    email: { $regex: `^${TARGET_EMAIL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
  }).lean();

  const oldUserIds = existingUsers.map((u) => u._id);

  const ownedWorkspaces =
    oldUserIds.length > 0
      ? await Workspace.find({ ownerId: { $in: oldUserIds } }).lean()
      : [];
  const ownedWsIds = ownedWorkspaces.map((w) => w._id);

  // Track any other projects where this user was manager so we never leave dangling managerId
  const externalManagedProjects =
    oldUserIds.length > 0
      ? await Project.find({
          workspaceId: { $nin: ownedWsIds },
          managerId: { $in: oldUserIds },
        }).lean()
      : [];

  const removed = {
    notifications: 0,
    activityLogs: 0,
    attachments: 0,
    comments: 0,
    tasks: 0,
    invitations: 0,
    projects: 0,
    memberships: 0,
    workspaces: 0,
    users: 0,
    externalRefsCleaned: 0,
  };

  // Delete notifications
  const notifOr = [];
  if (ownedWsIds.length > 0) notifOr.push({ workspaceId: { $in: ownedWsIds } });
  if (oldUserIds.length > 0) {
    notifOr.push({ recipientId: { $in: oldUserIds } });
    notifOr.push({ actorId: { $in: oldUserIds } });
  }
  if (notifOr.length > 0) {
    const r = await Notification.deleteMany({ $or: notifOr });
    removed.notifications = r.deletedCount;
  }

  // Delete activity logs
  const actOr = [];
  if (ownedWsIds.length > 0) actOr.push({ workspaceId: { $in: ownedWsIds } });
  if (oldUserIds.length > 0) actOr.push({ actorId: { $in: oldUserIds } });
  if (actOr.length > 0) {
    const r = await ActivityLog.deleteMany({ $or: actOr });
    removed.activityLogs = r.deletedCount;
  }

  // Delete attachments
  const attOr = [];
  if (ownedWsIds.length > 0) attOr.push({ workspaceId: { $in: ownedWsIds } });
  if (oldUserIds.length > 0) attOr.push({ uploadedBy: { $in: oldUserIds } });
  if (attOr.length > 0) {
    const r = await Attachment.deleteMany({ $or: attOr });
    removed.attachments = r.deletedCount;
  }

  // Delete comments + clean mentions in external comments
  const commentOr = [];
  if (ownedWsIds.length > 0) commentOr.push({ workspaceId: { $in: ownedWsIds } });
  if (oldUserIds.length > 0) commentOr.push({ authorId: { $in: oldUserIds } });
  if (commentOr.length > 0) {
    const r = await Comment.deleteMany({ $or: commentOr });
    removed.comments = r.deletedCount;
  }
  if (oldUserIds.length > 0) {
    const r = await Comment.updateMany(
      { mentions: { $in: oldUserIds } },
      { $pull: { mentions: { $in: oldUserIds } } }
    );
    removed.externalRefsCleaned += r.modifiedCount;
  }

  // Delete tasks in owned workspaces + unassign in external workspaces
  if (ownedWsIds.length > 0) {
    const r = await Task.deleteMany({ workspaceId: { $in: ownedWsIds } });
    removed.tasks = r.deletedCount;
  }
  if (oldUserIds.length > 0) {
    const r = await Task.updateMany(
      { workspaceId: { $nin: ownedWsIds }, assigneeId: { $in: oldUserIds } },
      { $set: { assigneeId: null } }
    );
    removed.externalRefsCleaned += r.modifiedCount;
  }

  // Delete invitations
  const invOr = [{ email: TARGET_EMAIL }];
  if (ownedWsIds.length > 0) invOr.push({ workspaceId: { $in: ownedWsIds } });
  if (oldUserIds.length > 0) invOr.push({ invitedBy: { $in: oldUserIds } });
  const invRes = await Invitation.deleteMany({ $or: invOr });
  removed.invitations = invRes.deletedCount;

  // Delete owned projects + pull from external project memberIds
  if (ownedWsIds.length > 0) {
    const r = await Project.deleteMany({ workspaceId: { $in: ownedWsIds } });
    removed.projects = r.deletedCount;
  }
  if (oldUserIds.length > 0) {
    const r = await Project.updateMany(
      { workspaceId: { $nin: ownedWsIds }, memberIds: { $in: oldUserIds } },
      { $pull: { memberIds: { $in: oldUserIds } } }
    );
    removed.externalRefsCleaned += r.modifiedCount;

    // Reassign managerId to parent workspace owner on any external project managed by oldUser
    for (const extProj of externalManagedProjects) {
      const parentWs = await Workspace.findById(extProj.workspaceId).lean();
      if (parentWs && parentWs.ownerId) {
        await Project.updateOne(
          { _id: extProj._id },
          {
            $set: { managerId: parentWs.ownerId },
            $addToSet: { memberIds: parentWs.ownerId },
          }
        );
        removed.externalRefsCleaned += 1;
      }
    }
  }

  // Delete memberships
  const memOr = [];
  if (ownedWsIds.length > 0) memOr.push({ workspaceId: { $in: ownedWsIds } });
  if (oldUserIds.length > 0) memOr.push({ userId: { $in: oldUserIds } });
  if (memOr.length > 0) {
    const r = await WorkspaceMember.deleteMany({ $or: memOr });
    removed.memberships = r.deletedCount;
  }

  // Delete owned workspaces
  if (ownedWsIds.length > 0) {
    const r = await Workspace.deleteMany({ _id: { $in: ownedWsIds } });
    removed.workspaces = r.deletedCount;
  }

  // Delete user accounts
  if (oldUserIds.length > 0) {
    const r = await User.deleteMany({ _id: { $in: oldUserIds } });
    removed.users = r.deletedCount;
  }

  return removed;
}

async function seedFreshData() {
  const passwordHash = await bcrypt.hash(TARGET_PASSWORD, 12);
  const now = new Date();

  const user = await User.create({
    name: TARGET_NAME,
    email: TARGET_EMAIL,
    passwordHash,
    avatarUrl: '',
    preferences: {
      timezone: 'Asia/Kolkata',
      emailNotifications: true,
    },
    tokenVersion: 0,
    isOnboarded: true,
    onboardedAt: now,
  });

  // 2 Workspaces (sole owner, zero collaborators)
  const studioWs = await Workspace.create({
    name: 'FlowDesk Studio',
    slug: makeSlug('FlowDesk Studio'),
    description: 'Primary product engineering, mobile, infrastructure, and documentation workspace.',
    ownerId: user._id,
    settings: { allowMemberInvites: false },
  });

  const personalWs = await Workspace.create({
    name: 'Personal Roadmap',
    slug: makeSlug('Personal Roadmap'),
    description: 'Solo planning workspace for architecture study, experiments, and quarterly goals.',
    ownerId: user._id,
    settings: { allowMemberInvites: false },
  });

  await WorkspaceMember.insertMany([
    {
      workspaceId: studioWs._id,
      userId: user._id,
      role: 'Owner',
      status: 'active',
      joinedAt: daysFromNow(-60),
    },
    {
      workspaceId: personalWs._id,
      userId: user._id,
      role: 'Owner',
      status: 'active',
      joinedAt: daysFromNow(-30),
    },
  ]);

  const projectDefs = [
    // FlowDesk Studio (5 projects covering all 5 valid statuses)
    {
      workspace: studioWs,
      key: 'CORE',
      name: 'Core Platform v2',
      description: 'Authentication hardening, RBAC enforcement, task views, and real-time sync.',
      status: 'Active',
      startDate: daysFromNow(-25),
      dueDate: daysFromNow(28),
    },
    {
      workspace: studioWs,
      key: 'MOB',
      name: 'Mobile Companion',
      description: 'Responsive mobile task workflows, push alerts, and offline queue design.',
      status: 'Active',
      startDate: daysFromNow(-14),
      dueDate: daysFromNow(42),
    },
    {
      workspace: studioWs,
      key: 'WEB',
      name: 'Public Site & Docs',
      description: 'Landing page, translucent glass navbar, pricing, and developer documentation.',
      status: 'Completed',
      startDate: daysFromNow(-35),
      dueDate: daysFromNow(-3),
    },
    {
      workspace: studioWs,
      key: 'INFRA',
      name: 'Cloud Infrastructure',
      description: 'Render API hosting, Vercel CDN setup, Atlas backups, and monitoring.',
      status: 'On Hold',
      startDate: daysFromNow(-10),
      dueDate: daysFromNow(60),
    },
    {
      workspace: studioWs,
      key: 'LEGACY',
      name: 'v1 Migration Archive',
      description: 'Completed legacy prototype retained strictly for historical reference.',
      status: 'Archived',
      startDate: daysFromNow(-90),
      dueDate: daysFromNow(-40),
    },
    // Personal Roadmap (2 projects)
    {
      workspace: personalWs,
      key: 'LEARN',
      name: 'System Design Study',
      description: 'Distributed locks, caching layers, indexing strategies, and API rate limiting.',
      status: 'Active',
      startDate: daysFromNow(-10),
      dueDate: daysFromNow(30),
    },
    {
      workspace: personalWs,
      key: 'LABS',
      name: 'Automation Labs',
      description: 'Prototyping notification digests, webhook triggers, and smart task triage.',
      status: 'Planning',
      startDate: daysFromNow(3),
      dueDate: daysFromNow(45),
    },
  ];

  const projectsByKey = {};
  for (const def of projectDefs) {
    const project = await Project.create({
      workspaceId: def.workspace._id,
      key: def.key,
      name: def.name,
      description: def.description,
      managerId: user._id,
      memberIds: [user._id],
      status: def.status,
      startDate: def.startDate,
      dueDate: def.dueDate,
      taskCounter: 0,
      createdBy: user._id,
    });
    projectsByKey[def.key] = project;
  }

  // 38 consistent tasks across all 7 projects, all 4 statuses, all 4 types, and all 5 priorities
  const taskDefs = [
    // CORE — 10 tasks
    {
      projectKey: 'CORE',
      title: 'Workspace Isolation & RBAC Epic',
      description: 'End-to-end enforcement of workspace boundaries, project membership, and role checks.',
      type: 'Epic',
      status: 'In Progress',
      priority: 'Highest',
      assigned: true,
      labels: ['epic', 'security', 'rbac'],
      startDate: daysFromNow(-20),
      dueDate: daysFromNow(12),
      checklist: [
        { title: 'Verify workspaceId derivation from parent Project', completed: true },
        { title: 'Audit Member status transition guardrails', completed: true },
        { title: 'Confirm cross-workspace 403 responses', completed: false },
      ],
    },
    {
      projectKey: 'CORE',
      title: 'Persist onboarding completion on User model',
      description: 'Store isOnboarded and onboardedAt in MongoDB and backfill active workspace members.',
      type: 'Story',
      status: 'Done',
      priority: 'High',
      assigned: true,
      labels: ['auth', 'onboarding'],
      startDate: daysFromNow(-18),
      dueDate: daysFromNow(-8),
    },
    {
      projectKey: 'CORE',
      title: 'Eliminate duplicate task insertion on socket events',
      description: 'Deduplicate optimistic task records against incoming task:created WebSocket payloads.',
      type: 'Bug',
      status: 'Done',
      priority: 'Highest',
      assigned: true,
      labels: ['bug', 'realtime'],
      startDate: daysFromNow(-14),
      dueDate: daysFromNow(-6),
    },
    {
      projectKey: 'CORE',
      title: 'Upgrade priority enum to 5-level Jira scale',
      description: 'Replace Urgent with Lowest, Low, Medium, High, and Highest with unique SVG indicators.',
      type: 'Task',
      status: 'Done',
      priority: 'Medium',
      assigned: true,
      labels: ['ui', 'schema'],
      startDate: daysFromNow(-11),
      dueDate: daysFromNow(-4),
    },
    {
      projectKey: 'CORE',
      title: 'Audit overdue reminder scheduler deduplication keys',
      description: 'Prevent duplicate task_overdue notifications across repeated 15-minute scheduler ticks.',
      type: 'Task',
      status: 'In Progress',
      priority: 'Highest',
      assigned: true,
      labels: ['backend', 'scheduler'],
      startDate: daysFromNow(-7),
      dueDate: daysFromNow(-2), // Overdue
      checklist: [
        { title: 'Inspect UTC midnight boundary handling', completed: true },
        { title: 'Verify unique sparse index on dedupeKey', completed: false },
      ],
    },
    {
      projectKey: 'CORE',
      title: 'As a user, I can inspect tasks on a full-width detail page',
      description: 'Two-column layout with inline title/description editing, details card, and comments.',
      type: 'Story',
      status: 'In Review',
      priority: 'High',
      assigned: true,
      labels: ['frontend', 'ux'],
      startDate: daysFromNow(-6),
      dueDate: daysFromNow(1), // Due soon
    },
    {
      projectKey: 'CORE',
      title: 'Add GitHub-style autocomplete for invite search',
      description: 'Show up to 5 non-member user suggestions with avatar previews.',
      type: 'Story',
      status: 'In Review',
      priority: 'Medium',
      assigned: true,
      labels: ['frontend', 'invitations'],
      startDate: daysFromNow(-5),
      dueDate: daysFromNow(3),
    },
    {
      projectKey: 'CORE',
      title: 'Optimize workspace analytics aggregation pipeline',
      description: 'Avoid redundant lookups when computing project completion and member workload.',
      type: 'Task',
      status: 'To Do',
      priority: 'Medium',
      assigned: true,
      labels: ['backend', 'performance'],
      startDate: daysFromNow(1),
      dueDate: daysFromNow(11),
    },
    {
      projectKey: 'CORE',
      title: 'Fix calendar tooltip clipping on mobile viewports',
      description: 'Ensure long task titles wrap gracefully inside compact month-grid cells.',
      type: 'Bug',
      status: 'To Do',
      priority: 'Low',
      assigned: false,
      labels: ['bug', 'responsive'],
      startDate: daysFromNow(2),
      dueDate: daysFromNow(9),
    },
    {
      projectKey: 'CORE',
      title: 'Consolidate unused CSS utility tokens',
      description: 'Prune deprecated variables after scaling typography and spacing tokens.',
      type: 'Task',
      status: 'To Do',
      priority: 'Lowest',
      assigned: true,
      labels: ['cleanup', 'css'],
      startDate: null,
      dueDate: null, // Unscheduled
    },

    // MOB — 7 tasks
    {
      projectKey: 'MOB',
      title: 'Mobile Offline Task Queue Epic',
      description: 'Design optimistic queuing and conflict resolution for intermittent mobile networks.',
      type: 'Epic',
      status: 'In Progress',
      priority: 'High',
      assigned: true,
      labels: ['epic', 'mobile'],
      startDate: daysFromNow(-10),
      dueDate: daysFromNow(21),
      checklist: [
        { title: 'Define version conflict retry policy', completed: true },
        { title: 'Design pending-sync banner UI', completed: false },
      ],
    },
    {
      projectKey: 'MOB',
      title: 'As a mobile user, I can switch Board columns by swipe',
      description: 'Gesture-friendly horizontal paging across To Do, In Progress, In Review, and Done.',
      type: 'Story',
      status: 'To Do',
      priority: 'High',
      assigned: true,
      labels: ['mobile', 'kanban'],
      startDate: daysFromNow(1),
      dueDate: daysFromNow(14),
    },
    {
      projectKey: 'MOB',
      title: 'Compact notification drawer for phone viewports',
      description: 'Full-width bottom sheet displaying unread task and invitation alerts.',
      type: 'Story',
      status: 'In Progress',
      priority: 'Medium',
      assigned: true,
      labels: ['mobile', 'notifications'],
      startDate: daysFromNow(-4),
      dueDate: daysFromNow(2), // Due soon
    },
    {
      projectKey: 'MOB',
      title: 'Fix sidebar drawer backdrop scroll bleed on iOS Safari',
      description: 'Lock background body scroll while mobile navigation drawer is expanded.',
      type: 'Bug',
      status: 'In Progress',
      priority: 'High',
      assigned: true,
      labels: ['bug', 'mobile'],
      startDate: daysFromNow(-6),
      dueDate: daysFromNow(-1), // Overdue
    },
    {
      projectKey: 'MOB',
      title: 'Profile touch-target sizing on DatePickerButton',
      description: 'Confirm all date pills maintain accessible tap targets at 375px width.',
      type: 'Task',
      status: 'Done',
      priority: 'Low',
      assigned: true,
      labels: ['a11y', 'mobile'],
      startDate: daysFromNow(-12),
      dueDate: daysFromNow(-5),
    },
    {
      projectKey: 'MOB',
      title: 'Benchmark Timeline horizontal scroll at 60fps',
      description: 'Profile layout recalculation cost with 50+ concurrent scheduled tasks.',
      type: 'Task',
      status: 'In Review',
      priority: 'Medium',
      assigned: true,
      labels: ['performance'],
      startDate: daysFromNow(-3),
      dueDate: daysFromNow(5),
    },
    {
      projectKey: 'MOB',
      title: 'Draft mobile empty-state copy guidelines',
      description: 'Keep empty-state titles concise across compact screen widths.',
      type: 'Task',
      status: 'To Do',
      priority: 'Lowest',
      assigned: false,
      labels: ['docs', 'mobile'],
      startDate: null,
      dueDate: null,
    },

    // WEB — 5 tasks (Completed project, all Done = 100%)
    {
      projectKey: 'WEB',
      title: 'Public Landing Page & Hero Blend Epic',
      description: 'Atmospheric blue-to-white hero blend with floating translucent glass navbar.',
      type: 'Epic',
      status: 'Done',
      priority: 'High',
      assigned: true,
      labels: ['epic', 'design'],
      startDate: daysFromNow(-32),
      dueDate: daysFromNow(-15),
    },
    {
      projectKey: 'WEB',
      title: 'Build Features, Solutions, Pricing, and About pages',
      description: 'Consistent white and #1868DB static pages with session-aware auth actions.',
      type: 'Story',
      status: 'Done',
      priority: 'High',
      assigned: true,
      labels: ['frontend', 'marketing'],
      startDate: daysFromNow(-24),
      dueDate: daysFromNow(-10),
    },
    {
      projectKey: 'WEB',
      title: 'Redesign split-screen Login & Register page',
      description: 'Narrow white single-page form with flat polar-grid geometric artwork panel.',
      type: 'Story',
      status: 'Done',
      priority: 'Medium',
      assigned: true,
      labels: ['frontend', 'auth'],
      startDate: daysFromNow(-18),
      dueDate: daysFromNow(-6),
    },
    {
      projectKey: 'WEB',
      title: 'Add Vercel SPA rewrite configuration',
      description: 'Ensure client/vercel.json routes all deep links back to index.html.',
      type: 'Task',
      status: 'Done',
      priority: 'High',
      assigned: true,
      labels: ['deployment'],
      startDate: daysFromNow(-10),
      dueDate: daysFromNow(-4),
    },
    {
      projectKey: 'WEB',
      title: 'Replace SVG placeholder logos with brand PNG',
      description: 'Update sidebar, public navbar, auth panel, onboarding, and favicon.',
      type: 'Task',
      status: 'Done',
      priority: 'Low',
      assigned: true,
      labels: ['branding'],
      startDate: daysFromNow(-8),
      dueDate: daysFromNow(-3),
    },

    // INFRA — 4 tasks (On Hold)
    {
      projectKey: 'INFRA',
      title: 'Configure Render proxy headers and health endpoint',
      description: 'Enable trust proxy = 1 and expose /api/v1/health for Render monitoring.',
      type: 'Task',
      status: 'Done',
      priority: 'High',
      assigned: true,
      labels: ['devops', 'render'],
      startDate: daysFromNow(-8),
      dueDate: daysFromNow(-2),
    },
    {
      projectKey: 'INFRA',
      title: 'Evaluate object storage migration for attachments',
      description: 'Document tradeoffs for moving beyond ephemeral local disk on free tier.',
      type: 'Story',
      status: 'To Do',
      priority: 'Medium',
      assigned: true,
      labels: ['storage', 'architecture'],
      startDate: daysFromNow(4),
      dueDate: daysFromNow(25),
    },
    {
      projectKey: 'INFRA',
      title: 'Automate nightly MongoDB Atlas backup verification',
      description: 'Schedule restore drills into isolated staging database.',
      type: 'Task',
      status: 'To Do',
      priority: 'High',
      assigned: true,
      labels: ['database', 'backups'],
      startDate: daysFromNow(7),
      dueDate: daysFromNow(32),
    },
    {
      projectKey: 'INFRA',
      title: 'Review rate-limit thresholds for production traffic',
      description: 'Fine-tune auth limiter windows behind shared NAT IP addresses.',
      type: 'Bug',
      status: 'To Do',
      priority: 'Low',
      assigned: false,
      labels: ['security'],
      startDate: null,
      dueDate: null,
    },

    // LEGACY — 3 tasks (Archived project, all Done)
    {
      projectKey: 'LEGACY',
      title: 'Migrate prototype task schema to Mongoose',
      description: 'Move JSON fixtures into normalized MongoDB collections.',
      type: 'Epic',
      status: 'Done',
      priority: 'High',
      assigned: true,
      labels: ['archive', 'migration'],
      startDate: daysFromNow(-88),
      dueDate: daysFromNow(-70),
    },
    {
      projectKey: 'LEGACY',
      title: 'Decommission legacy drawer-only task editor',
      description: 'Superseded by dedicated /projects/:projectId/tasks/:taskId page.',
      type: 'Task',
      status: 'Done',
      priority: 'Medium',
      assigned: true,
      labels: ['archive'],
      startDate: daysFromNow(-65),
      dueDate: daysFromNow(-50),
    },
    {
      projectKey: 'LEGACY',
      title: 'Archive initial environment audit report',
      description: 'Historical record preserved after project foundation sign-off.',
      type: 'Task',
      status: 'Done',
      priority: 'Lowest',
      assigned: true,
      labels: ['archive', 'docs'],
      startDate: daysFromNow(-48),
      dueDate: daysFromNow(-42),
    },

    // LEARN (Personal Roadmap) — 5 tasks
    {
      projectKey: 'LEARN',
      title: 'MongoDB Indexing & Aggregation Deep Dive',
      description: 'Study compound index prefix rules and ESR guideline using FlowDesk queries.',
      type: 'Epic',
      status: 'In Progress',
      priority: 'High',
      assigned: true,
      labels: ['mongodb', 'study'],
      startDate: daysFromNow(-8),
      dueDate: daysFromNow(14),
      checklist: [
        { title: 'Analyze explain() on task dashboard pipeline', completed: true },
        { title: 'Review partial unique index on pending invitations', completed: false },
      ],
    },
    {
      projectKey: 'LEARN',
      title: 'Compare standalone compensating writes vs replica transactions',
      description: 'Summarize consistency guarantees for workspace creation and member removal.',
      type: 'Story',
      status: 'Done',
      priority: 'Medium',
      assigned: true,
      labels: ['architecture'],
      startDate: daysFromNow(-9),
      dueDate: daysFromNow(-3),
    },
    {
      projectKey: 'LEARN',
      title: 'Practice WebSocket horizontal scaling patterns',
      description: 'Explore Redis adapter architecture for multi-node Socket.IO deployments.',
      type: 'Task',
      status: 'To Do',
      priority: 'Medium',
      assigned: true,
      labels: ['realtime', 'scaling'],
      startDate: daysFromNow(2),
      dueDate: daysFromNow(18),
    },
    {
      projectKey: 'LEARN',
      title: 'Fix local DNS notes for Atlas non-SRV URIs',
      description: 'Document how to extract shard hostnames when UDP TXT is blocked.',
      type: 'Task',
      status: 'In Review',
      priority: 'Low',
      assigned: true,
      labels: ['notes', 'mongodb'],
      startDate: daysFromNow(-2),
      dueDate: daysFromNow(2),
    },
    {
      projectKey: 'LEARN',
      title: 'Read OWASP file upload cheat sheet',
      description: 'Cross-check magic-byte validation and path traversal defenses.',
      type: 'Task',
      status: 'To Do',
      priority: 'High',
      assigned: true,
      labels: ['security'],
      startDate: daysFromNow(1),
      dueDate: daysFromNow(8),
    },

    // LABS (Personal Roadmap, Planning) — 4 tasks
    {
      projectKey: 'LABS',
      title: 'Smart Daily Digest Prototype',
      description: 'Explore summarizing overdue and upcoming deadlines into one concise notification.',
      type: 'Epic',
      status: 'To Do',
      priority: 'Medium',
      assigned: true,
      labels: ['epic', 'automation'],
      startDate: daysFromNow(4),
      dueDate: daysFromNow(30),
    },
    {
      projectKey: 'LABS',
      title: 'Design webhook payload schema for task updates',
      description: 'Define event versioning and HMAC signature headers.',
      type: 'Story',
      status: 'To Do',
      priority: 'Low',
      assigned: true,
      labels: ['webhooks', 'api'],
      startDate: daysFromNow(6),
      dueDate: daysFromNow(22),
    },
    {
      projectKey: 'LABS',
      title: 'Prototype keyboard command palette',
      description: 'Quick Cmd+K jump between projects, views, and tasks.',
      type: 'Story',
      status: 'To Do',
      priority: 'Medium',
      assigned: true,
      labels: ['ux', 'productivity'],
      startDate: daysFromNow(10),
      dueDate: daysFromNow(35),
    },
    {
      projectKey: 'LABS',
      title: 'Research CSV export sanitization rules',
      description: 'Guard exported cells against spreadsheet formula injection.',
      type: 'Task',
      status: 'To Do',
      priority: 'Lowest',
      assigned: true,
      labels: ['export', 'security'],
      startDate: daysFromNow(14),
      dueDate: daysFromNow(40),
    },
  ];

  const counters = {};
  const createdTasksByKey = {};
  const allTasks = [];

  for (const def of taskDefs) {
    const project = projectsByKey[def.projectKey];
    counters[def.projectKey] = (counters[def.projectKey] || 0) + 1;
    const taskNumber = counters[def.projectKey];
    const key = `${def.projectKey}-${taskNumber}`;

    const task = await Task.create({
      workspaceId: project.workspaceId,
      projectId: project._id,
      taskNumber,
      key,
      title: def.title,
      description: def.description,
      type: def.type,
      status: def.status,
      priority: def.priority,
      assigneeId: def.assigned ? user._id : null,
      reporterId: user._id,
      labels: def.labels || [],
      checklist: def.checklist || [],
      startDate: def.startDate,
      dueDate: def.dueDate,
      version: 0,
    });

    createdTasksByKey[key] = task;
    allTasks.push(task);
  }

  // Synchronize every Project.taskCounter exactly to actual created tasks
  for (const [key, count] of Object.entries(counters)) {
    await Project.updateOne(
      { _id: projectsByKey[key]._id },
      { $set: { taskCounter: count } }
    );
  }

  // Seed consistent comments authored strictly by test@mail.com (0 mentions)
  const commentDefs = [
    { taskKey: 'CORE-1', body: 'All workspace boundaries verified via integration suite. Next step is final review of cross-workspace negative tests.' },
    { taskKey: 'CORE-1', body: 'Confirmed Member status transition rule strictly blocks marking tasks Done.' },
    { taskKey: 'CORE-3', body: 'Fixed duplicate append by checking existing task IDs before prepending socket events.' },
    { taskKey: 'CORE-5', body: 'Need to double-check UTC day boundary calculation for Asia/Kolkata display timezone.' },
    { taskKey: 'CORE-6', body: 'Full-width grid feels much better on 1080p and ultrawide screens.' },
    { taskKey: 'CORE-7', body: 'Verified dropdown caps results at 5 non-member candidates and renders avatar fallback cleanly.' },
    { taskKey: 'MOB-1', body: 'Version field on Task enables optimistic locking when syncing offline updates.' },
    { taskKey: 'MOB-4', body: 'Reproduced scroll bleed on Safari; body overflow lock planned next.' },
    { taskKey: 'WEB-1', body: 'Hero image blends cleanly into #FFFFFF with the translucent glass navbar.' },
    { taskKey: 'INFRA-1', body: 'trust proxy = 1 and /api/v1/health verified ready for Render deployment.' },
    { taskKey: 'LEARN-1', body: 'Compound index { workspaceId: 1, assigneeId: 1, status: 1 } covers My Tasks efficiently.' },
    { taskKey: 'LEARN-4', body: 'Non-SRV Atlas connection string bypasses campus/ISP UDP TXT timeouts cleanly.' },
  ];

  const createdComments = [];
  for (const def of commentDefs) {
    const task = createdTasksByKey[def.taskKey];
    const comment = await Comment.create({
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      authorId: user._id,
      body: def.body,
      mentions: [],
      editedAt: null,
    });
    createdComments.push({ comment, task });
  }

  // Seed consistent ActivityLog records matching activityUtils.js ACTION_LABELS
  const activityEntries = [
    {
      workspaceId: studioWs._id,
      actorId: user._id,
      entityType: 'workspace',
      entityId: studioWs._id,
      action: 'workspace.created',
      metadata: { name: studioWs.name },
      createdAt: daysFromNow(-60),
    },
    {
      workspaceId: personalWs._id,
      actorId: user._id,
      entityType: 'workspace',
      entityId: personalWs._id,
      action: 'workspace.created',
      metadata: { name: personalWs.name },
      createdAt: daysFromNow(-30),
    },
    ...Object.values(projectsByKey).map((p, idx) => ({
      workspaceId: p.workspaceId,
      projectId: p._id,
      actorId: user._id,
      entityType: 'project',
      entityId: p._id,
      action: 'project.created',
      metadata: { name: p.name, key: p.key },
      createdAt: daysFromNow(-28 + idx * 2),
    })),
    ...allTasks.slice(0, 12).map((t, idx) => ({
      workspaceId: t.workspaceId,
      projectId: t.projectId,
      taskId: t._id,
      actorId: user._id,
      entityType: 'task',
      entityId: t._id,
      action: 'task.created',
      metadata: { key: t.key, title: t.title },
      createdAt: daysFromNow(-12 + Math.floor(idx / 2)),
    })),
    {
      workspaceId: createdTasksByKey['CORE-2'].workspaceId,
      projectId: createdTasksByKey['CORE-2'].projectId,
      taskId: createdTasksByKey['CORE-2']._id,
      actorId: user._id,
      entityType: 'task',
      entityId: createdTasksByKey['CORE-2']._id,
      action: 'task.status_changed',
      metadata: { key: 'CORE-2', from: 'In Review', to: 'Done' },
      createdAt: daysFromNow(-4),
    },
    {
      workspaceId: createdTasksByKey['CORE-6'].workspaceId,
      projectId: createdTasksByKey['CORE-6'].projectId,
      taskId: createdTasksByKey['CORE-6']._id,
      actorId: user._id,
      entityType: 'task',
      entityId: createdTasksByKey['CORE-6']._id,
      action: 'task.status_changed',
      metadata: { key: 'CORE-6', from: 'In Progress', to: 'In Review' },
      createdAt: daysFromNow(-1),
    },
    ...createdComments.slice(0, 5).map(({ comment, task }) => ({
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      actorId: user._id,
      entityType: 'comment',
      entityId: comment._id,
      action: 'comment.created',
      metadata: { key: task.key },
      createdAt: daysFromNow(-1),
    })),
  ];

  await ActivityLog.insertMany(activityEntries);

  // Seed self-addressed reminder notifications matching existing scheduler format
  const overdueCore5 = createdTasksByKey['CORE-5'];
  const overdueMob4 = createdTasksByKey['MOB-4'];
  const dueSoonCore6 = createdTasksByKey['CORE-6'];

  await Notification.insertMany([
    {
      recipientId: user._id,
      workspaceId: overdueCore5.workspaceId,
      projectId: overdueCore5.projectId,
      taskId: overdueCore5._id,
      actorId: null,
      type: 'task_overdue',
      entityType: 'task',
      entityId: overdueCore5._id,
      title: `Overdue: ${overdueCore5.key}`,
      message: `${overdueCore5.title} is past its due date.`,
      readAt: null,
      dedupeKey: `seed:${user._id}:task_overdue:${overdueCore5._id}`,
    },
    {
      recipientId: user._id,
      workspaceId: overdueMob4.workspaceId,
      projectId: overdueMob4.projectId,
      taskId: overdueMob4._id,
      actorId: null,
      type: 'task_overdue',
      entityType: 'task',
      entityId: overdueMob4._id,
      title: `Overdue: ${overdueMob4.key}`,
      message: `${overdueMob4.title} is past its due date.`,
      readAt: null,
      dedupeKey: `seed:${user._id}:task_overdue:${overdueMob4._id}`,
    },
    {
      recipientId: user._id,
      workspaceId: dueSoonCore6.workspaceId,
      projectId: dueSoonCore6.projectId,
      taskId: dueSoonCore6._id,
      actorId: null,
      type: 'task_due_soon',
      entityType: 'task',
      entityId: dueSoonCore6._id,
      title: `Due soon: ${dueSoonCore6.key}`,
      message: `${dueSoonCore6.title} is due soon.`,
      readAt: null,
      dedupeKey: `seed:${user._id}:task_due_soon:${dueSoonCore6._id}`,
    },
  ]);

  return {
    user,
    workspaces: [studioWs, personalWs],
    projects: Object.values(projectsByKey),
    tasks: allTasks,
    comments: createdComments.length,
    activities: activityEntries.length,
    notifications: 3,
  };
}

async function verifyIntegrity(userId) {
  const userCheck = await User.findById(userId).select('+passwordHash').lean();
  if (!userCheck) throw new Error('Integrity check failed: user missing');
  const pwOk = await bcrypt.compare(TARGET_PASSWORD, userCheck.passwordHash);
  if (!pwOk) throw new Error('Integrity check failed: password mismatch');
  if (!userCheck.isOnboarded) throw new Error('Integrity check failed: isOnboarded is false');

  const workspaces = await Workspace.find({ ownerId: userId }).lean();
  const wsIds = workspaces.map((w) => w._id);
  const wsIdStrSet = new Set(wsIds.map((id) => id.toString()));

  // Check zero invitations
  const inviteCount = await Invitation.countDocuments({
    $or: [{ workspaceId: { $in: wsIds } }, { email: TARGET_EMAIL }],
  });
  if (inviteCount !== 0) {
    throw new Error(`Integrity check failed: expected 0 invitations, found ${inviteCount}`);
  }

  // Check every workspace has strictly 1 Owner member (test@mail.com)
  for (const ws of workspaces) {
    const members = await WorkspaceMember.find({ workspaceId: ws._id }).lean();
    if (
      members.length !== 1 ||
      members[0].userId.toString() !== userId.toString() ||
      members[0].role !== 'Owner'
    ) {
      throw new Error(`Integrity check failed: workspace ${ws.name} membership inconsistency`);
    }
  }

  // Check every project ownership, membership, date ordering, and taskCounter
  const projects = await Project.find({ workspaceId: { $in: wsIds } }).lean();
  const projMap = new Map(projects.map((p) => [p._id.toString(), p]));
  for (const p of projects) {
    if (p.managerId.toString() !== userId.toString()) {
      throw new Error(`Integrity check failed: ${p.key} managerId mismatch`);
    }
    if (p.createdBy.toString() !== userId.toString()) {
      throw new Error(`Integrity check failed: ${p.key} createdBy mismatch`);
    }
    if (p.memberIds.length !== 1 || p.memberIds[0].toString() !== userId.toString()) {
      throw new Error(`Integrity check failed: ${p.key} memberIds mismatch`);
    }
    if (p.startDate && p.dueDate && p.dueDate < p.startDate) {
      throw new Error(`Integrity check failed: ${p.key} dueDate < startDate`);
    }
    const actualCount = await Task.countDocuments({ projectId: p._id });
    if (p.taskCounter !== actualCount) {
      throw new Error(
        `Integrity check failed: ${p.key} taskCounter=${p.taskCounter} !== ${actualCount}`
      );
    }
  }

  // Check every task consistency
  const tasks = await Task.find({ workspaceId: { $in: wsIds } }).lean();
  const taskMap = new Map(tasks.map((t) => [t._id.toString(), t]));
  const seenKeys = new Set();
  for (const t of tasks) {
    const parent = projMap.get(t.projectId.toString());
    if (!parent) throw new Error(`Integrity check failed: task ${t.key} orphan projectId`);
    if (t.workspaceId.toString() !== parent.workspaceId.toString()) {
      throw new Error(`Integrity check failed: task ${t.key} workspaceId mismatch`);
    }
    if (!wsIdStrSet.has(t.workspaceId.toString())) {
      throw new Error(`Integrity check failed: task ${t.key} unexpected workspace`);
    }
    if (t.assigneeId && t.assigneeId.toString() !== userId.toString()) {
      throw new Error(`Integrity check failed: task ${t.key} unexpected assigneeId`);
    }
    if (t.reporterId.toString() !== userId.toString()) {
      throw new Error(`Integrity check failed: task ${t.key} unexpected reporterId`);
    }
    if (t.startDate && t.dueDate && t.dueDate < t.startDate) {
      throw new Error(`Integrity check failed: task ${t.key} dueDate < startDate`);
    }
    const wk = `${t.workspaceId}:${t.key}`;
    if (seenKeys.has(wk)) throw new Error(`Integrity check failed: duplicate key ${wk}`);
    seenKeys.add(wk);
  }

  // Check comments
  const comments = await Comment.find({ workspaceId: { $in: wsIds } }).lean();
  for (const c of comments) {
    const t = taskMap.get(c.taskId.toString());
    if (!t || t.projectId.toString() !== c.projectId.toString() || t.workspaceId.toString() !== c.workspaceId.toString()) {
      throw new Error(`Integrity check failed: comment ${c._id} hierarchy mismatch`);
    }
    if (c.authorId.toString() !== userId.toString()) {
      throw new Error(`Integrity check failed: comment ${c._id} authorId mismatch`);
    }
  }

  // Check activity logs
  const activities = await ActivityLog.find({ workspaceId: { $in: wsIds } }).lean();
  for (const a of activities) {
    if (a.actorId.toString() !== userId.toString()) {
      throw new Error(`Integrity check failed: activity ${a._id} actorId mismatch`);
    }
    if (a.projectId && !projMap.has(a.projectId.toString())) {
      throw new Error(`Integrity check failed: activity ${a._id} orphan projectId`);
    }
    if (a.taskId && !taskMap.has(a.taskId.toString())) {
      throw new Error(`Integrity check failed: activity ${a._id} orphan taskId`);
    }
  }

  // Check notifications
  const notifications = await Notification.find({ recipientId: userId }).lean();
  for (const n of notifications) {
    if (n.taskId && !taskMap.has(n.taskId.toString())) {
      throw new Error(`Integrity check failed: notification ${n._id} orphan taskId`);
    }
  }

  return {
    workspaces: workspaces.length,
    projects: projects.length,
    tasks: tasks.length,
    comments: comments.length,
    activities: activities.length,
    notifications: notifications.length,
    invitations: inviteCount,
  };
}

async function main() {
  await connectDB(env.MONGO_URI);
  console.log(`Connected to DB: ${env.MONGO_URI.split('@').pop()?.split('?')[0] || 'configured DB'}`);

  const removed = await purgeExistingAccount();
  console.log('\nPurged existing test@mail.com records:', JSON.stringify(removed, null, 2));

  const seeded = await seedFreshData();
  const verified = await verifyIntegrity(seeded.user._id);

  console.log('\nSeed & Integrity Verification PASSED:');
  console.log(JSON.stringify(verified, null, 2));

  console.log('\nCreated account:');
  console.log(`  Email: ${TARGET_EMAIL}`);
  console.log(`  Password: ${TARGET_PASSWORD}`);
  console.log('  Workspaces:', seeded.workspaces.map((w) => w.name).join(', '));
  console.log('  Projects:', seeded.projects.map((p) => `${p.key} (${p.status}, ${p.taskCounter} tasks)`).join(', '));

  await disconnectDB();
}

main().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDB();
  process.exit(1);
});
