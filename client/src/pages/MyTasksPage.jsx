import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Kanban, List } from 'lucide-react';
import { PageContainer } from '../components/layout/index.js';
import { ErrorState, Spinner } from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import {
  KanbanBoard,
  TaskFilterBar,
  TaskListView,
} from '../features/tasks/index.js';
import { getApiErrorMessage } from '../services/api.js';
import * as projectService from '../services/project.service.js';
import * as taskService from '../services/task.service.js';
import { filterAndSortTasks } from '../utils/taskUtils.js';

const MY_TASK_TABS = [
  { key: 'board', label: 'Board', icon: Kanban },
  { key: 'list', label: 'List', icon: List },
];

export default function MyTasksPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeView = searchParams.get('view') === 'list' ? 'list' : 'board';

  const { user } = useAuth();
  const { socket, connected, joinProject, leaveProject } = useSocket();
  const { activeWorkspace, workspaceRole } = useWorkspace();
  const timezone = user?.preferences?.timezone || 'UTC';

  const [tasks, setTasks] = useState([]);
  const [projectsById, setProjectsById] = useState(new Map());
  const [filters, setFilters] = useState({ search: '', status: '', priority: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mutationError, setMutationError] = useState('');

  const loadMyTasks = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    setError('');
    try {
      const [myTaskList, projectList] = await Promise.all([
        taskService.listMyTasks(activeWorkspace.id),
        projectService.listProjects(activeWorkspace.id),
      ]);
      setTasks(myTaskList);
      setProjectsById(new Map(projectList.map((p) => [p.id, p])));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load your tasks'));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    loadMyTasks();
  }, [loadMyTasks]);

  useEffect(() => {
    if (!socket || !connected || !activeWorkspace?.id || projectsById.size === 0) return;

    const projectIds = [...projectsById.keys()];
    for (const pid of projectIds) {
      joinProject(activeWorkspace.id, pid);
    }

    function handleTaskCreated({ task }) {
      if (task?.assigneeId === user?.id) {
        setTasks((prev) => (prev.some((t) => t.id === task.id) ? prev : [task, ...prev]));
      }
    }

    function handleTaskUpdated({ task }) {
      setTasks((prev) => {
        const exists = prev.some((t) => t.id === task.id);
        if (task?.assigneeId === user?.id) {
          return exists
            ? prev.map((t) => (t.id === task.id ? task : t))
            : [task, ...prev];
        }
        return exists ? prev.filter((t) => t.id !== task.id) : prev;
      });
    }

    function handleTaskDeleted({ taskId }) {
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    }

    socket.on('task:created', handleTaskCreated);
    socket.on('task:updated', handleTaskUpdated);
    socket.on('task:deleted', handleTaskDeleted);

    return () => {
      socket.off('task:created', handleTaskCreated);
      socket.off('task:updated', handleTaskUpdated);
      socket.off('task:deleted', handleTaskDeleted);
      for (const pid of projectIds) {
        leaveProject(pid);
      }
    };
  }, [socket, connected, activeWorkspace?.id, projectsById, user?.id, joinProject, leaveProject]);

  const filteredTasks = useMemo(
    () => filterAndSortTasks(tasks, filters),
    [tasks, filters]
  );

  const selfMemberList = useMemo(
    () => (user ? [{ userId: user.id, name: user.name, email: user.email }] : []),
    [user]
  );

  const isGlobalManager = workspaceRole === 'Owner' || workspaceRole === 'Admin';

  async function handleUpdateTask(taskId, payload, { optimistic = false } = {}) {
    setMutationError('');
    const snapshot = tasks;
    if (optimistic) {
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, ...payload } : t))
      );
    }
    try {
      const updated = await taskService.updateTask(activeWorkspace.id, taskId, payload);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      return updated;
    } catch (err) {
      if (optimistic) setTasks(snapshot);
      setMutationError(getApiErrorMessage(err, 'Failed to update task'));
      throw err;
    }
  }

  async function handleMoveStatus(task, targetStatus) {
    try {
      await handleUpdateTask(
        task.id,
        { status: targetStatus, version: task.version },
        { optimistic: true }
      );
    } catch {
      // Handled via mutationError
    }
  }

  return (
    <PageContainer
      breadcrumbs={[activeWorkspace?.name || 'Workspace', 'My Tasks']}
      title="My Tasks"
      description="All tasks assigned to you across accessible projects in this workspace."
      tabs={MY_TASK_TABS}
      activeTab={activeView}
      onTabChange={(next) => setSearchParams({ view: next })}
    >
      {error && <ErrorState message={error} onRetry={loadMyTasks} className="mb-4" />}
      {mutationError && (
        <ErrorState
          title="Update failed"
          message={mutationError}
          onRetry={() => setMutationError('')}
          className="mb-4"
        />
      )}

      <TaskFilterBar
        filters={filters}
        onChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
        onReset={() => setFilters({ search: '', status: '', priority: '' })}
        showAssignee={false}
        showStatus={activeView !== 'board'}
      />

      {loading ? (
        <Spinner label="Loading your tasks..." />
      ) : activeView === 'board' ? (
        <KanbanBoard
          tasks={filteredTasks}
          members={selfMemberList}
          isManager={isGlobalManager}
          currentUserId={user?.id}
          timezone={timezone}
          onSelectTask={(t) => navigate(`/projects/${t.projectId}/tasks/${t.id}`)}
          onMoveStatus={handleMoveStatus}
        />
      ) : (
        <TaskListView
          tasks={filteredTasks}
          members={selfMemberList}
          timezone={timezone}
          onSelectTask={(t) => navigate(`/projects/${t.projectId}/tasks/${t.id}`)}
        />
      )}
    </PageContainer>
  );
}
