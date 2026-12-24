import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  Calendar,
  GanttChart,
  Kanban,
  List,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { PageContainer } from '../components/layout/index.js';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ErrorState,
  Modal,
  Select,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import {
  KanbanBoard,
  TaskCalendarView,
  TaskFilterBar,
  TaskListView,
  TaskTimelineView,
} from '../features/tasks/index.js';
import { useProjectTasks } from '../hooks/useProjectTasks.js';
import { getApiErrorMessage } from '../services/api.js';
import * as projectService from '../services/project.service.js';
import * as workspaceService from '../services/workspace.service.js';
import { canManageProject } from '../utils/taskUtils.js';

const VIEW_TABS = [
  { key: 'board', label: 'Board', icon: Kanban },
  { key: 'list', label: 'List', icon: List },
  { key: 'calendar', label: 'Calendar', icon: Calendar },
  { key: 'timeline', label: 'Timeline', icon: GanttChart },
  { key: 'members', label: 'Members', icon: Users },
];

const VALID_VIEWS = new Set(VIEW_TABS.map((t) => t.key));

export default function ProjectDetailPage() {
  const { projectId, view } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { activeWorkspace, workspaceRole } = useWorkspace();

  const activeView = VALID_VIEWS.has(view) ? view : 'board';
  const timezone = user?.preferences?.timezone || 'UTC';

  const {
    project,
    members,
    tasks,
    pagination,
    filters,
    loading,
    error,
    mutationError,
    setMutationError,
    updateFilters,
    resetFilters,
    refresh,
    updateTask,
  } = useProjectTasks(activeWorkspace?.id, projectId);

  const [wsMembers, setWsMembers] = useState([]);
  const [selectedNewMember, setSelectedNewMember] = useState('');
  const [memberActionError, setMemberActionError] = useState('');
  const [memberLoading, setMemberLoading] = useState(false);
  const [addMemberModalOpen, setAddMemberModalOpen] = useState(false);

  const isManager = canManageProject(workspaceRole, project, user?.id);

  const loadWorkspaceCandidates = useCallback(async () => {
    if (!activeWorkspace?.id || !isManager) return;
    try {
      const list = await workspaceService.listMembers(activeWorkspace.id);
      setWsMembers(list);
    } catch {
      // Ignore
    }
  }, [activeWorkspace?.id, isManager]);

  useEffect(() => {
    loadWorkspaceCandidates();
  }, [loadWorkspaceCandidates]);

  if (view && !VALID_VIEWS.has(view)) {
    return <Navigate to={`/projects/${projectId}/board`} replace />;
  }

  const isTaskView = ['board', 'list', 'calendar', 'timeline'].includes(activeView);

  async function handleMoveStatus(task, targetStatus) {
    try {
      await updateTask(
        task.id,
        { status: targetStatus, version: task.version },
        { optimistic: true }
      );
    } catch {
      // Rollback and mutationError handled in useProjectTasks
    }
  }

  async function handleAddProjectMember(e) {
    e.preventDefault();
    if (!selectedNewMember) return;
    setMemberLoading(true);
    setMemberActionError('');
    try {
      await projectService.addProjectMember(
        activeWorkspace.id,
        projectId,
        selectedNewMember
      );
      setSelectedNewMember('');
      setAddMemberModalOpen(false);
      await refresh();
    } catch (err) {
      setMemberActionError(getApiErrorMessage(err, 'Failed to add member'));
    } finally {
      setMemberLoading(false);
    }
  }

  async function handleRemoveProjectMember(userId) {
    setMemberLoading(true);
    setMemberActionError('');
    try {
      await projectService.removeProjectMember(activeWorkspace.id, projectId, userId);
      await refresh();
    } catch (err) {
      setMemberActionError(getApiErrorMessage(err, 'Failed to remove member'));
    } finally {
      setMemberLoading(false);
    }
  }

  const existingMemberIds = new Set(members.map((m) => m.userId));
  const addableCandidates = wsMembers.filter((m) => !existingMemberIds.has(m.userId));

  return (
    <PageContainer
      breadcrumbs={[
        activeWorkspace?.name || 'Workspace',
        'Projects',
        project?.name || 'Project',
      ]}
      title={
        project ? (
          <span className="inline-flex items-center gap-2">
            <span>{project.name}</span>
            <Badge variant="neutral">{project.key}</Badge>
            {project.status === 'Archived' && <Badge variant="neutral">Archived</Badge>}
          </span>
        ) : (
          'Project'
        )
      }
      description={project?.description || undefined}
      tabs={VIEW_TABS}
      activeTab={activeView}
      onTabChange={(nextView) => {
        if (nextView === 'members') loadWorkspaceCandidates();
        navigate(`/projects/${projectId}/${nextView}`);
      }}
      actions={
        isManager &&
        project?.status !== 'Archived' && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              loadWorkspaceCandidates();
              setMemberActionError('');
              setAddMemberModalOpen(true);
            }}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Add Member</span>
          </Button>
        )
      }
    >
      {error && <ErrorState message={error} onRetry={refresh} className="mb-4" />}

      {mutationError && (
        <div className="mb-4">
          <ErrorState
            title="Update failed"
            message={mutationError}
            onRetry={() => setMutationError('')}
          />
        </div>
      )}

      {isTaskView && (
        <TaskFilterBar
          filters={filters}
          onChange={updateFilters}
          onReset={resetFilters}
          members={members}
          showStatus={activeView !== 'board'}
        />
      )}

      {loading ? (
        <Spinner label="Loading project..." />
      ) : (
        <>
          {activeView === 'board' && (
            <KanbanBoard
              tasks={tasks}
              members={members}
              isManager={isManager}
              currentUserId={user?.id}
              timezone={timezone}
              onSelectTask={(t) => navigate(`/projects/${projectId}/tasks/${t.id}`)}
              onMoveStatus={handleMoveStatus}
            />
          )}

          {activeView === 'list' && (
            <TaskListView
              tasks={tasks}
              members={members}
              pagination={pagination}
              sortBy={filters.sortBy}
              sortOrder={filters.sortOrder}
              timezone={timezone}
              onSortChange={(sortBy, sortOrder) =>
                updateFilters({ sortBy, sortOrder })
              }
              onPageChange={(page) => updateFilters({ page })}
              onSelectTask={(t) => navigate(`/projects/${projectId}/tasks/${t.id}`)}
            />
          )}

          {activeView === 'calendar' && (
            <TaskCalendarView
              tasks={tasks}
              timezone={timezone}
              onSelectTask={(t) => navigate(`/projects/${projectId}/tasks/${t.id}`)}
            />
          )}

          {activeView === 'timeline' && (
            <TaskTimelineView
              tasks={tasks}
              timezone={timezone}
              onSelectTask={(t) => navigate(`/projects/${projectId}/tasks/${t.id}`)}
            />
          )}

          {activeView === 'members' && (
            <div className="space-y-4 max-w-3xl">
              {memberActionError && <ErrorState message={memberActionError} />}

              {isManager && project?.status !== 'Archived' && (
                <Card title="Add Project Member">
                  <form
                    onSubmit={handleAddProjectMember}
                    onFocus={loadWorkspaceCandidates}
                    className="flex flex-wrap items-end gap-2"
                  >
                    <Select
                      id="add-proj-member"
                      label="Workspace Member"
                      value={selectedNewMember}
                      onChange={(e) => setSelectedNewMember(e.target.value)}
                      options={[
                        { value: '', label: 'Select a workspace member...' },
                        ...addableCandidates.map((m) => ({
                          value: m.userId,
                          label: `${m.user?.name || m.user?.email} (${m.role})`,
                        })),
                      ]}
                      className="flex-1 min-w-[220px]"
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      loading={memberLoading}
                      disabled={!selectedNewMember}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Add Member</span>
                    </Button>
                  </form>
                </Card>
              )}

              <Card title={`Project Members (${members.length})`} padding="none" className="overflow-hidden">
                <Table className="border-0 rounded-none">
                  <TableHead>
                    <TableRow className="hover:bg-transparent">
                      <TableHeaderCell>Member</TableHeaderCell>
                      <TableHeaderCell>Email</TableHeaderCell>
                      <TableHeaderCell>Project Role</TableHeaderCell>
                      {isManager && <TableHeaderCell className="text-right">Actions</TableHeaderCell>}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {members.map((m) => (
                      <TableRow key={m.userId}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Avatar name={m.name} size="xs" />
                            <span className="font-medium">{m.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-[var(--fd-text-secondary)]">
                          {m.email}
                        </TableCell>
                        <TableCell>
                          <Badge variant={m.isProjectManager ? 'blue' : 'neutral'}>
                            {m.isProjectManager ? 'Project Manager' : m.workspaceRole}
                          </Badge>
                        </TableCell>
                        {isManager && (
                          <TableCell className="text-right">
                            {!m.isProjectManager && (
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Remove ${m.name}`}
                                onClick={() => handleRemoveProjectMember(m.userId)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </div>
          )}
        </>
      )}

      <Modal
        open={addMemberModalOpen}
        onClose={() => setAddMemberModalOpen(false)}
        title={`Add Member to ${project?.name || 'Project'}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddMemberModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="add-project-member-modal-form"
              variant="primary"
              loading={memberLoading}
              disabled={!selectedNewMember}
            >
              Add to Project
            </Button>
          </>
        }
      >
        <form
          id="add-project-member-modal-form"
          onSubmit={handleAddProjectMember}
          className="space-y-3"
        >
          {memberActionError && <ErrorState message={memberActionError} />}
          <p className="text-xs text-[var(--fd-text-secondary)]">
            Adding a workspace member grants them access to view and work across this entire project.
          </p>
          {addableCandidates.length === 0 ? (
            <p className="text-xs text-[var(--fd-text-muted)] py-2">
              All workspace members are already part of this project. Invite new teammates from the Team page first.
            </p>
          ) : (
            <Select
              id="modal-add-proj-member"
              label="Workspace Member"
              value={selectedNewMember}
              onChange={(e) => setSelectedNewMember(e.target.value)}
              options={[
                { value: '', label: 'Select a workspace member...' },
                ...addableCandidates.map((m) => ({
                  value: m.userId,
                  label: `${m.user?.name || m.user?.email} (${m.role})`,
                })),
              ]}
            />
          )}
        </form>
      </Modal>
    </PageContainer>
  );
}
