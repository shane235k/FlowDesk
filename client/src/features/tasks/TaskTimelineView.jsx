import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  WorkTypeIcon,
} from '../../components/ui/index.js';
import { getTimelineLayout, toDateKey } from '../../utils/taskUtils.js';

const WINDOW_DAYS = 21;

function addDays(dateKey, days) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  return new Date(d.getTime() + days * 86400000).toISOString().slice(0, 10);
}

/**
 * MVP Gantt-style horizontal timeline using startDate and dueDate.
 * Leaves tasks without dates in an explicit Unscheduled section.
 */
export default function TaskTimelineView({
  tasks = [],
  timezone = 'UTC',
  onSelectTask,
}) {
  const todayKey = toDateKey(new Date().toISOString(), timezone) || new Date().toISOString().slice(0, 10);
  const [anchorKey, setAnchorKey] = useState(() => addDays(todayKey, -4));

  const { days, scheduled, unscheduled } = useMemo(
    () => getTimelineLayout(tasks, anchorKey, WINDOW_DAYS, timezone),
    [tasks, anchorKey, timezone]
  );

  if (tasks.length === 0) {
    return (
      <EmptyState
        title="No tasks to display"
        description="Create tasks with start or due dates to view them on the timeline."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--fd-text-secondary)]">
          Showing {days[0]?.dateKey} to {days[days.length - 1]?.dateKey}
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setAnchorKey((k) => addDays(k, -7))}
            aria-label="Previous week"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setAnchorKey(addDays(todayKey, -4))}
          >
            Today
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setAnchorKey((k) => addDays(k, 7))}
            aria-label="Next week"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="border border-[var(--fd-border)] rounded-[var(--fd-radius-lg)] overflow-x-auto bg-[var(--fd-surface)]">
        <div className="min-w-[840px]">
          {/* Header Row */}
          <div className="grid grid-cols-[240px_1fr] border-b border-[var(--fd-border)]">
            <div className="px-3 py-2 text-xs font-semibold text-[var(--fd-text-secondary)] border-r border-[var(--fd-border)]">
              Work Item
            </div>
            <div
              className="grid"
              style={{ gridTemplateColumns: `repeat(${WINDOW_DAYS}, minmax(0, 1fr))` }}
            >
              {days.map((d) => {
                const isToday = d.dateKey === todayKey;
                return (
                  <div
                    key={d.dateKey}
                    className={[
                      'py-1.5 text-center text-[11px] border-r border-[var(--fd-divider)] last:border-r-0',
                      isToday
                        ? 'bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)] font-semibold'
                        : 'text-[var(--fd-text-secondary)]',
                    ].join(' ')}
                  >
                    <div>{d.isFirstOfMonth ? d.monthLabel : '\u00A0'}</div>
                    <div>{d.label}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Task Rows */}
          {scheduled.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--fd-text-secondary)]">
              No scheduled tasks have start or due dates yet.
            </div>
          ) : (
            scheduled.map(({ task, inWindow, startCol, spanCols }) => (
              <div
                key={task.id}
                onClick={() => onSelectTask(task)}
                className="grid grid-cols-[240px_1fr] border-b border-[var(--fd-divider)] last:border-b-0 hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer transition-colors"
              >
                <div className="px-3 py-2 border-r border-[var(--fd-border)] flex items-center gap-2 min-w-0">
                  <WorkTypeIcon type={task.type} size={14} />
                  <span className="font-mono text-[11px] text-[var(--fd-blue)] shrink-0">
                    {task.key}
                  </span>
                  <span className="text-xs text-[var(--fd-text-primary)] truncate">
                    {task.title}
                  </span>
                </div>

                <div
                  className="grid items-center relative py-2"
                  style={{ gridTemplateColumns: `repeat(${WINDOW_DAYS}, minmax(0, 1fr))` }}
                >
                  {days.map((d) =>
                    d.dateKey === todayKey ? (
                      <div
                        key={d.dateKey}
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 w-px bg-[var(--fd-blue)]"
                        style={{
                          left: `${((days.indexOf(d) + 0.5) / WINDOW_DAYS) * 100}%`,
                        }}
                      />
                    ) : null
                  )}

                  {inWindow ? (
                    <div
                      style={{
                        gridColumn: `${startCol + 1} / span ${spanCols}`,
                      }}
                      className={[
                        'mx-0.5 h-6 px-2 rounded-[var(--fd-radius-sm)] flex items-center justify-between text-[11px] font-medium truncate z-10',
                        task.status === 'Done'
                          ? 'bg-[var(--fd-surface)] border border-[var(--fd-border-strong)] text-[var(--fd-text-secondary)]'
                          : 'bg-[var(--fd-blue)] text-white',
                      ].join(' ')}
                      title={`${task.key}: ${task.title} (${task.status})`}
                    >
                      <span className="truncate">{task.title}</span>
                    </div>
                  ) : (
                    <div className="col-span-full px-3 text-[11px] text-[var(--fd-text-muted)]">
                      Outside current date window
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {unscheduled.length > 0 && (
        <Card
          title={`Unscheduled tasks (${unscheduled.length})`}
          subtitle="Tasks missing both start and due dates."
        >
          <div className="flex flex-wrap gap-2">
            {unscheduled.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => onSelectTask(task)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border border-[var(--fd-border)] rounded-[var(--fd-radius-md)] hover:border-[var(--fd-blue)] cursor-pointer bg-[var(--fd-surface)]"
              >
                <WorkTypeIcon type={task.type} size={13} />
                <span className="font-mono text-[11px] text-[var(--fd-blue)]">{task.key}</span>
                <span className="text-[var(--fd-text-primary)]">{task.title}</span>
                <Badge variant="neutral">{task.status}</Badge>
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
