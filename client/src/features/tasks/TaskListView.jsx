import { ArrowUpDown } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  PriorityIcon,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  WorkTypeIcon,
} from '../../components/ui/index.js';
import { formatTaskDate } from '../../utils/taskUtils.js';

/**
 * Dense Jira-style List / Table view with sorting and pagination.
 */
export default function TaskListView({
  tasks = [],
  members = [],
  pagination,
  sortBy = 'createdAt',
  sortOrder = 'desc',
  timezone = 'UTC',
  onSortChange,
  onPageChange,
  onSelectTask,
}) {
  const memberById = new Map(members.map((m) => [m.userId, m]));

  if (tasks.length === 0) {
    return (
      <EmptyState
        title="No tasks found"
        description="Try adjusting your search or filter criteria."
      />
    );
  }

  function renderSortHeader(label, field) {
    const active = sortBy === field;
    if (!onSortChange) return label;
    return (
      <button
        type="button"
        onClick={() =>
          onSortChange(field, active && sortOrder === 'asc' ? 'desc' : 'asc')
        }
        className={[
          'inline-flex items-center gap-1 cursor-pointer hover:text-[var(--fd-blue)]',
          active ? 'text-[var(--fd-blue)]' : '',
        ].join(' ')}
      >
        <span>{label}</span>
        <ArrowUpDown className="h-3 w-3" />
      </button>
    );
  }

  const totalPages = pagination
    ? Math.max(1, Math.ceil(pagination.total / pagination.limit))
    : 1;

  return (
    <div className="space-y-3">
      <Table>
        <TableHead>
          <TableRow className="hover:bg-transparent">
            <TableHeaderCell>{renderSortHeader('Work', 'title')}</TableHeaderCell>
            <TableHeaderCell>Status</TableHeaderCell>
            <TableHeaderCell>{renderSortHeader('Priority', 'priority')}</TableHeaderCell>
            <TableHeaderCell>Assignee</TableHeaderCell>
            <TableHeaderCell>Start Date</TableHeaderCell>
            <TableHeaderCell>{renderSortHeader('Due Date', 'dueDate')}</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {tasks.map((task) => {
            const assignee = task.assigneeId
              ? memberById.get(task.assigneeId)
              : null;

            return (
              <TableRow
                key={task.id}
                onClick={() => onSelectTask(task)}
                className="cursor-pointer"
              >
                <TableCell>
                  <div className="flex items-center gap-2 max-w-md">
                    <WorkTypeIcon type={task.type} size={15} />
                    <span className="font-mono text-xs text-[var(--fd-blue)] shrink-0">
                      {task.key}
                    </span>
                    <span className="truncate font-medium text-[var(--fd-text-primary)]">
                      {task.title}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={task.status === 'Done' ? 'blue' : 'neutral'}>
                    {task.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-1.5 text-xs">
                    <PriorityIcon priority={task.priority} size={14} />
                    <span>{task.priority}</span>
                  </span>
                </TableCell>
                <TableCell>
                  {assignee ? (
                    <div className="flex items-center gap-2">
                      <Avatar name={assignee.name} size="xs" />
                      <span className="text-xs">{assignee.name}</span>
                    </div>
                  ) : (
                    <span className="text-xs text-[var(--fd-text-muted)]">Unassigned</span>
                  )}
                </TableCell>
                <TableCell className="text-xs text-[var(--fd-text-secondary)]">
                  {task.startDate ? formatTaskDate(task.startDate, timezone) : '—'}
                </TableCell>
                <TableCell className="text-xs text-[var(--fd-text-secondary)]">
                  {task.dueDate ? formatTaskDate(task.dueDate, timezone) : '—'}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {pagination && totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-[var(--fd-text-secondary)]">
          <span>
            Page {pagination.page} of {totalPages} ({pagination.total} tasks)
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange(pagination.page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page >= totalPages}
              onClick={() => onPageChange(pagination.page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
