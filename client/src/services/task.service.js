import api from './api.js';

export async function listProjectTasks(workspaceId, projectId, params = {}) {
  const { data } = await api.get(
    `/workspaces/${workspaceId}/projects/${projectId}/tasks`,
    { params }
  );
  return data.data;
}

export async function listMyTasks(workspaceId, params = {}) {
  const { data } = await api.get(`/workspaces/${workspaceId}/tasks/my`, { params });
  return data.data.tasks;
}

export async function createTask(workspaceId, projectId, payload) {
  const { data } = await api.post(
    `/workspaces/${workspaceId}/projects/${projectId}/tasks`,
    payload
  );
  return data.data.task;
}

export async function getTask(workspaceId, taskId) {
  const { data } = await api.get(`/workspaces/${workspaceId}/tasks/${taskId}`);
  return data.data.task;
}

export async function updateTask(workspaceId, taskId, payload) {
  const { data } = await api.patch(`/workspaces/${workspaceId}/tasks/${taskId}`, payload);
  return data.data.task;
}

export async function toggleChecklistItem(workspaceId, taskId, itemId, completed) {
  const { data } = await api.patch(
    `/workspaces/${workspaceId}/tasks/${taskId}/checklist/${itemId}`,
    { completed }
  );
  return data.data.task;
}

export async function deleteTask(workspaceId, taskId) {
  const { data } = await api.delete(`/workspaces/${workspaceId}/tasks/${taskId}`);
  return data.data;
}
