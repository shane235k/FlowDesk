import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PriorityIcon,
  WorkTypeIcon,
} from '../../components/ui/index.js';
import { getMonthGrid, toDateKey } from '../../utils/taskUtils.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Month calendar view placing tasks by dueDate without fabricating missing dates.
 */
export default function TaskCalendarView({
  tasks = [],
  timezone = 'UTC',
  onSelectTask,
}) {
  const now = new Date();
  const [cursor, setCursor] = useState({
    year: now.getUTCFullYear(),
    month: now.getUTCMonth(),
  });

  const todayKey = toDateKey(now.toISOString(), timezone);
  const grid = useMemo(
    () => getMonthGrid(cursor.year, cursor.month),
    [cursor.year, cursor.month]
  );

  const { tasksByDate, unscheduled } = useMemo(() => {
    const map = new Map();
    const missing = [];
    for (const task of tasks) {
      const key = toDateKey(task.dueDate, timezone);
      if (!key) {
        missing.push(task);
        continue;
      }
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(task);
    }
    return { tasksByDate: map, unscheduled: missing };
  }, [tasks, timezone]);

  const monthTitle = new Date(Date.UTC(cursor.year, cursor.month, 1)).toLocaleString(
    'en-US',
    { month: 'long', year: 'numeric', timeZone: 'UTC' }
  );

  function shiftMonth(delta) {
    const d = new Date(Date.UTC(cursor.year, cursor.month + delta, 1));
    setCursor({ year: d.getUTCFullYear(), month: d.getUTCMonth() });
  }

  function goToday() {
    const t = new Date();
    setCursor({ year: t.getUTCFullYear(), month: t.getUTCMonth() });
  }

  const scheduledInMonth = grid.some((cell) => (tasksByDate.get(cell.dateKey) || []).length > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[var(--fd-text-primary)]">
          {monthTitle}
        </h2>
        <div className="flex items-center gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="sm" onClick={goToday}>
            Today
          </Button>
          <Button variant="secondary" size="sm" onClick={() => shiftMonth(1)} aria-label="Next month">
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {!scheduledInMonth && tasks.length === 0 ? (
        <EmptyState
          title="No tasks scheduled"
          description="Tasks with due dates will appear on the calendar."
        />
      ) : (
        <div className="border border-[var(--fd-border)] rounded-[var(--fd-radius-lg)] overflow-hidden bg-[var(--fd-surface)]">
          <div className="grid grid-cols-7 border-b border-[var(--fd-border)]">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="px-2 py-1.5 text-[11px] font-semibold text-[var(--fd-text-secondary)] border-r border-[var(--fd-divider)] last:border-r-0 text-center"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {grid.map((cell) => {
              const dayTasks = tasksByDate.get(cell.dateKey) || [];
              const isToday = cell.dateKey === todayKey;

              return (
                <div
                  key={cell.dateKey}
                  className={[
                    'min-h-[96px] p-1.5 border-r border-b border-[var(--fd-divider)] last:border-r-0 flex flex-col gap-1',
                    !cell.inCurrentMonth ? 'opacity-50' : '',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={[
                        'inline-flex items-center justify-center h-5 w-5 text-[11px] font-medium rounded-full',
                        isToday
                          ? 'bg-[var(--fd-blue)] text-white'
                          : 'text-[var(--fd-text-secondary)]',
                      ].join(' ')}
                    >
                      {cell.dayNumber}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {dayTasks.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => onSelectTask(task)}
                        className="w-full text-left px-1.5 py-1 rounded-[var(--fd-radius-sm)] border border-[var(--fd-border)] bg-[var(--fd-surface)] hover:border-[var(--fd-blue)] hover:bg-[var(--fd-blue-tint-sm)] transition-colors cursor-pointer flex items-center gap-1"
                      >
                        <PriorityIcon priority={task.priority} size={12} />
                        <span className="font-mono text-[10px] text-[var(--fd-blue)] shrink-0">
                          {task.key}
                        </span>
                        <span className="text-[11px] text-[var(--fd-text-primary)] truncate">
                          {task.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {unscheduled.length > 0 && (
        <Card
          title={`Tasks without due date (${unscheduled.length})`}
          subtitle="Assign a due date in task details to schedule these on the calendar."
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
