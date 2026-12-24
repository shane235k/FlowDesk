import { useCallback, useEffect, useState } from 'react';
import { useSocket } from '../context/SocketContext.jsx';
import { getApiErrorMessage } from '../services/api.js';
import * as projectService from '../services/project.service.js';
import * as taskService from '../services/task.service.js';

const DEFAULT_FILTERS = {
  search: '',
  status: '',
  priority: '',
  assigneeId: '',
  sortBy: 'createdAt',
  sortOrder: 'desc',
  page: 1,
  limit: 50,
};

/**
 * Shared single-source-of-truth hook for a project's tasks, members, and mutations.
 * Keeps Board, List, Calendar, and Timeline views synchronized.
 */
export function useProjectTasks(workspaceId, projectId) {
  const { socket, connected, joinProject, leaveProject } = useSocket();
  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0 });
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mutationError, setMutationError] = useState('');

  const fetchAll = useCallback(async () => {
    if (!workspaceId || !projectId) return;
    setLoading(true);
    setError('');
    try {
      const queryParams = {};
      if (filters.search.trim()) queryParams.search = filters.search.trim();
      if (filters.status) queryParams.status = filters.status;
      if (filters.priority) queryParams.priority = filters.priority;
      if (filters.assigneeId) queryParams.assigneeId = filters.assigneeId;
      queryParams.sortBy = filters.sortBy;
      queryParams.sortOrder = filters.sortOrder;
      queryParams.page = filters.page;
      queryParams.limit = filters.limit;

      const [proj, memberData, taskData] = await Promise.all([
        projectService.getProject(workspaceId, projectId),
        projectService.listProjectMembers(workspaceId, projectId),
        taskService.listProjectTasks(workspaceId, projectId, queryParams),
      ]);

      setProject(proj);
      setMembers(memberData.members || []);
      setTasks(taskData.tasks || []);
      setPagination(taskData.pagination || { page: 1, limit: 50, total: 0 });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load project tasks'));
    } finally {
      setLoading(false);
    }
  }, [workspaceId, projectId, filters]);

  useEffect(() => {
    setTasks([]);
    setProject(null);
    setMembers([]);
  }, [workspaceId, projectId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (!socket || !connected || !workspaceId || !projectId) return;

    joinProject(workspaceId, projectId);

    function handleTaskCreated({ task }) {
      if (task?.projectId !== projectId) return;
      setTasks((prev) => {
        if (prev.some((t) => t.id === task.id)) return prev;
        setPagination((p) => ({ ...p, total: p.total + 1 }));
        return [task, ...prev];
      });
    }

    function handleTaskUpdated({ task }) {
      if (task?.projectId !== projectId) return;
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    }

    function handleTaskDeleted({ taskId, projectId: evtProjId }) {
      if (evtProjId !== projectId) return;
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    }

    socket.on('task:created', handleTaskCreated);
    socket.on('task:updated', handleTaskUpdated);
    socket.on('task:deleted', handleTaskDeleted);

    return () => {
      socket.off('task:created', handleTaskCreated);
      socket.off('task:updated', handleTaskUpdated);
      socket.off('task:deleted', handleTaskDeleted);
      leaveProject(projectId);
    };
  }, [socket, connected, workspaceId, projectId, joinProject, leaveProject]);

  const updateFilters = useCallback((patch) => {
    setFilters((prev) => ({
      ...prev,
      ...patch,
      page: patch.page !== undefined ? patch.page : 1,
    }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const createTask = useCallback(
    async (payload) => {
      setMutationError('');
      const created = await taskService.createTask(workspaceId, projectId, payload);
      setTasks((prev) => {
        if (prev.some((t) => t.id === created.id)) return prev;
        setPagination((p) => ({ ...p, total: p.total + 1 }));
        return [created, ...prev];
      });
      return created;
    },
    [workspaceId, projectId]
  );

  useEffect(() => {
    function handleTaskCreated(e) {
      const created = e.detail;
      if (!created || created.projectId !== projectId) return;
      setTasks((prev) => {
        if (prev.some((t) => t.id === created.id)) return prev;
        setPagination((p) => ({ ...p, total: p.total + 1 }));
        return [created, ...prev];
      });
    }
    window.addEventListener('flowdesk:task-created', handleTaskCreated);
    return () => {
      window.removeEventListener('flowdesk:task-created', handleTaskCreated);
    };
  }, [projectId]);

  const updateTask = useCallback(
    async (taskId, payload, { optimistic = false } = {}) => {
      setMutationError('');
      const snapshot = tasks;
      if (optimistic) {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, ...payload } : t))
        );
      }

      try {
        const updated = await taskService.updateTask(workspaceId, taskId, payload);
        setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
        return updated;
      } catch (err) {
        if (optimistic) {
          setTasks(snapshot);
        }
        const msg = getApiErrorMessage(err, 'Failed to update task');
        setMutationError(msg);
        throw err;
      }
    },
    [workspaceId, tasks]
  );

  const toggleChecklist = useCallback(
    async (taskId, itemId, completed) => {
      setMutationError('');
      const updated = await taskService.toggleChecklistItem(
        workspaceId,
        taskId,
        itemId,
        completed
      );
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      return updated;
    },
    [workspaceId]
  );

  const deleteTask = useCallback(
    async (taskId) => {
      setMutationError('');
      await taskService.deleteTask(workspaceId, taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      setPagination((prev) => ({ ...prev, total: Math.max(0, prev.total - 1) }));
    },
    [workspaceId]
  );

  return {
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
    refresh: fetchAll,
    createTask,
    updateTask,
    toggleChecklist,
    deleteTask,
  };
}
