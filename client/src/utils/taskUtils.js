export const TASK_STATUSES = ['To Do', 'In Progress', 'In Review', 'Done'];
export const TASK_PRIORITIES = ['Lowest', 'Low', 'Medium', 'High', 'Highest'];
export const TASK_TYPES = ['Task', 'Story', 'Epic', 'Bug'];

export const MEMBER_ALLOWED_TRANSITIONS = {
  'To Do': ['In Progress'],
  'In Progress': ['In Review'],
  'In Review': ['In Progress'],
  Done: [],
};

export function canManageProject(workspaceRole, project, userId) {
  if (!project || !userId) return false;
  if (workspaceRole === 'Owner' || workspaceRole === 'Admin') return true;
  return project.managerId === userId;
}

export function canTransitionTaskStatus(isManager, task, userId, nextStatus) {
  if (!task || !nextStatus) return false;
  if (task.status === nextStatus) return true;
  if (isManager) return TASK_STATUSES.includes(nextStatus);
  if (task.assigneeId !== userId) return false;
  const allowed = MEMBER_ALLOWED_TRANSITIONS[task.status] || [];
  return allowed.includes(nextStatus);
}

/**
 * Formats a UTC date string in the user's configured timezone.
 * Returns empty string if no date exists (never fabricates dates).
 */
export function formatTaskDate(dateValue, timezone = 'UTC') {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: timezone || 'UTC',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/**
 * Returns YYYY-MM-DD key in the given timezone, or null if dateValue is missing.
 */
export function toDateKey(dateValue, timezone = 'UTC') {
  if (!dateValue) return null;
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: timezone || 'UTC',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    return y && m && d ? `${y}-${m}-${d}` : null;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/**
 * Builds a 42-cell (6 weeks x 7 days) month calendar grid.
 */
export function getMonthGrid(year, monthIndex) {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const startOffset = firstDay.getUTCDay();
  const gridStart = new Date(Date.UTC(year, monthIndex, 1 - startOffset));

  const cells = [];
  for (let i = 0; i < 42; i += 1) {
    const cellDate = new Date(gridStart.getTime() + i * 86400000);
    cells.push({
      dateKey: cellDate.toISOString().slice(0, 10),
      dayNumber: cellDate.getUTCDate(),
      inCurrentMonth: cellDate.getUTCMonth() === monthIndex,
    });
  }
  return cells;
}

/**
 * Computes timeline window columns and positions tasks that have startDate and/or dueDate.
 * Tasks missing both dates are returned separately without inventing dates.
 */
export function getTimelineLayout(tasks, anchorDateKey, windowDays = 21, timezone = 'UTC') {
  const anchor = new Date(`${anchorDateKey}T00:00:00Z`);
  const days = [];
  for (let i = 0; i < windowDays; i += 1) {
    const d = new Date(anchor.getTime() + i * 86400000);
    days.push({
      dateKey: d.toISOString().slice(0, 10),
      label: d.getUTCDate(),
      monthLabel: d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }),
      isFirstOfMonth: d.getUTCDate() === 1,
    });
  }

  const windowStartMs = anchor.getTime();
  const windowEndMs = windowStartMs + (windowDays - 1) * 86400000;

  const scheduled = [];
  const unscheduled = [];

  for (const task of tasks) {
    const startKey = toDateKey(task.startDate, timezone);
    const dueKey = toDateKey(task.dueDate, timezone);

    if (!startKey && !dueKey) {
      unscheduled.push(task);
      continue;
    }

    const effectiveStartKey = startKey || dueKey;
    const effectiveEndKey = dueKey || startKey;

    const startMs = new Date(`${effectiveStartKey}T00:00:00Z`).getTime();
    const endMs = Math.max(startMs, new Date(`${effectiveEndKey}T00:00:00Z`).getTime());

    if (endMs < windowStartMs || startMs > windowEndMs) {
      scheduled.push({ task, inWindow: false, startCol: 0, spanCols: 0 });
      continue;
    }

    const clampedStart = Math.max(startMs, windowStartMs);
    const clampedEnd = Math.min(endMs, windowEndMs);
    const startCol = Math.round((clampedStart - windowStartMs) / 86400000);
    const spanCols = Math.max(1, Math.round((clampedEnd - clampedStart) / 86400000) + 1);

    scheduled.push({ task, inWindow: true, startCol, spanCols });
  }

  return { days, scheduled, unscheduled };
}

export function filterAndSortTasks(tasks, filters = {}) {
  let result = [...tasks];
  if (filters.status) {
    result = result.filter((t) => t.status === filters.status);
  }
  if (filters.priority) {
    result = result.filter((t) => t.priority === filters.priority);
  }
  if (filters.assigneeId) {
    result = result.filter((t) => t.assigneeId === filters.assigneeId);
  }
  if (filters.search) {
    const q = filters.search.trim().toLowerCase();
    result = result.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.key.toLowerCase().includes(q)
    );
  }
  return result;
}
