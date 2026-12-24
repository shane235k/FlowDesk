import api from './api.js';

export async function listWorkspaces() {
  const { data } = await api.get('/workspaces');
  return data.data.workspaces;
}

export async function createWorkspace(payload) {
  const { data } = await api.post('/workspaces', payload);
  return data.data.workspace;
}

export async function getWorkspace(workspaceId) {
  const { data } = await api.get(`/workspaces/${workspaceId}`);
  return data.data.workspace;
}

export async function updateWorkspace(workspaceId, payload) {
  const { data } = await api.patch(`/workspaces/${workspaceId}`, payload);
  return data.data.workspace;
}

export async function transferOwnership(workspaceId, targetUserId) {
  const { data } = await api.post(`/workspaces/${workspaceId}/transfer-ownership`, {
    targetUserId,
  });
  return data.data.workspace;
}

export async function deleteWorkspace(workspaceId, confirmName) {
  const { data } = await api.delete(`/workspaces/${workspaceId}`, {
    data: { confirmName },
  });
  return data.data;
}

export async function listMembers(workspaceId) {
  const { data } = await api.get(`/workspaces/${workspaceId}/members`);
  return data.data.members;
}

export async function updateMemberRole(workspaceId, memberId, role) {
  const { data } = await api.patch(`/workspaces/${workspaceId}/members/${memberId}/role`, {
    role,
  });
  return data.data.member;
}

export async function removeMember(workspaceId, memberId) {
  const { data } = await api.delete(`/workspaces/${workspaceId}/members/${memberId}`);
  return data.data;
}

export async function leaveWorkspace(workspaceId) {
  const { data } = await api.post(`/workspaces/${workspaceId}/members/leave`);
  return data.data;
}

export async function listInvitations(workspaceId) {
  const { data } = await api.get(`/workspaces/${workspaceId}/invitations`);
  return data.data.invitations;
}

export async function createInvitation(workspaceId, payload) {
  const { data } = await api.post(`/workspaces/${workspaceId}/invitations`, payload);
  return data.data.invitation;
}

export async function revokeInvitation(workspaceId, invitationId) {
  const { data } = await api.delete(
    `/workspaces/${workspaceId}/invitations/${invitationId}`
  );
  return data.data.invitation;
}

export async function acceptInvitation(token) {
  const { data } = await api.post('/invitations/accept', { token });
  return data.data.workspace;
}

export async function suggestInviteCandidates(workspaceId, q) {
  const { data } = await api.get(
    `/workspaces/${workspaceId}/invitations/suggestions`,
    { params: { q } }
  );
  return data.data.users || [];
}

export async function listMyInvitations() {
  const { data } = await api.get('/invitations/mine');
  return data.data.invitations || [];
}

export async function acceptInvitationById(invitationId) {
  const { data } = await api.post(`/invitations/${invitationId}/accept`);
  return data.data.workspace;
}

export async function declineInvitationById(invitationId) {
  const { data } = await api.post(`/invitations/${invitationId}/decline`);
  return data.data.invitation;
}
