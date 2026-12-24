import { useEffect, useState } from 'react';
import { FolderKanban, Tag, User, X } from 'lucide-react';
import {
  Avatar,
  Button,
  DatePickerButton,
  Dropdown,
  ErrorState,
  PriorityIcon,
  WorkTypeIcon,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useWorkspace } from '../../context/WorkspaceContext.jsx';
import { getApiErrorMessage } from '../../services/api.js';
import * as projectService from '../../services/project.service.js';
import * as taskService from '../../services/task.service.js';
import * as workspaceService from '../../services/workspace.service.js';
import {
  canManageProject,
  TASK_PRIORITIES,
  TASK_TYPES,
} from '../../utils/taskUtils.js';

/**
 * Sleek Jira-inspired Quick Create Task modal with pill selectors
 * and Work-Type dropdown (Epic, Task, Story, Bug).
 */
export default function QuickCreateTaskModal({ open, onClose }) {
  const { user } = useAuth();
  const { activeWorkspace, workspaceRole } = useWorkspace();

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [members, setMembers] = useState([]);
  const [wsMembers, setWsMembers] = useState([]);

  const [type, setType] = useState('Task');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [labelsInput, setLabelsInput] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [createAnother, setCreateAnother] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !activeWorkspace?.id) return;
    setError('');
    workspaceService
      .listMembers(activeWorkspace.id)
      .then((list) => setWsMembers(list || []))
      .catch(() => setWsMembers([]));
    projectService
      .listProjects(activeWorkspace.id)
      .then((list) => {
        const manageable = list.filter(
          (p) =>
            p.status !== 'Archived' &&
            canManageProject(workspaceRole, p, user?.id)
        );
        setProjects(manageable);
        if (manageable.length > 0) {
          setSelectedProjectId((prev) =>
            manageable.some((p) => p.id === prev) ? prev : manageable[0].id
          );
        } else {
          setSelectedProjectId('');
        }
      })
      .catch(() => {});
  }, [open, activeWorkspace?.id, workspaceRole, user?.id]);

  useEffect(() => {
    if (!open || !activeWorkspace?.id || !selectedProjectId) {
      setMembers([]);
      return;
    }
    projectService
      .listProjectMembers(activeWorkspace.id, selectedProjectId)
      .then((data) => setMembers(data.members || []))
      .catch(() => setMembers([]));
  }, [open, activeWorkspace?.id, selectedProjectId]);

  if (!open) return null;

  const selectedProject = projects.find((p) => p.id === selectedProjectId);
  const selectedAssignee = members.find((m) => m.userId === assigneeId);
  const nonProjectWsMembers = wsMembers.filter(
    (wm) => !members.some((m) => m.userId === wm.userId)
  );

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selectedProjectId) {
      setError('Select a project first');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const labels = labelsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const created = await taskService.createTask(
        activeWorkspace.id,
        selectedProjectId,
        {
          title,
          description,
          type,
          priority,
          assigneeId: assigneeId || null,
          dueDate: dueDate || null,
          labels,
        }
      );

      window.dispatchEvent(
        new CustomEvent('flowdesk:task-created', { detail: created })
      );

      setTitle('');
      setDescription('');
      setLabelsInput('');
      setDueDate('');
      if (!createAnother) {
        onClose();
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create task'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[var(--fd-z-modal)] flex items-start justify-center pt-16 p-4 bg-black/25"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[var(--fd-surface)] border border-[var(--fd-border)] rounded-[var(--fd-radius-xl)] shadow-[var(--fd-shadow-modal)] overflow-visible"
      >
        {/* Top Selector Bar: Project | Work Type */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--fd-divider)]">
          <div className="flex items-center gap-2">
            <Dropdown
              menuClassName="w-56"
              trigger={
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-semibold text-[var(--fd-text-primary)] rounded-[var(--fd-radius-sm)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
                >
                  <FolderKanban className="h-3.5 w-3.5 text-[var(--fd-blue)]" />
                  <span>{selectedProject?.key || 'Select Project'}</span>
                </button>
              }
            >
              {({ close }) => (
                <div className="py-1 max-h-56 overflow-y-auto">
                  {projects.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-[var(--fd-text-muted)]">
                      No manageable projects
                    </div>
                  ) : (
                    projects.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedProjectId(p.id);
                          setAssigneeId('');
                          close();
                        }}
                        className={[
                          'w-full flex items-center gap-2 px-3 py-2 text-xs text-left cursor-pointer',
                          p.id === selectedProjectId
                            ? 'bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)] font-semibold'
                            : 'text-[var(--fd-text-primary)] hover:bg-[var(--fd-blue-tint-sm)]',
                        ].join(' ')}
                      >
                        <span className="font-mono text-[11px]">{p.key}</span>
                        <span className="truncate">{p.name}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </Dropdown>

            <span className="text-[var(--fd-border-strong)]">|</span>

            <Dropdown
              menuClassName="w-40"
              trigger={
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[var(--fd-blue)] border border-[var(--fd-blue)] bg-[var(--fd-blue-tint-sm)] rounded-[var(--fd-radius-sm)] cursor-pointer"
                >
                  <WorkTypeIcon type={type} size={14} />
                  <span>{type}</span>
                </button>
              }
            >
              {({ close }) => (
                <div className="py-1">
                  {TASK_TYPES.map((t) => {
                    const active = t === type;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setType(t);
                          close();
                        }}
                        className={[
                          'relative w-full flex items-center gap-2.5 px-3 py-2 text-xs text-left cursor-pointer',
                          active
                            ? 'bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)] font-medium'
                            : 'text-[var(--fd-text-primary)] hover:bg-[var(--fd-blue-tint-sm)]',
                        ].join(' ')}
                      >
                        {active && (
                          <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-[var(--fd-blue)] rounded-r" />
                        )}
                        <WorkTypeIcon type={t} size={14} />
                        <span>{t}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </Dropdown>
          </div>

          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Clean Borderless Summary & Description */}
        <div className="px-6 py-4 space-y-3">
          {error && <ErrorState message={error} />}

          <input
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Summary"
            className="w-full text-lg font-medium text-[var(--fd-text-primary)] placeholder:text-[var(--fd-text-muted)] bg-transparent border-0 focus:outline-none"
          />

          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add a description..."
            className="w-full text-sm text-[var(--fd-text-primary)] placeholder:text-[var(--fd-text-muted)] bg-transparent border-0 resize-none focus:outline-none"
          />

          {/* Sleek Field Pill Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-3">
            {/* Assignee Pill */}
            <Dropdown
              menuClassName="w-52"
              trigger={
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-[var(--fd-text-primary)] border border-[var(--fd-border)] rounded-[var(--fd-radius-md)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
                >
                  {selectedAssignee ? (
                    <Avatar name={selectedAssignee.name} size="xs" />
                  ) : (
                    <User className="h-3.5 w-3.5 text-[var(--fd-text-muted)]" />
                  )}
                  <span>{selectedAssignee ? selectedAssignee.name : 'Unassigned'}</span>
                </button>
              }
            >
              {({ close }) => (
                <div className="py-1 max-h-48 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setAssigneeId('');
                      close();
                    }}
                    className="w-full px-3 py-1.5 text-xs text-left hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
                  >
                    Unassigned
                  </button>
                  {members.map((m) => (
                    <button
                      key={m.userId}
                      type="button"
                      onClick={() => {
                        setAssigneeId(m.userId);
                        close();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
                    >
                      <Avatar name={m.name} src={m.avatarUrl} size="xs" />
                      <span className="truncate">{m.name}</span>
                    </button>
                  ))}
                  {nonProjectWsMembers.length > 0 && (
                    <>
                      <div className="mt-1 pt-1 px-3 py-1 border-t border-[var(--fd-divider)] text-[10px] font-semibold uppercase tracking-wider text-[var(--fd-text-muted)]">
                        Workspace members (add & assign)
                      </div>
                      {nonProjectWsMembers.map((wm) => {
                        const name = wm.user?.name || wm.user?.email || 'Member';
                        const avatarUrl = wm.user?.avatarUrl || '';
                        return (
                          <button
                            key={wm.userId}
                            type="button"
                            onClick={async () => {
                              close();
                              try {
                                await projectService.addProjectMember(
                                  activeWorkspace.id,
                                  selectedProjectId,
                                  wm.userId
                                );
                                setMembers((prev) => [
                                  ...prev,
                                  {
                                    userId: wm.userId,
                                    name,
                                    email: wm.user?.email || '',
                                    avatarUrl,
                                  },
                                ]);
                                setAssigneeId(wm.userId);
                              } catch (err) {
                                setError(
                                  getApiErrorMessage(err, 'Failed to add member to project')
                                );
                              }
                            }}
                            className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-xs text-left hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Avatar name={name} src={avatarUrl} size="xs" />
                              <span className="truncate">{name}</span>
                            </span>
                            <span className="text-[10px] text-[var(--fd-blue)] shrink-0">
                              + Add
                            </span>
                          </button>
                        );
                      })}
                    </>
                  )}
                </div>
              )}
            </Dropdown>

            {/* Parent (Project) Pill */}
            <Dropdown
              menuClassName="w-56"
              trigger={
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-[var(--fd-text-primary)] border border-[var(--fd-border)] rounded-[var(--fd-radius-md)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
                >
                  <FolderKanban className="h-3.5 w-3.5 text-[var(--fd-text-muted)]" />
                  <span>{selectedProject ? selectedProject.name : 'Parent'}</span>
                </button>
              }
            >
              {({ close }) => (
                <div className="py-1 max-h-48 overflow-y-auto">
                  {projects.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedProjectId(p.id);
                        setAssigneeId('');
                        close();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
                    >
                      <span className="font-mono text-[var(--fd-blue)]">{p.key}</span>
                      <span className="truncate">{p.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </Dropdown>

            {/* Priority Pill */}
            <Dropdown
              menuClassName="w-40"
              trigger={
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-[var(--fd-text-primary)] border border-[var(--fd-border)] rounded-[var(--fd-radius-md)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
                >
                  <PriorityIcon priority={priority} size={14} />
                  <span>{priority}</span>
                </button>
              }
            >
              {({ close }) => (
                <div className="py-1">
                  {TASK_PRIORITIES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setPriority(p);
                        close();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
                    >
                      <PriorityIcon priority={p} size={14} />
                      <span>{p}</span>
                    </button>
                  ))}
                </div>
              )}
            </Dropdown>

            {/* Labels Pill */}
            <Dropdown
              menuClassName="w-60 p-2.5"
              trigger={
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-[var(--fd-text-primary)] border border-[var(--fd-border)] rounded-[var(--fd-radius-md)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
                >
                  <Tag className="h-3.5 w-3.5 text-[var(--fd-text-muted)]" />
                  <span>{labelsInput.trim() || 'Labels'}</span>
                </button>
              }
            >
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-[var(--fd-text-secondary)]">
                  Comma-separated labels
                </span>
                <input
                  type="text"
                  value={labelsInput}
                  onChange={(e) => setLabelsInput(e.target.value)}
                  placeholder="frontend, urgent"
                  className="w-full h-8 px-2 text-xs border border-[var(--fd-border)] rounded-[var(--fd-radius-sm)] focus:outline-none focus:border-[var(--fd-blue)]"
                />
              </div>
            </Dropdown>

            {/* Due Date Pill */}
            <DatePickerButton
              value={dueDate}
              onChange={setDueDate}
              placeholder="Due date"
              ariaLabel="Due date"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-4 px-5 py-3 border-t border-[var(--fd-divider)]">
          <label className="inline-flex items-center gap-2 text-xs text-[var(--fd-text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={createAnother}
              onChange={(e) => setCreateAnother(e.target.checked)}
              className="accent-[var(--fd-blue)]"
            />
            <span>Create another</span>
          </label>
          <Button type="submit" variant="primary" loading={submitting}>
            Create
          </Button>
        </div>
      </form>
    </div>
  );
}
