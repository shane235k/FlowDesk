import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckSquare,
  ChevronDown,
  FolderKanban,
  Paperclip,
  Plus,
  Tag,
  Trash2,
  User,
} from 'lucide-react';
import { PageContainer } from '../components/layout/index.js';
import {
  Avatar,
  Badge,
  Button,
  DatePickerButton,
  Dropdown,
  ErrorState,
  Modal,
  PriorityIcon,
  Spinner,
  WorkTypeIcon,
} from '../components/ui/index.js';
import TaskCollaborationSection from '../features/tasks/TaskCollaborationSection.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { getApiErrorMessage } from '../services/api.js';
import * as projectService from '../services/project.service.js';
import * as taskService from '../services/task.service.js';
import * as workspaceService from '../services/workspace.service.js';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  canManageProject,
  canTransitionTaskStatus,
  formatTaskDate,
} from '../utils/taskUtils.js';

function StatusDot({ status }) {
  if (status === 'Done') {
    return (
      <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#22A06B] text-white shrink-0">
        <Check className="h-2.5 w-2.5 stroke-[3]" />
      </span>
    );
  }
  if (status === 'In Progress' || status === 'In Review') {
    return (
      <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-[var(--fd-blue)] bg-[var(--fd-blue-tint-sm)] shrink-0" />
    );
  }
  return (
    <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-dashed border-[var(--fd-text-muted)] shrink-0" />
  );
}

function toInputDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export default function TaskDetailPage() {
  const { projectId, taskId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { activeWorkspace, workspaceRole } = useWorkspace();

  const timezone = user?.preferences?.timezone || 'UTC';
  const collabRef = useRef(null);

  const [task, setTask] = useState(null);
  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [wsMembers, setWsMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [mutationError, setMutationError] = useState('');

  // Inline editing states
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [editingDesc, setEditingDesc] = useState(false);
  const [descDraft, setDescDraft] = useState('');
  const [addingChecklist, setAddingChecklist] = useState(false);
  const [newChecklistText, setNewChecklistText] = useState('');
  const [editingLabels, setEditingLabels] = useState(false);
  const [labelsDraft, setLabelsDraft] = useState('');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!activeWorkspace?.id || !projectId || !taskId) return;
    setLoading(true);
    setError('');
    try {
      const [taskData, projectData, memberData] = await Promise.all([
        taskService.getTask(activeWorkspace.id, taskId),
        projectService.getProject(activeWorkspace.id, projectId),
        projectService.listProjectMembers(activeWorkspace.id, projectId),
      ]);
      setTask(taskData);
      setProject(projectData);
      setMembers(Array.isArray(memberData) ? memberData : memberData?.members || []);
      setTitleDraft(taskData.title || '');
      setDescDraft(taskData.description || '');
      setLabelsDraft((taskData.labels || []).join(', '));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load task details'));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace?.id, projectId, taskId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isManager = useMemo(
    () => canManageProject(workspaceRole, project, user?.id),
    [workspaceRole, project, user?.id]
  );

  useEffect(() => {
    if (!activeWorkspace?.id || !isManager) {
      setWsMembers([]);
      return;
    }
    workspaceService
      .listMembers(activeWorkspace.id)
      .then((list) => setWsMembers(list || []))
      .catch(() => {});
  }, [activeWorkspace?.id, isManager]);

  const nonProjectWsMembers = useMemo(() => {
    const projectIds = new Set(members.map((m) => m.userId));
    return wsMembers.filter((m) => !projectIds.has(m.userId));
  }, [members, wsMembers]);

  const isAssignee = Boolean(task && user?.id && task.assigneeId === user.id);
  const canToggleChecklist = isManager || isAssignee;

  const memberMap = useMemo(() => {
    const map = new Map();
    if (Array.isArray(members)) {
      members.forEach((m) => map.set(m.userId, m));
    }
    return map;
  }, [members]);

  async function patchTask(payload) {
    if (!task || !activeWorkspace?.id) return;
    setSaving(true);
    setMutationError('');
    try {
      const updated = await taskService.updateTask(activeWorkspace.id, task.id, {
        ...payload,
        version: task.version,
      });
      setTask(updated);
      setTitleDraft(updated.title || '');
      setDescDraft(updated.description || '');
      setLabelsDraft((updated.labels || []).join(', '));
      return updated;
    } catch (err) {
      setMutationError(getApiErrorMessage(err, 'Failed to update task'));
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveTitle() {
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === task?.title) {
      setTitleDraft(task?.title || '');
      setEditingTitle(false);
      return;
    }
    const updated = await patchTask({ title: trimmed });
    if (updated) setEditingTitle(false);
  }

  async function handleSaveDescription() {
    if (descDraft === (task?.description || '')) {
      setEditingDesc(false);
      return;
    }
    const updated = await patchTask({ description: descDraft });
    if (updated) setEditingDesc(false);
  }

  async function handleSaveLabels() {
    const parsed = labelsDraft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const updated = await patchTask({ labels: parsed });
    if (updated) setEditingLabels(false);
  }

  async function handleAddChecklist(e) {
    e.preventDefault();
    const text = newChecklistText.trim();
    if (!text || !task) return;
    const nextChecklist = [
      ...(task.checklist || []).map((c) => ({
        id: c.id,
        text: c.text,
        completed: c.completed,
      })),
      { text, completed: false },
    ];
    const updated = await patchTask({ checklist: nextChecklist });
    if (updated) {
      setNewChecklistText('');
      setAddingChecklist(false);
    }
  }

  async function handleToggleChecklist(item) {
    if (!task || !activeWorkspace?.id || !canToggleChecklist) return;
    setMutationError('');
    try {
      const updated = await taskService.toggleChecklistItem(
        activeWorkspace.id,
        task.id,
        item.id,
        !item.completed
      );
      setTask(updated);
    } catch (err) {
      setMutationError(getApiErrorMessage(err, 'Failed to update checklist item'));
    }
  }

  async function handleDeleteTask() {
    if (!task || !activeWorkspace?.id) return;
    setDeleting(true);
    setMutationError('');
    try {
      await taskService.deleteTask(activeWorkspace.id, task.id);
      setDeleteConfirmOpen(false);
      navigate(`/projects/${projectId}/board`, { replace: true });
    } catch (err) {
      setMutationError(getApiErrorMessage(err, 'Failed to delete task'));
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <PageContainer>
        <Spinner label="Loading task..." />
      </PageContainer>
    );
  }

  if (error || !task) {
    return (
      <PageContainer>
        <ErrorState
          title="Unable to load task"
          message={error || 'Task not found.'}
          onRetry={loadData}
        />
      </PageContainer>
    );
  }

  const assignee = task.assigneeId ? memberMap.get(task.assigneeId) : null;
  const reporter = task.createdBy ? memberMap.get(task.createdBy) : null;
  const checklist = task.checklist || [];
  const completedCount = checklist.filter((c) => c.completed).length;

  return (
    <PageContainer className="w-full">
      {/* Top breadcrumb & back link */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 text-xs text-[var(--fd-text-secondary)]">
          <Link
            to={`/projects/${projectId}/board`}
            className="inline-flex items-center gap-1.5 text-[var(--fd-text-secondary)] hover:text-[var(--fd-blue)] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <FolderKanban className="h-3.5 w-3.5 text-[var(--fd-blue)]" />
            <span className="font-medium">{project?.name || 'Project'}</span>
          </Link>
          <span className="text-[var(--fd-text-muted)]">/</span>
          <span className="inline-flex items-center gap-1.5 font-mono font-medium text-[var(--fd-text-primary)]">
            <WorkTypeIcon type={task.type || 'Task'} size={14} />
            <span>{task.key}</span>
          </span>
        </div>

        {saving && (
          <span className="text-xs text-[var(--fd-text-muted)]">Saving changes...</span>
        )}
      </div>

      {mutationError && (
        <div className="mb-4">
          <ErrorState
            title="Update failed"
            message={mutationError}
            onRetry={() => setMutationError('')}
          />
        </div>
      )}

      {/* Jira-style 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px] gap-8 items-start">
        {/* Left Main Column */}
        <div className="min-w-0 space-y-5">
          {/* Task Title */}
          <div>
            {isManager && editingTitle ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveTitle();
                    if (e.key === 'Escape') {
                      setTitleDraft(task.title || '');
                      setEditingTitle(false);
                    }
                  }}
                  autoFocus
                  className="w-full text-2xl font-semibold text-[var(--fd-text-primary)] bg-[var(--fd-surface)] border border-[var(--fd-blue)] rounded-[var(--fd-radius-md)] px-2.5 py-1.5 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="primary" onClick={handleSaveTitle} loading={saving}>
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setTitleDraft(task.title || '');
                      setEditingTitle(false);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <h1
                onClick={() => isManager && setEditingTitle(true)}
                className={`text-2xl font-semibold text-[var(--fd-text-primary)] leading-snug ${
                  isManager
                    ? 'cursor-pointer rounded-[var(--fd-radius-md)] px-1.5 -mx-1.5 py-0.5 hover:bg-[var(--fd-surface-muted)] transition-colors'
                    : ''
                }`}
                title={isManager ? 'Click to edit title' : undefined}
              >
                {task.title}
              </h1>
            )}
          </div>

          {/* Sleek Action Pills (Screenshot 1) */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                collabRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[var(--fd-radius-md)] border border-[var(--fd-border)] bg-[var(--fd-surface)] text-xs font-medium text-[var(--fd-text-primary)] hover:bg-[var(--fd-surface-muted)] cursor-pointer transition-colors"
            >
              <Paperclip className="h-3.5 w-3.5 text-[var(--fd-text-secondary)]" />
              <span>Add attachment</span>
            </button>

            {isManager && (
              <button
                type="button"
                onClick={() => setAddingChecklist((v) => !v)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[var(--fd-radius-md)] border border-[var(--fd-border)] bg-[var(--fd-surface)] text-xs font-medium text-[var(--fd-text-primary)] hover:bg-[var(--fd-surface-muted)] cursor-pointer transition-colors"
              >
                <CheckSquare className="h-3.5 w-3.5 text-[var(--fd-text-secondary)]" />
                <span>Add checklist item</span>
              </button>
            )}
          </div>

          {/* Description */}
          <section>
            <h2 className="text-sm font-semibold text-[var(--fd-text-primary)] mb-1.5">
              Description
            </h2>
            {isManager && editingDesc ? (
              <div className="space-y-2">
                <textarea
                  rows={4}
                  value={descDraft}
                  onChange={(e) => setDescDraft(e.target.value)}
                  autoFocus
                  placeholder="Add a description..."
                  className="w-full text-sm text-[var(--fd-text-primary)] bg-[var(--fd-surface)] border border-[var(--fd-blue)] rounded-[var(--fd-radius-md)] p-2.5 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="primary" onClick={handleSaveDescription} loading={saving}>
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setDescDraft(task.description || '');
                      setEditingDesc(false);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => isManager && setEditingDesc(true)}
                className={`text-sm leading-relaxed rounded-[var(--fd-radius-md)] px-2 -mx-2 py-1.5 ${
                  task.description
                    ? 'text-[var(--fd-text-primary)] whitespace-pre-wrap'
                    : 'text-[var(--fd-text-muted)]'
                } ${
                  isManager
                    ? 'cursor-pointer hover:bg-[var(--fd-surface-muted)] transition-colors'
                    : ''
                }`}
              >
                {task.description || (isManager ? 'Add a description...' : 'No description provided.')}
              </div>
            )}
          </section>

          {/* Checklist */}
          {(checklist.length > 0 || addingChecklist) && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--fd-text-primary)]">
                  Checklist{' '}
                  {checklist.length > 0 && (
                    <span className="text-xs font-normal text-[var(--fd-text-muted)]">
                      ({completedCount}/{checklist.length})
                    </span>
                  )}
                </h2>
              </div>

              {checklist.length > 0 && (
                <div className="space-y-1.5">
                  {checklist.map((item) => (
                    <label
                      key={item.id}
                      className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-[var(--fd-radius-md)] border border-[var(--fd-border)] bg-[var(--fd-surface)] text-sm ${
                        canToggleChecklist ? 'cursor-pointer hover:bg-[var(--fd-surface-muted)]' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(item.completed)}
                        disabled={!canToggleChecklist}
                        onChange={() => handleToggleChecklist(item)}
                        className="h-4 w-4 accent-[var(--fd-blue)] rounded cursor-pointer"
                      />
                      <span
                        className={
                          item.completed
                            ? 'line-through text-[var(--fd-text-muted)]'
                            : 'text-[var(--fd-text-primary)]'
                        }
                      >
                        {item.text}
                      </span>
                    </label>
                  ))}
                </div>
              )}

              {isManager && addingChecklist && (
                <form onSubmit={handleAddChecklist} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newChecklistText}
                    onChange={(e) => setNewChecklistText(e.target.value)}
                    placeholder="Add a checklist item..."
                    autoFocus
                    className="flex-1 h-8 px-2.5 text-sm border border-[var(--fd-border)] rounded-[var(--fd-radius-md)] focus:outline-none focus:border-[var(--fd-blue)]"
                  />
                  <Button type="submit" size="sm" variant="primary" loading={saving}>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setAddingChecklist(false);
                      setNewChecklistText('');
                    }}
                  >
                    Cancel
                  </Button>
                </form>
              )}
            </section>
          )}

          {/* Activity, Comments & Attachments */}
          <div ref={collabRef} className="pt-2 border-t border-[var(--fd-divider)]">
            <TaskCollaborationSection
              workspaceId={activeWorkspace?.id}
              taskId={task.id}
              members={members}
              currentUserId={user?.id}
              isManager={isManager}
              timezone={timezone}
            />
          </div>
        </div>

        {/* Right Sidebar Column (Status + Details Card) */}
        <div className="space-y-4">
          {/* Status Dropdown Pill & Actions (Screenshot 2) */}
          <div className="flex items-center justify-between gap-2">
            <Dropdown
              align="left"
              menuClassName="w-48"
              trigger={
                <button
                  type="button"
                  className="inline-flex items-center gap-2 h-8 px-3 rounded-[var(--fd-radius-md)] border border-[var(--fd-border)] bg-[var(--fd-surface-muted)] hover:bg-[var(--fd-blue-tint-sm)] hover:border-[var(--fd-blue)] text-sm font-medium text-[var(--fd-text-primary)] cursor-pointer transition-colors"
                >
                  <StatusDot status={task.status} />
                  <span>{task.status}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[var(--fd-text-muted)]" />
                </button>
              }
            >
              {({ close }) => (
                <div className="py-1">
                  {TASK_STATUSES.map((statusOption) => {
                    const allowed =
                      statusOption === task.status ||
                      canTransitionTaskStatus(isManager, task, user?.id, statusOption);
                    const active = statusOption === task.status;
                    return (
                      <button
                        key={statusOption}
                        type="button"
                        disabled={!allowed}
                        onClick={async () => {
                          close();
                          if (statusOption !== task.status && allowed) {
                            await patchTask({ status: statusOption });
                          }
                        }}
                        className={`w-full flex items-center gap-2 px-3 py-1.5 text-sm text-left transition-colors ${
                          active
                            ? 'bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)] font-medium'
                            : allowed
                            ? 'text-[var(--fd-text-primary)] hover:bg-[var(--fd-surface-muted)] cursor-pointer'
                            : 'text-[var(--fd-text-muted)] opacity-50 cursor-not-allowed'
                        }`}
                      >
                        <StatusDot status={statusOption} />
                        <span>{statusOption}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </Dropdown>

            {isManager && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteConfirmOpen(true)}
                className="text-[var(--fd-text-secondary)] hover:text-red-600"
                title="Delete task"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete</span>
              </Button>
            )}
          </div>

          {/* Bordered Details Card (Screenshot 1) */}
          <div className="rounded-[var(--fd-radius-lg)] border border-[var(--fd-border)] bg-[var(--fd-surface)]">
            <div className="px-4 py-3 border-b border-[var(--fd-divider)] rounded-t-[var(--fd-radius-lg)]">
              <h2 className="text-sm font-semibold text-[var(--fd-text-primary)]">Details</h2>
            </div>

            <div className="p-4 space-y-3.5 text-sm">
              {/* Assignee */}
              <div className="grid grid-cols-12 items-center gap-2">
                <span className="col-span-4 text-xs font-medium text-[var(--fd-text-secondary)]">
                  Assignee
                </span>
                <div className="col-span-8">
                  {isManager ? (
                    <Dropdown
                      align="left"
                      menuClassName="w-60"
                      trigger={
                        <button
                          type="button"
                          aria-label="Assignee"
                          className="inline-flex items-center gap-2 h-8 px-2.5 text-sm font-medium text-[var(--fd-text-primary)] border border-transparent hover:border-[var(--fd-border)] hover:bg-[var(--fd-blue-tint-sm)] rounded-[var(--fd-radius-md)] cursor-pointer transition-colors max-w-full"
                        >
                          {assignee ? (
                            <>
                              <Avatar name={assignee.name} src={assignee.avatarUrl} size="xs" />
                              <span className="truncate">{assignee.name}</span>
                            </>
                          ) : (
                            <>
                              <User className="h-3.5 w-3.5 text-[var(--fd-text-muted)] shrink-0" />
                              <span className="text-[var(--fd-text-muted)]">Unassigned</span>
                            </>
                          )}
                          <ChevronDown className="h-3.5 w-3.5 text-[var(--fd-text-muted)] shrink-0" />
                        </button>
                      }
                    >
                      {({ close }) => (
                        <div className="py-1 max-h-64 overflow-y-auto">
                          <button
                            type="button"
                            onClick={async () => {
                              close();
                              if (task.assigneeId) {
                                await patchTask({ assigneeId: null });
                              }
                            }}
                            className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left text-[var(--fd-text-secondary)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
                          >
                            <User className="h-3.5 w-3.5 text-[var(--fd-text-muted)]" />
                            <span>Unassigned</span>
                          </button>

                          {members.map((m) => {
                            const active = m.userId === task.assigneeId;
                            return (
                              <button
                                key={m.userId}
                                type="button"
                                onClick={async () => {
                                  close();
                                  if (!active) {
                                    await patchTask({ assigneeId: m.userId });
                                  }
                                }}
                                className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left cursor-pointer ${
                                  active
                                    ? 'bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)] font-medium'
                                    : 'text-[var(--fd-text-primary)] hover:bg-[var(--fd-blue-tint-sm)]'
                                }`}
                              >
                                <Avatar name={m.name} src={m.avatarUrl} size="xs" />
                                <span className="truncate">{m.name}</span>
                              </button>
                            );
                          })}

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
                                      setSaving(true);
                                      setMutationError('');
                                      try {
                                        await projectService.addProjectMember(
                                          activeWorkspace.id,
                                          projectId,
                                          wm.userId
                                        );
                                        setMembers((prev) => [
                                          ...prev,
                                          {
                                            userId: wm.userId,
                                            name,
                                            email: wm.user?.email || '',
                                            avatarUrl,
                                            workspaceRole: wm.role,
                                            isProjectManager: false,
                                          },
                                        ]);
                                        await patchTask({ assigneeId: wm.userId });
                                      } catch (err) {
                                        setMutationError(
                                          getApiErrorMessage(err, 'Failed to add and assign member')
                                        );
                                      } finally {
                                        setSaving(false);
                                      }
                                    }}
                                    className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-xs text-left text-[var(--fd-text-primary)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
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
                  ) : (
                    <div className="flex items-center gap-2">
                      {assignee ? (
                        <>
                          <Avatar name={assignee.name} src={assignee.avatarUrl} size="xs" />
                          <span className="truncate">{assignee.name}</span>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[var(--fd-text-muted)]">
                          <User className="h-3.5 w-3.5" />
                          <span>Unassigned</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Parent / Project */}
              <div className="grid grid-cols-12 items-center gap-2">
                <span className="col-span-4 text-xs font-medium text-[var(--fd-text-secondary)]">
                  Parent
                </span>
                <div className="col-span-8">
                  <Link
                    to={`/projects/${projectId}/board`}
                    className="inline-flex items-center gap-1.5 text-sm text-[var(--fd-blue)] hover:underline truncate"
                  >
                    <FolderKanban className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{project?.name || 'Project'}</span>
                  </Link>
                </div>
              </div>

              {/* Priority */}
              <div className="grid grid-cols-12 items-center gap-2">
                <span className="col-span-4 text-xs font-medium text-[var(--fd-text-secondary)]">
                  Priority
                </span>
                <div className="col-span-8">
                  {isManager ? (
                    <Dropdown
                      align="left"
                      menuClassName="w-40"
                      trigger={
                        <button
                          type="button"
                          aria-label="Priority"
                          className="inline-flex items-center gap-2 h-8 px-2.5 text-sm font-medium text-[var(--fd-text-primary)] border border-transparent hover:border-[var(--fd-border)] hover:bg-[var(--fd-blue-tint-sm)] rounded-[var(--fd-radius-md)] cursor-pointer transition-colors"
                        >
                          <PriorityIcon priority={task.priority} size={14} />
                          <span>{task.priority}</span>
                          <ChevronDown className="h-3.5 w-3.5 text-[var(--fd-text-muted)]" />
                        </button>
                      }
                    >
                      {({ close }) => (
                        <div className="py-1">
                          {TASK_PRIORITIES.map((p) => {
                            const active = p === task.priority;
                            return (
                              <button
                                key={p}
                                type="button"
                                onClick={async () => {
                                  close();
                                  if (p !== task.priority) {
                                    await patchTask({ priority: p });
                                  }
                                }}
                                className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left cursor-pointer transition-colors ${
                                  active
                                    ? 'bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)] font-medium'
                                    : 'text-[var(--fd-text-primary)] hover:bg-[var(--fd-blue-tint-sm)]'
                                }`}
                              >
                                <PriorityIcon priority={p} size={14} />
                                <span>{p}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </Dropdown>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <PriorityIcon priority={task.priority} size={14} />
                      <span>{task.priority}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Labels */}
              <div className="grid grid-cols-12 items-start gap-2">
                <span className="col-span-4 text-xs font-medium text-[var(--fd-text-secondary)] pt-1">
                  Labels
                </span>
                <div className="col-span-8">
                  {isManager && editingLabels ? (
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        value={labelsDraft}
                        onChange={(e) => setLabelsDraft(e.target.value)}
                        placeholder="frontend, auth, urgent"
                        autoFocus
                        className="w-full h-8 px-2 text-xs border border-[var(--fd-blue)] rounded-[var(--fd-radius-md)] focus:outline-none"
                      />
                      <div className="flex items-center gap-1.5">
                        <Button size="sm" variant="primary" onClick={handleSaveLabels}>
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setLabelsDraft((task.labels || []).join(', '));
                            setEditingLabels(false);
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => isManager && setEditingLabels(true)}
                      className={`flex flex-wrap items-center gap-1.5 min-h-[28px] rounded-[var(--fd-radius-md)] px-1 -mx-1 ${
                        isManager ? 'cursor-pointer hover:bg-[var(--fd-surface-muted)]' : ''
                      }`}
                    >
                      {(task.labels || []).length > 0 ? (
                        task.labels.map((label) => (
                          <Badge key={label} variant="neutral">
                            {label}
                          </Badge>
                        ))
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-[var(--fd-text-muted)]">
                          <Tag className="h-3 w-3" />
                          <span>{isManager ? 'Add labels' : 'None'}</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Due date */}
              <div className="grid grid-cols-12 items-center gap-2">
                <span className="col-span-4 text-xs font-medium text-[var(--fd-text-secondary)]">
                  Due date
                </span>
                <div className="col-span-8">
                  {isManager ? (
                    <DatePickerButton
                      variant="inline"
                      value={toInputDate(task.dueDate)}
                      displayValue={
                        task.dueDate ? formatTaskDate(task.dueDate, timezone) : ''
                      }
                      placeholder="None"
                      ariaLabel="Due date"
                      onChange={(val) => patchTask({ dueDate: val || null })}
                    />
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-sm text-[var(--fd-text-primary)]">
                      <Calendar className="h-3.5 w-3.5 text-[var(--fd-text-muted)]" />
                      <span>
                        {task.dueDate ? formatTaskDate(task.dueDate, timezone) : 'None'}
                      </span>
                    </span>
                  )}
                </div>
              </div>

              {/* Start date */}
              <div className="grid grid-cols-12 items-center gap-2">
                <span className="col-span-4 text-xs font-medium text-[var(--fd-text-secondary)]">
                  Start date
                </span>
                <div className="col-span-8">
                  {isManager ? (
                    <DatePickerButton
                      variant="inline"
                      value={toInputDate(task.startDate)}
                      displayValue={
                        task.startDate ? formatTaskDate(task.startDate, timezone) : ''
                      }
                      placeholder="None"
                      ariaLabel="Start date"
                      onChange={(val) => patchTask({ startDate: val || null })}
                    />
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-sm text-[var(--fd-text-primary)]">
                      <Calendar className="h-3.5 w-3.5 text-[var(--fd-text-muted)]" />
                      <span>
                        {task.startDate ? formatTaskDate(task.startDate, timezone) : 'None'}
                      </span>
                    </span>
                  )}
                </div>
              </div>

              {/* Reporter */}
              <div className="grid grid-cols-12 items-center gap-2 pt-1 border-t border-[var(--fd-divider)]">
                <span className="col-span-4 text-xs font-medium text-[var(--fd-text-secondary)]">
                  Reporter
                </span>
                <div className="col-span-8 flex items-center gap-2">
                  {reporter ? (
                    <>
                      <Avatar name={reporter.name} size="xs" />
                      <span className="truncate">{reporter.name}</span>
                    </>
                  ) : (
                    <span className="text-[var(--fd-text-muted)]">Unknown</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Created & Updated metadata */}
          <div className="px-1 space-y-1 text-xs text-[var(--fd-text-muted)]">
            <div>Created {formatTaskDate(task.createdAt, timezone)}</div>
            <div>Updated {formatTaskDate(task.updatedAt, timezone)}</div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Delete Task"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleDeleteTask} loading={deleting}>
              Delete Task
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--fd-text-secondary)]">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-[var(--fd-text-primary)]">{task.key}</span>? This
          action cannot be undone.
        </p>
      </Modal>
    </PageContainer>
  );
}
