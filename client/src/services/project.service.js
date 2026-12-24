import api from './api.js';

export async function listProjects(workspaceId, params = {}) {
  const { data } = await api.get(`/workspaces/${workspaceId}/projects`, { params });
  return data.data.projects;
}

export async function createProject(workspaceId, payload) {
  const { data } = await api.post(`/workspaces/${workspaceId}/projects`, payload);
  return data.data.project;
}

export async function getProject(workspaceId, projectId) {
  const { data } = await api.get(`/workspaces/${workspaceId}/projects/${projectId}`);
  return data.data.project;
}

export async function updateProject(workspaceId, projectId, payload) {
  const { data } = await api.patch(`/workspaces/${workspaceId}/projects/${projectId}`, payload);
  return data.data.project;
}

export async function archiveProject(workspaceId, projectId) {
  const { data } = await api.post(`/workspaces/${workspaceId}/projects/${projectId}/archive`);
  return data.data.project;
}

export async function restoreProject(workspaceId, projectId) {
  const { data } = await api.post(`/workspaces/${workspaceId}/projects/${projectId}/restore`);
  return data.data.project;
}

export async function listProjectMembers(workspaceId, projectId) {
  const { data } = await api.get(`/workspaces/${workspaceId}/projects/${projectId}/members`);
  return data.data;
}

export async function addProjectMember(workspaceId, projectId, userId) {
  const { data } = await api.post(`/workspaces/${workspaceId}/projects/${projectId}/members`, {
    userId,
  });
  return data.data.project;
}

export async function removeProjectMember(workspaceId, projectId, userId) {
  const { data } = await api.delete(
    `/workspaces/${workspaceId}/projects/${projectId}/members/${userId}`
  );
  return data.data.project;
}
