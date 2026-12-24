import api from './api.js';

export async function listComments(workspaceId, taskId, params = {}) {
  const { data } = await api.get(
    `/workspaces/${workspaceId}/tasks/${taskId}/comments`,
    { params }
  );
  return data.data;
}

export async function createComment(workspaceId, taskId, body) {
  const { data } = await api.post(
    `/workspaces/${workspaceId}/tasks/${taskId}/comments`,
    { body }
  );
  return data.data.comment;
}

export async function updateComment(workspaceId, taskId, commentId, body) {
  const { data } = await api.patch(
    `/workspaces/${workspaceId}/tasks/${taskId}/comments/${commentId}`,
    { body }
  );
  return data.data.comment;
}

export async function deleteComment(workspaceId, taskId, commentId) {
  const { data } = await api.delete(
    `/workspaces/${workspaceId}/tasks/${taskId}/comments/${commentId}`
  );
  return data.data;
}

export async function listWorkspaceActivity(workspaceId, params = {}) {
  const { data } = await api.get(`/workspaces/${workspaceId}/activity`, { params });
  return data.data;
}

export async function listProjectActivity(workspaceId, projectId, params = {}) {
  const { data } = await api.get(
    `/workspaces/${workspaceId}/projects/${projectId}/activity`,
    { params }
  );
  return data.data;
}

export async function listTaskActivity(workspaceId, taskId, params = {}) {
  const { data } = await api.get(
    `/workspaces/${workspaceId}/tasks/${taskId}/activity`,
    { params }
  );
  return data.data;
}

export async function listNotifications(params = {}) {
  const { data } = await api.get('/notifications', { params });
  return data.data;
}

export async function markNotificationRead(notificationId) {
  const { data } = await api.patch(`/notifications/${notificationId}/read`);
  return data.data.notification;
}

export async function markAllNotificationsRead(workspaceId = null) {
  const { data } = await api.patch('/notifications/read-all', { workspaceId });
  return data.data;
}

export async function listAttachments(workspaceId, taskId) {
  const { data } = await api.get(
    `/workspaces/${workspaceId}/tasks/${taskId}/attachments`
  );
  return data.data.attachments;
}

export async function uploadAttachment(workspaceId, taskId, file, onProgress) {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await api.post(
    `/workspaces/${workspaceId}/tasks/${taskId}/attachments`,
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (evt) => {
        if (evt.total && onProgress) {
          onProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      },
    }
  );
  return data.data.attachment;
}

export async function downloadAttachment(workspaceId, taskId, attachmentId, filename) {
  const res = await api.get(
    `/workspaces/${workspaceId}/tasks/${taskId}/attachments/${attachmentId}/download`,
    { responseType: 'blob' }
  );
  const url = window.URL.createObjectURL(res.data);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename || 'attachment');
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function deleteAttachment(workspaceId, taskId, attachmentId) {
  const { data } = await api.delete(
    `/workspaces/${workspaceId}/tasks/${taskId}/attachments/${attachmentId}`
  );
  return data.data;
}
