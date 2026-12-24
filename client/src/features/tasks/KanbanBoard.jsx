import { useState } from 'react';
import { Calendar, CheckSquare } from 'lucide-react';
import {
  Avatar,
  Badge,
  EmptyState,
  PriorityIcon,
  WorkTypeIcon,
} from '../../components/ui/index.js';
import {
  canTransitionTaskStatus,
  formatTaskDate,
  TASK_STATUSES,
} from '../../utils/taskUtils.js';

/**
 * Jira-inspired 4-column Kanban board with role-aware HTML5 drag-and-drop.
 */
export default function KanbanBoard({
  tasks = [],
  members = [],
  isManager = false,
  currentUserId,
  timezone = 'UTC',
  onSelectTask,
  onMoveStatus,
}) {
  const [draggingTask, setDraggingTask] = useState(null);
  const [dragOverCol, setDragOverCol] = useState('');
  const [permissionWarning, setPermissionWarning] = useState('');

  const memberById = new Map(members.map((m) => [m.userId, m]));

  if (tasks.length === 0) {
    return (
      <EmptyState
        title="No tasks match your filters"
        description="Create a task or clear active filters to see items on the board."
      />
    );
  }

  function handleDragStart(e, task) {
    setPermissionWarning('');
    setDraggingTask(task);
    e.dataTransfer.setData('text/plain', task.id);
    e.dataTransfer.effectAllowed = 'move';
  }

  function handleDragOver(e, status) {
    e.preventDefault();
    if (!draggingTask) return;
    const allowed = canTransitionTaskStatus(
      isManager,
      draggingTask,
      currentUserId,
      status
    );
    e.dataTransfer.dropEffect = allowed ? 'move' : 'none';
    setDragOverCol(status);
  }

  async function handleDrop(e, targetStatus) {
    e.preventDefault();
    setDragOverCol('');
    if (!draggingTask) return;

    const task = draggingTask;
    setDraggingTask(null);

    if (task.status === targetStatus) return;

    if (!canTransitionTaskStatus(isManager, task, currentUserId, targetStatus)) {
      setPermissionWarning(
        `You do not have permission to move ${task.key} from "${task.status}" to "${targetStatus}".`
      );
      return;
    }

    await onMoveStatus(task, targetStatus);
  }

  return (
    <div className="space-y-3">
      {permissionWarning && (
        <div
          role="alert"
          className="px-3 py-2 text-xs font-medium text-[var(--fd-text-primary)] bg-[var(--fd-surface)] border border-[var(--fd-border-strong)] rounded-[var(--fd-radius-md)]"
        >
          {permissionWarning}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 items-start">
        {TASK_STATUSES.map((status) => {
          const columnTasks = tasks.filter((t) => t.status === status);
          const isOver = dragOverCol === status;
          const canDropHere =
            draggingTask &&
            canTransitionTaskStatus(isManager, draggingTask, currentUserId, status);

          return (
            <div
              key={status}
              onDragOver={(e) => handleDragOver(e, status)}
              onDragLeave={() => setDragOverCol('')}
              onDrop={(e) => handleDrop(e, status)}
              className={[
                'flex flex-col rounded-[var(--fd-radius-lg)] border p-2.5 min-h-[260px] transition-colors bg-[var(--fd-surface)]',
                isOver && canDropHere
                  ? 'border-[var(--fd-blue)] bg-[var(--fd-blue-tint-sm)]'
                  : 'border-[var(--fd-border)]',
              ].join(' ')}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between px-1 pb-2.5 mb-2 border-b border-[var(--fd-divider)]">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fd-text-secondary)]">
                  {status}
                </span>
                <Badge variant="neutral">{columnTasks.length}</Badge>
              </div>

              {/* Cards */}
              <div className="space-y-2 flex-1">
                {columnTasks.map((task) => {
                  const assignee = task.assigneeId
                    ? memberById.get(task.assigneeId)
                    : null;
                  const canDrag =
                    isManager || task.assigneeId === currentUserId;
                  const totalChecks = (task.checklist || []).length;
                  const doneChecks = (task.checklist || []).filter(
                    (c) => c.completed
                  ).length;

                  return (
                    <div
                      key={task.id}
                      draggable={canDrag}
                      onDragStart={(e) => handleDragStart(e, task)}
                      onDragEnd={() => {
                        setDraggingTask(null);
                        setDragOverCol('');
                      }}
                      onClick={() => onSelectTask(task)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectTask(task);
                        }
                      }}
                      className={[
                        'p-3 bg-[var(--fd-surface)] border border-[var(--fd-border)] rounded-[var(--fd-radius-md)]',
                        'hover:border-[var(--fd-blue)] transition-colors cursor-pointer space-y-2',
                      ].join(' ')}
                    >
                      <p className="text-xs font-medium text-[var(--fd-text-primary)] leading-snug">
                        {task.title}
                      </p>

                      {(task.labels || []).length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {task.labels.slice(0, 3).map((lbl) => (
                            <Badge key={lbl} variant="blue">
                              {lbl}
                            </Badge>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <WorkTypeIcon type={task.type} size={14} />
                          <span className="font-mono text-[11px] text-[var(--fd-text-secondary)]">
                            {task.key}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {totalChecks > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--fd-text-muted)]">
                              <CheckSquare className="h-3 w-3" />
                              <span>
                                {doneChecks}/{totalChecks}
                              </span>
                            </span>
                          )}
                          {task.dueDate && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--fd-text-secondary)]">
                              <Calendar className="h-3 w-3" />
                              <span>{formatTaskDate(task.dueDate, timezone)}</span>
                            </span>
                          )}
                          <PriorityIcon priority={task.priority} size={14} />
                          {assignee && <Avatar name={assignee.name} size="xs" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
