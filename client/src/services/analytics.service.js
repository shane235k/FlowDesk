import api from './api.js';

export async function getDashboard(workspaceId) {
  const { data } = await api.get(`/workspaces/${workspaceId}/analytics/dashboard`);
  return data.data;
}

export async function getWorkspaceAnalytics(workspaceId) {
  const { data } = await api.get(`/workspaces/${workspaceId}/analytics/workspace`);
  return data.data;
}

export async function getProjectAnalytics(workspaceId, projectId) {
  const { data } = await api.get(
    `/workspaces/${workspaceId}/analytics/projects/${projectId}`
  );
  return data.data;
}

export async function globalSearch(workspaceId, params) {
  const { data } = await api.get(`/workspaces/${workspaceId}/search`, { params });
  return data.data;
}
