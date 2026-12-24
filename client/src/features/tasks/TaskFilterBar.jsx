import { Search, X } from 'lucide-react';
import { Button, Input, Select } from '../../components/ui/index.js';
import { TASK_PRIORITIES, TASK_STATUSES } from '../../utils/taskUtils.js';

/**
 * Reusable filter toolbar shared across Board, List, Calendar, Timeline, and My Tasks.
 */
export default function TaskFilterBar({
  filters,
  onChange,
  onReset,
  members = [],
  showAssignee = true,
  showStatus = true,
}) {
  const hasActiveFilters = Boolean(
    filters.search || filters.status || filters.priority || filters.assigneeId
  );

  return (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <Input
        id="task-filter-search"
        type="search"
        icon={Search}
        value={filters.search || ''}
        onChange={(e) => onChange({ search: e.target.value })}
        placeholder="Search by key or title..."
        aria-label="Search tasks"
        className="w-full sm:w-56"
      />

      {showStatus && (
        <Select
          size="sm"
          aria-label="Filter by status"
          value={filters.status || ''}
          onChange={(e) => onChange({ status: e.target.value })}
          options={[
            { value: '', label: 'All Statuses' },
            ...TASK_STATUSES.map((s) => ({ value: s, label: s })),
          ]}
        />
      )}

      <Select
        size="sm"
        aria-label="Filter by priority"
        value={filters.priority || ''}
        onChange={(e) => onChange({ priority: e.target.value })}
        options={[
          { value: '', label: 'All Priorities' },
          ...TASK_PRIORITIES.map((p) => ({ value: p, label: p })),
        ]}
      />

      {showAssignee && (
        <Select
          size="sm"
          aria-label="Filter by assignee"
          value={filters.assigneeId || ''}
          onChange={(e) => onChange({ assigneeId: e.target.value })}
          options={[
            { value: '', label: 'All Assignees' },
            ...members.map((m) => ({ value: m.userId, label: m.name })),
          ]}
        />
      )}

      {hasActiveFilters && (
        <Button variant="ghost" size="sm" onClick={onReset}>
          <X className="h-3.5 w-3.5" />
          <span>Clear</span>
        </Button>
      )}
    </div>
  );
}
