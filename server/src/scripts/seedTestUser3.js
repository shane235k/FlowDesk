import 'dotenv/config';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import env from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../modules/users/user.model.js';
import Workspace from '../modules/workspaces/workspace.model.js';
import WorkspaceMember from '../modules/memberships/workspaceMember.model.js';
import Project from '../modules/projects/project.model.js';
import Task from '../modules/tasks/task.model.js';
import ActivityLog from '../modules/activity/activity.model.js';

const SEED_EMAIL = 'test3@mail.com';
const SEED_PASSWORD = 'Password123!';
const SEED_NAME = 'Test User 3';
const WORKSPACE_NAME = 'FlowDesk Product HQ';

function daysFromNow(days) {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

async function seed() {
  await connectDB(env.MONGO_URI);

  let user = await User.findOne({ email: SEED_EMAIL });
  if (!user) {
    const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12);
    user = await User.create({
      name: SEED_NAME,
      email: SEED_EMAIL,
      passwordHash,
      isOnboarded: true,
      onboardedAt: new Date(),
    });
    console.log(`Created user: ${user.email}`);
  } else {
    user.isOnboarded = true;
    user.onboardedAt = user.onboardedAt || new Date();
    await user.save();
    console.log(`Using existing user: ${user.email}`);
  }

  // Clean up any previous seeded workspace for this user so re-running is idempotent
  const existingWorkspaces = await Workspace.find({
    ownerId: user._id,
    name: WORKSPACE_NAME,
  });

  for (const ws of existingWorkspaces) {
    await Promise.all([
      ActivityLog.deleteMany({ workspaceId: ws._id }),
      Task.deleteMany({ workspaceId: ws._id }),
      Project.deleteMany({ workspaceId: ws._id }),
      WorkspaceMember.deleteMany({ workspaceId: ws._id }),
      Workspace.deleteOne({ _id: ws._id }),
    ]);
  }

  const slug = `flowdesk-product-hq-${crypto.randomBytes(3).toString('hex')}`;
  const workspace = await Workspace.create({
    name: WORKSPACE_NAME,
    slug,
    description: 'Solo product workspace for Test User 3 with projects, epics, stories, and tasks.',
    ownerId: user._id,
  });

  await WorkspaceMember.create({
    workspaceId: workspace._id,
    userId: user._id,
    role: 'Owner',
    status: 'active',
  });

  const projectDefs = [
    {
      key: 'CORE',
      name: 'Core Platform Revamp',
      description: 'Modernize authentication, workspace permissions, and task execution flows.',
      status: 'Active',
      startDate: daysFromNow(-14),
      dueDate: daysFromNow(21),
    },
    {
      key: 'MOB',
      name: 'Mobile Companion App',
      description: 'Lightweight iOS and Android companion experience for quick task updates.',
      status: 'Active',
      startDate: daysFromNow(-7),
      dueDate: daysFromNow(35),
    },
    {
      key: 'DOC',
      name: 'Customer Docs & Onboarding',
      description: 'Self-serve workspace guides, API docs, and interactive onboarding checklists.',
      status: 'Planning',
      startDate: daysFromNow(2),
      dueDate: daysFromNow(45),
    },
  ];

  const projectsByKey = {};
  for (const def of projectDefs) {
    const project = await Project.create({
      workspaceId: workspace._id,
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

  const taskDefs = [
    // CORE tasks
    {
      projectKey: 'CORE',
      title: 'Authentication & Workspace Isolation Epic',
      description: 'End-to-end hardening of JWT sessions, workspace guards, and onboarding state.',
      type: 'Epic',
      status: 'In Progress',
      priority: 'Highest',
      labels: ['epic', 'security', 'auth'],
      startDate: daysFromNow(-12),
      dueDate: daysFromNow(10),
      checklist: [
        { title: 'Verify tokenVersion invalidation', completed: true },
        { title: 'Persist onboarding completion flag', completed: true },
        { title: 'Audit cross-workspace boundaries', completed: false },
      ],
    },
    {
      projectKey: 'CORE',
      title: 'As a user, I can inspect full task details on a dedicated page',
      description: 'Provide two-column Jira-inspired layout with inline editing, checklists, and collaboration.',
      type: 'Story',
      status: 'Done',
      priority: 'High',
      labels: ['frontend', 'ux'],
      startDate: daysFromNow(-10),
      dueDate: daysFromNow(-2),
      completedAt: daysFromNow(-2),
    },
    {
      projectKey: 'CORE',
      title: 'Fix duplicate task rendering on real-time socket creation',
      description: 'Ensure optimistic UI state deduplicates incoming task:created socket events.',
      type: 'Bug',
      status: 'Done',
      priority: 'High',
      labels: ['realtime', 'bug'],
      startDate: daysFromNow(-8),
      dueDate: daysFromNow(-1),
      completedAt: daysFromNow(-1),
    },
    {
      projectKey: 'CORE',
      title: 'Implement direct calendar picker for Start & Due date pills',
      description: 'Trigger native date picker directly from pill buttons without intermediate popovers.',
      type: 'Task',
      status: 'In Review',
      priority: 'Medium',
      labels: ['ui', 'dates'],
      startDate: daysFromNow(-3),
      dueDate: daysFromNow(2),
    },
    {
      projectKey: 'CORE',
      title: 'Audit overdue notification scheduler edge cases',
      description: 'Verify UTC boundary handling and deduplication keys for recurring reminders.',
      type: 'Task',
      status: 'In Progress',
      priority: 'Highest',
      labels: ['backend', 'notifications'],
      startDate: daysFromNow(-5),
      dueDate: daysFromNow(-1), // Overdue
    },
    {
      projectKey: 'CORE',
      title: 'Clean up unused legacy CSS utility classes',
      description: 'Remove deprecated spacing overrides after design system scale-up.',
      type: 'Task',
      status: 'To Do',
      priority: 'Lowest',
      labels: ['cleanup'],
      startDate: daysFromNow(3),
      dueDate: daysFromNow(14),
    },

    // MOB tasks
    {
      projectKey: 'MOB',
      title: 'Mobile Push Notifications & Offline Queue',
      description: 'Deliver real-time task assignment alerts and queue offline status transitions.',
      type: 'Epic',
      status: 'In Progress',
      priority: 'High',
      labels: ['epic', 'mobile'],
      startDate: daysFromNow(-6),
      dueDate: daysFromNow(18),
    },
    {
      projectKey: 'MOB',
      title: 'As a mobile user, I can swipe tasks between Kanban columns',
      description: 'Support touch-friendly status transitions respecting member permissions.',
      type: 'Story',
      status: 'To Do',
      priority: 'Medium',
      labels: ['mobile', 'kanban'],
      startDate: daysFromNow(1),
      dueDate: daysFromNow(9),
    },
    {
      projectKey: 'MOB',
      title: 'As a user, I can filter My Tasks by priority on small screens',
      description: 'Compact filter drawer for mobile viewports.',
      type: 'Story',
      status: 'In Review',
      priority: 'Low',
      labels: ['mobile', 'filters'],
      startDate: daysFromNow(-2),
      dueDate: daysFromNow(4),
    },
    {
      projectKey: 'MOB',
      title: 'Fix avatar aspect ratio distortion on compact cards',
      description: 'Ensure shrink-0 and object-cover are applied consistently.',
      type: 'Bug',
      status: 'To Do',
      priority: 'Low',
      labels: ['ui', 'bug'],
      startDate: daysFromNow(-4),
      dueDate: daysFromNow(-1), // Overdue
    },
    {
      projectKey: 'MOB',
      title: 'Benchmark timeline scroll performance with 100+ items',
      description: 'Measure frame times and optimize date-key lookup.',
      type: 'Task',
      status: 'Done',
      priority: 'Medium',
      labels: ['performance'],
      startDate: daysFromNow(-7),
      dueDate: daysFromNow(-3),
      completedAt: daysFromNow(-3),
    },

    // DOC tasks
    {
      projectKey: 'DOC',
      title: 'Self-Serve Onboarding & Documentation Suite',
      description: 'Comprehensive getting-started guides for workspace owners and teams.',
      type: 'Epic',
      status: 'To Do',
      priority: 'Medium',
      labels: ['epic', 'docs'],
      startDate: daysFromNow(2),
      dueDate: daysFromNow(28),
    },
    {
      projectKey: 'DOC',
      title: 'As a new owner, I can follow a quickstart checklist for my first project',
      description: 'Interactive 4-step walkthrough covering project creation, tasks, and views.',
      type: 'Story',
      status: 'To Do',
      priority: 'High',
      labels: ['docs', 'onboarding'],
      startDate: daysFromNow(3),
      dueDate: daysFromNow(12),
    },
    {
      projectKey: 'DOC',
      title: 'Draft keyboard shortcuts reference card',
      description: 'Document quick search and modal shortcuts for power users.',
      type: 'Task',
      status: 'To Do',
      priority: 'Lowest',
      labels: ['docs'],
      startDate: null,
      dueDate: null,
    },
  ];

  const counters = { CORE: 0, MOB: 0, DOC: 0 };
  const createdTasks = [];

  for (const def of taskDefs) {
    const project = projectsByKey[def.projectKey];
    counters[def.projectKey] += 1;
    const taskNumber = counters[def.projectKey];
    const key = `${def.projectKey}-${taskNumber}`;

    const task = await Task.create({
      workspaceId: workspace._id,
      projectId: project._id,
      taskNumber,
      key,
      title: def.title,
      description: def.description,
      type: def.type,
      status: def.status,
      priority: def.priority,
      assigneeId: user._id,
      reporterId: user._id,
      labels: def.labels || [],
      checklist: def.checklist || [],
      startDate: def.startDate,
      dueDate: def.dueDate,
      completedAt: def.completedAt || null,
    });
    createdTasks.push(task);
  }

  for (const [key, count] of Object.entries(counters)) {
    await Project.updateOne({ _id: projectsByKey[key]._id }, { $set: { taskCounter: count } });
  }

  await ActivityLog.insertMany([
    {
      workspaceId: workspace._id,
      actorId: user._id,
      entityType: 'workspace',
      entityId: workspace._id,
      action: 'workspace.created',
      metadata: { name: workspace.name },
    },
    ...Object.values(projectsByKey).map((p) => ({
      workspaceId: workspace._id,
      projectId: p._id,
      actorId: user._id,
      entityType: 'project',
      entityId: p._id,
      action: 'project.created',
      metadata: { name: p.name, key: p.key },
    })),
    ...createdTasks.slice(0, 6).map((t) => ({
      workspaceId: workspace._id,
      projectId: t.projectId,
      taskId: t._id,
      actorId: user._id,
      entityType: 'task',
      entityId: t._id,
      action: 'task.created',
      metadata: { key: t.key, title: t.title },
    })),
  ]);

  console.log('\nSeed complete for Test User 3:');
  console.log(`  Email:     ${SEED_EMAIL}`);
  console.log(`  Password:  ${SEED_PASSWORD}`);
  console.log(`  Workspace: ${workspace.name}`);
  console.log(`  Projects:  ${Object.keys(projectsByKey).length}`);
  console.log(`  Tasks:     ${createdTasks.length} (Epics, Stories, Bugs, Tasks)`);
  console.log('  Collaborators invited: 0');

  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDB();
  process.exit(1);
});
