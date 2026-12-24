import Task from '../tasks/task.model.js';
import Project from '../projects/project.model.js';
import WorkspaceMember from '../memberships/workspaceMember.model.js';
import { createNotifications } from './notifications.service.js';

const DEFAULT_INTERVAL_MS = 15 * 60 * 1000;
const UPCOMING_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Scans non-Done tasks with UTC dueDates and creates deduplicated
 * due-soon (<= 24h) and overdue (< now) notifications for eligible assignees.
 */
export async function runDueDateCheck(now = new Date()) {
  const upcomingCutoff = new Date(now.getTime() + UPCOMING_WINDOW_MS);

  const tasks = await Task.find({
    status: { $ne: 'Done' },
    assigneeId: { $ne: null },
    dueDate: { $ne: null, $lte: upcomingCutoff },
  }).lean();

  if (tasks.length === 0) return { created: 0 };

  const projectIds = [...new Set(tasks.map((t) => t.projectId.toString()))];
  const projects = await Project.find({
    _id: { $in: projectIds },
    status: { $ne: 'Archived' },
  }).lean();
  const projectMap = new Map(projects.map((p) => [p._id.toString(), p]));

  const wsUserPairs = tasks.map((t) => ({
    workspaceId: t.workspaceId,
    userId: t.assigneeId,
    status: 'active',
  }));
  const memberships = await WorkspaceMember.find({
    $or: wsUserPairs,
  })
    .select('workspaceId userId role')
    .lean();

  const memberMap = new Map(
    memberships.map((m) => [`${m.workspaceId.toString()}:${m.userId.toString()}`, m.role])
  );

  const entries = [];
  for (const task of tasks) {
    const project = projectMap.get(task.projectId.toString());
    if (!project) continue;

    const assigneeStr = task.assigneeId.toString();
    const wsRole = memberMap.get(`${task.workspaceId.toString()}:${assigneeStr}`);
    if (!wsRole) continue;

    const isAdminOrOwner = wsRole === 'Owner' || wsRole === 'Admin';
    const isProjectMember =
      project.managerId.toString() === assigneeStr ||
      (project.memberIds || []).some((id) => id.toString() === assigneeStr);

    if (!isAdminOrOwner && !isProjectMember) continue;

    const dueDate = new Date(task.dueDate);
    const dueDayKey = dueDate.toISOString().slice(0, 10);
    const isOverdue = dueDate.getTime() < now.getTime();

    entries.push({
      recipientId: task.assigneeId,
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      actorId: null,
      type: isOverdue ? 'task_overdue' : 'task_due_soon',
      entityType: 'task',
      entityId: task._id,
      title: isOverdue ? `Task overdue: ${task.key}` : `Due soon: ${task.key}`,
      message: isOverdue
        ? `${task.key} (${task.title}) is past its due date (${dueDayKey})`
        : `${task.key} (${task.title}) is due on ${dueDayKey}`,
      dedupeKey: `${isOverdue ? 'overdue' : 'due_soon'}:${task._id.toString()}:${assigneeStr}:${dueDayKey}`,
    });
  }

  const created = await createNotifications(entries);
  return { created: created.length };
}

export function startDueReminderScheduler(intervalMs = DEFAULT_INTERVAL_MS) {
  const timer = setInterval(() => {
    runDueDateCheck().catch((err) => {
      console.error('Due reminder scheduler error:', err.message);
    });
  }, intervalMs);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }
  return timer;
}
