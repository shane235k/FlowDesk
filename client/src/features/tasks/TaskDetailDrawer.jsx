import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  Drawer,
  ErrorState,
  Input,
  Modal,
  PriorityIcon,
  Select,
  Textarea,
  WorkTypeIcon,
} from '../../components/ui/index.js';
import { useWorkspace } from '../../context/WorkspaceContext.jsx';
import { getApiErrorMessage } from '../../services/api.js';
import TaskCollaborationSection from './TaskCollaborationSection.jsx';
import {
  canTransitionTaskStatus,
  formatTaskDate,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES,
} from '../../utils/taskUtils.js';

/**
 * Shared Task Detail Drawer used across Board, List, Calendar, Timeline, and My Tasks.
 * Enforces role-based field & status permissions in UI while backend remains authoritative.
 */
export default function TaskDetailDrawer({
  task,
  open,
  onClose,
  members = [],
  isManager = false,
  currentUserId,
  timezone = 'UTC',
  onUpdateTask,
  onToggleChecklist,
  onDeleteTask,
}) {
  const { activeWorkspace } = useWorkspace();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState('Task');
  const [status, setStatus] = useState('To Do');
  const [priority, setPriority] = useState('Medium');
  const [assigneeId, setAssigneeId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [labelsInput, setLabelsInput] = useState('');
  const [newCheckItem, setNewCheckItem] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title || '');
    setDescription(task.description || '');
    setType(task.type || 'Task');
    setStatus(task.status || 'To Do');
    setPriority(task.priority || 'Medium');
    setAssigneeId(task.assigneeId || '');
    setStartDate(task.startDate ? String(task.startDate).slice(0, 10) : '');
    setDueDate(task.dueDate ? String(task.dueDate).slice(0, 10) : '');
    setLabelsInput((task.labels || []).join(', '));
    setError('');
  }, [task]);

  if (!task) return null;

  const isAssignedMember = task.assigneeId === currentUserId;
  const canUpdateChecklist = isManager || isAssignedMember;

  const memberById = new Map(members.map((m) => [m.userId, m]));
  const assignee = task.assigneeId ? memberById.get(task.assigneeId) : null;
  const reporter = task.reporterId ? memberById.get(task.reporterId) : null;

  const allowedStatuses = TASK_STATUSES.filter((s) =>
    canTransitionTaskStatus(isManager, task, currentUserId, s)
  );

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (isManager) {
        const labels = labelsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        await onUpdateTask(task.id, {
          title,
          description,
          type,
          status,
          priority,
          assigneeId: assigneeId || null,
          startDate: startDate || null,
          dueDate: dueDate || null,
          labels,
          version: task.version,
        });
      } else if (isAssignedMember && status !== task.status) {
        await onUpdateTask(task.id, {
          status,
          version: task.version,
        });
      }
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save changes'));
    } finally {
      setSaving(false);
    }
  }

  async function handleAddChecklistItem() {
    if (!isManager || !newCheckItem.trim()) return;
    setError('');
    try {
      const nextChecklist = [
        ...(task.checklist || []).map((c) => ({ title: c.title, completed: c.completed })),
        { title: newCheckItem.trim(), completed: false },
      ];
      await onUpdateTask(task.id, { checklist: nextChecklist, version: task.version });
      setNewCheckItem('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to add checklist item'));
    }
  }

  async function handleRemoveChecklistItem(idx) {
    if (!isManager) return;
    setError('');
    try {
      const nextChecklist = (task.checklist || [])
        .filter((_, i) => i !== idx)
        .map((c) => ({ title: c.title, completed: c.completed }));
      await onUpdateTask(task.id, { checklist: nextChecklist, version: task.version });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to remove checklist item'));
    }
  }

  async function handleToggleItem(item) {
    if (!canUpdateChecklist) return;
    setError('');
    try {
      await onToggleChecklist(task.id, item.id, !item.completed);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update checklist item'));
    }
  }

  async function handleConfirmDelete() {
    setSaving(true);
    setError('');
    try {
      await onDeleteTask(task.id);
      setConfirmDeleteOpen(false);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete task'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        size="lg"
        title={
          <span className="inline-flex items-center gap-2">
            <WorkTypeIcon type={task.type} size={16} />
            <span className="font-mono text-xs text-[var(--fd-text-secondary)]">
              {task.key}
            </span>
          </span>
        }
        footer={
          <div className="w-full flex items-center justify-between gap-2">
            <div>
              {isManager && onDeleteTask && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmDeleteOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={onClose}>
                Close
              </Button>
              {(isManager || (isAssignedMember && allowedStatuses.length > 1)) && (
                <Button type="submit" form="task-detail-form" variant="primary" loading={saving}>
                  Save Changes
                </Button>
              )}
            </div>
          </div>
        }
      >
        <form id="task-detail-form" onSubmit={handleSave} className="space-y-4">
          {error && <ErrorState title="Action failed" message={error} />}

          <Input
            id="detail-task-title"
            label="Title"
            disabled={!isManager}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <Textarea
            id="detail-task-desc"
            label="Description"
            disabled={!isManager}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            placeholder={isManager ? 'Add task description...' : 'No description provided'}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              id="detail-task-status"
              label="Status"
              disabled={!isManager && !isAssignedMember}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={allowedStatuses.map((s) => ({ value: s, label: s }))}
            />

            <div>
              <Select
                id="detail-task-priority"
                label="Priority"
                disabled={!isManager}
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                options={TASK_PRIORITIES.map((p) => ({ value: p, label: p }))}
              />
            </div>

            <Select
              id="detail-task-type"
              label="Type"
              disabled={!isManager}
              value={type}
              onChange={(e) => setType(e.target.value)}
              options={TASK_TYPES.map((t) => ({ value: t, label: t }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {isManager ? (
              <Select
                id="detail-task-assignee"
                label="Assignee"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                options={[
                  { value: '', label: 'Unassigned' },
                  ...members.map((m) => ({ value: m.userId, label: m.name })),
                ]}
              />
            ) : (
              <div className="space-y-1">
                <span className="text-xs font-semibold text-[var(--fd-text-secondary)]">
                  Assignee
                </span>
                <div className="flex items-center gap-2 h-8 px-2 border border-[var(--fd-border)] rounded-[var(--fd-radius-md)]">
                  {assignee ? (
                    <>
                      <Avatar name={assignee.name} size="xs" />
                      <span className="text-xs">{assignee.name}</span>
                    </>
                  ) : (
                    <span className="text-xs text-[var(--fd-text-muted)]">Unassigned</span>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <span className="text-xs font-semibold text-[var(--fd-text-secondary)]">
                Reporter
              </span>
              <div className="flex items-center gap-2 h-8 px-2 border border-[var(--fd-border)] rounded-[var(--fd-radius-md)]">
                <Avatar name={reporter?.name || 'Reporter'} size="xs" variant="neutral" />
                <span className="text-xs">{reporter?.name || 'Workspace Member'}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              id="detail-task-start"
              label="Start date"
              type="date"
              disabled={!isManager}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              id="detail-task-due"
              label="Due date"
              type="date"
              disabled={!isManager}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          {isManager ? (
            <Input
              id="detail-task-labels"
              label="Labels (comma-separated)"
              value={labelsInput}
              onChange={(e) => setLabelsInput(e.target.value)}
            />
          ) : (
            <div className="space-y-1">
              <span className="text-xs font-semibold text-[var(--fd-text-secondary)]">Labels</span>
              <div className="flex flex-wrap gap-1.5">
                {(task.labels || []).length === 0 ? (
                  <span className="text-xs text-[var(--fd-text-muted)]">No labels</span>
                ) : (
                  task.labels.map((lbl) => <Badge key={lbl}>{lbl}</Badge>)
                )}
              </div>
            </div>
          )}

          {/* Checklist Section */}
          <div className="pt-2 border-t border-[var(--fd-divider)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--fd-text-secondary)]">
                Checklist ({(task.checklist || []).filter((c) => c.completed).length}/
                {(task.checklist || []).length})
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--fd-text-muted)]">
                <PriorityIcon priority={task.priority} size={12} />
                <span>Created {formatTaskDate(task.createdAt, timezone)}</span>
              </span>
            </div>

            <div className="space-y-1.5">
              {(task.checklist || []).map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 border border-[var(--fd-border)] rounded-[var(--fd-radius-md)]"
                >
                  <label className="flex items-center gap-2 text-xs text-[var(--fd-text-primary)] cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={item.completed}
                      disabled={!canUpdateChecklist}
                      onChange={() => handleToggleItem(item)}
                      className="rounded border-[var(--fd-border-strong)] accent-[var(--fd-blue)]"
                    />
                    <span className={item.completed ? 'line-through text-[var(--fd-text-muted)]' : ''}>
                      {item.title}
                    </span>
                  </label>
                  {isManager && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove checklist item"
                      onClick={() => handleRemoveChecklistItem(idx)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>

            {isManager && (
              <div className="flex items-center gap-2">
                <Input
                  id="new-checklist-item"
                  value={newCheckItem}
                  onChange={(e) => setNewCheckItem(e.target.value)}
                  placeholder="Add checklist item..."
                  className="flex-1"
                />
                <Button variant="secondary" size="sm" onClick={handleAddChecklistItem}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </Button>
              </div>
            )}
          </div>
        </form>

        <TaskCollaborationSection
          workspaceId={activeWorkspace?.id}
          taskId={task.id}
          members={members}
          currentUserId={currentUserId}
          isManager={isManager}
          timezone={timezone}
        />
      </Drawer>

      <Modal
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Delete Task"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" loading={saving} onClick={handleConfirmDelete}>
              Confirm Delete
            </Button>
          </>
        }
      >
        <p className="text-xs text-[var(--fd-text-secondary)]">
          Permanently delete <span className="font-semibold text-[var(--fd-text-primary)]">{task.key}: {task.title}</span>?
        </p>
      </Modal>
    </>
  );
}
