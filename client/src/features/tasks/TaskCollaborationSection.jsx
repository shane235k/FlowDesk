import { useCallback, useEffect, useRef, useState } from 'react';
import { AtSign, Download, Paperclip, Pencil, Send, Trash2, Upload } from 'lucide-react';
import {
  Avatar,
  Button,
  Dropdown,
  ErrorState,
  Spinner,
  Tabs,
  Textarea,
} from '../../components/ui/index.js';
import { useSocket } from '../../context/SocketContext.jsx';
import { getApiErrorMessage } from '../../services/api.js';
import * as collaborationService from '../../services/collaboration.service.js';
import { formatActivityText, parseCommentSegments } from '../../utils/activityUtils.js';
import { formatTaskDate } from '../../utils/taskUtils.js';

const COLLAB_TABS = [
  { key: 'comments', label: 'Comments' },
  { key: 'attachments', label: 'Attachments' },
  { key: 'activity', label: 'Activity' },
];

function formatFileSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Comments (with @mentions + moderation) and Task Activity feed inside TaskDetailDrawer.
 */
export default function TaskCollaborationSection({
  workspaceId,
  taskId,
  members = [],
  currentUserId,
  isManager = false,
  timezone = 'UTC',
}) {
  const { socket } = useSocket();
  const [activeTab, setActiveTab] = useState('comments');

  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState('');
  const [newBody, setNewBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editingBody, setEditingBody] = useState('');

  const [activities, setActivities] = useState([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');

  const [attachments, setAttachments] = useState([]);
  const [attachmentsLoading, setAttachmentsLoading] = useState(false);
  const [attachmentsError, setAttachmentsError] = useState('');
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadSuccess, setUploadSuccess] = useState('');
  const fileInputRef = useRef(null);

  const loadComments = useCallback(async () => {
    if (!workspaceId || !taskId) return;
    setCommentsLoading(true);
    setCommentsError('');
    try {
      const data = await collaborationService.listComments(workspaceId, taskId);
      setComments(data.comments || []);
    } catch (err) {
      setCommentsError(getApiErrorMessage(err, 'Failed to load comments'));
    } finally {
      setCommentsLoading(false);
    }
  }, [workspaceId, taskId]);

  const loadActivity = useCallback(async () => {
    if (!workspaceId || !taskId) return;
    setActivityLoading(true);
    setActivityError('');
    try {
      const data = await collaborationService.listTaskActivity(workspaceId, taskId);
      setActivities(data.activities || []);
    } catch (err) {
      setActivityError(getApiErrorMessage(err, 'Failed to load activity'));
    } finally {
      setActivityLoading(false);
    }
  }, [workspaceId, taskId]);

  const loadAttachments = useCallback(async () => {
    if (!workspaceId || !taskId) return;
    setAttachmentsLoading(true);
    setAttachmentsError('');
    try {
      const list = await collaborationService.listAttachments(workspaceId, taskId);
      setAttachments(list || []);
    } catch (err) {
      setAttachmentsError(getApiErrorMessage(err, 'Failed to load attachments'));
    } finally {
      setAttachmentsLoading(false);
    }
  }, [workspaceId, taskId]);

  useEffect(() => {
    loadComments();
    loadAttachments();
    loadActivity();
  }, [loadComments, loadAttachments, loadActivity]);

  useEffect(() => {
    if (!socket || !taskId) return;

    function handleCreated({ comment }) {
      if (comment?.taskId !== taskId) return;
      setComments((prev) =>
        prev.some((c) => c.id === comment.id) ? prev : [...prev, comment]
      );
    }

    function handleUpdated({ comment }) {
      if (comment?.taskId !== taskId) return;
      setComments((prev) => prev.map((c) => (c.id === comment.id ? comment : c)));
    }

    function handleDeleted({ commentId, taskId: evtTaskId }) {
      if (evtTaskId !== taskId) return;
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    }

    function handleActivity({ activity }) {
      if (activity?.taskId !== taskId) return;
      setActivities((prev) =>
        prev.some((a) => a.id === activity.id) ? prev : [activity, ...prev]
      );
    }

    function handleAttachmentCreated({ attachment }) {
      if (attachment?.taskId !== taskId) return;
      setAttachments((prev) =>
        prev.some((a) => a.id === attachment.id) ? prev : [attachment, ...prev]
      );
    }

    function handleAttachmentDeleted({ attachmentId, taskId: evtTaskId }) {
      if (evtTaskId !== taskId) return;
      setAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
    }

    socket.on('comment:created', handleCreated);
    socket.on('comment:updated', handleUpdated);
    socket.on('comment:deleted', handleDeleted);
    socket.on('activity:created', handleActivity);
    socket.on('attachment:created', handleAttachmentCreated);
    socket.on('attachment:deleted', handleAttachmentDeleted);

    return () => {
      socket.off('comment:created', handleCreated);
      socket.off('comment:updated', handleUpdated);
      socket.off('comment:deleted', handleDeleted);
      socket.off('activity:created', handleActivity);
      socket.off('attachment:created', handleAttachmentCreated);
      socket.off('attachment:deleted', handleAttachmentDeleted);
    };
  }, [socket, taskId]);

  async function handleAddComment() {
    if (!newBody.trim()) return;
    setSubmitting(true);
    setCommentsError('');
    try {
      const created = await collaborationService.createComment(
        workspaceId,
        taskId,
        newBody.trim()
      );
      setComments((prev) =>
        prev.some((c) => c.id === created.id) ? prev : [...prev, created]
      );
      setNewBody('');
    } catch (err) {
      setCommentsError(getApiErrorMessage(err, 'Failed to post comment'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveEdit(commentId) {
    if (!editingBody.trim()) return;
    setCommentsError('');
    try {
      const updated = await collaborationService.updateComment(
        workspaceId,
        taskId,
        commentId,
        editingBody.trim()
      );
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
      setEditingId(null);
      setEditingBody('');
    } catch (err) {
      setCommentsError(getApiErrorMessage(err, 'Failed to update comment'));
    }
  }

  async function handleDeleteComment(commentId) {
    setCommentsError('');
    try {
      await collaborationService.deleteComment(workspaceId, taskId, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      setCommentsError(getApiErrorMessage(err, 'Failed to delete comment'));
    }
  }

  function insertMention(member) {
    const token = `@[${member.name}](${member.userId}) `;
    setNewBody((prev) => (prev && !prev.endsWith(' ') ? `${prev} ${token}` : `${prev}${token}`));
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachmentsError('');
    setUploadSuccess('');
    setUploadProgress(0);
    try {
      const created = await collaborationService.uploadAttachment(
        workspaceId,
        taskId,
        file,
        (pct) => setUploadProgress(pct)
      );
      setAttachments((prev) =>
        prev.some((a) => a.id === created.id) ? prev : [created, ...prev]
      );
      setUploadSuccess(`Uploaded ${created.originalName}`);
    } catch (err) {
      setAttachmentsError(getApiErrorMessage(err, 'Failed to upload file'));
    } finally {
      setUploadProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleDeleteAttachment(attachmentId) {
    setAttachmentsError('');
    try {
      await collaborationService.deleteAttachment(workspaceId, taskId, attachmentId);
      setAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
    } catch (err) {
      setAttachmentsError(getApiErrorMessage(err, 'Failed to delete attachment'));
    }
  }

  return (
    <div className="pt-4 mt-4 border-t border-[var(--fd-border)] space-y-3">
      <Tabs items={COLLAB_TABS} activeKey={activeTab} onChange={setActiveTab} />

      {activeTab === 'comments' ? (
        <div className="space-y-3">
          {commentsError && <ErrorState message={commentsError} onRetry={loadComments} />}

          {commentsLoading ? (
            <Spinner label="Loading comments..." className="py-4" />
          ) : comments.length === 0 ? (
            <p className="text-xs text-[var(--fd-text-muted)] py-2">
              No comments yet. Start the discussion below.
            </p>
          ) : (
            <div className="space-y-2.5">
              {comments.map((c) => {
                const canModerate = c.authorId === currentUserId || isManager;
                const isEditing = editingId === c.id;
                const segments = parseCommentSegments(c.body);

                return (
                  <div
                    key={c.id}
                    className="p-2.5 border border-[var(--fd-border)] rounded-[var(--fd-radius-md)] bg-[var(--fd-surface)] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar name={c.author?.name || 'User'} size="xs" />
                        <span className="text-xs font-semibold text-[var(--fd-text-primary)] truncate">
                          {c.author?.name || 'Member'}
                        </span>
                        <span className="text-[11px] text-[var(--fd-text-muted)]">
                          {formatTaskDate(c.createdAt, timezone)}
                          {c.editedAt ? ' (edited)' : ''}
                        </span>
                      </div>
                      {canModerate && !isEditing && (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Edit comment"
                            onClick={() => {
                              setEditingId(c.id);
                              setEditingBody(c.body);
                            }}
                          >
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Delete comment"
                            onClick={() => handleDeleteComment(c.id)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="space-y-2">
                        <Textarea
                          value={editingBody}
                          onChange={(e) => setEditingBody(e.target.value)}
                          rows={2}
                        />
                        <div className="flex items-center gap-2 justify-end">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleSaveEdit(c.id)}
                          >
                            Save
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-[var(--fd-text-primary)] whitespace-pre-wrap">
                        {segments.map((seg, idx) =>
                          seg.type === 'mention' ? (
                            <span
                              key={idx}
                              className="font-medium text-[var(--fd-blue)] bg-[var(--fd-blue-tint-sm)] px-1 rounded"
                            >
                              {seg.value}
                            </span>
                          ) : (
                            <span key={idx}>{seg.value}</span>
                          )
                        )}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Comment Composer */}
          <div className="space-y-2 pt-1">
            <Textarea
              id="new-comment-body"
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Write a comment... Use Mention to tag a teammate."
              rows={2}
            />
            <div className="flex items-center justify-between gap-2">
              <Dropdown
                menuClassName="w-56"
                trigger={
                  <Button variant="secondary" size="sm">
                    <AtSign className="h-3.5 w-3.5" />
                    <span>Mention</span>
                  </Button>
                }
              >
                {({ close }) => (
                  <div className="py-1 max-h-48 overflow-y-auto">
                    {members.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-[var(--fd-text-muted)]">
                        No project members available
                      </div>
                    ) : (
                      members.map((m) => (
                        <button
                          key={m.userId}
                          type="button"
                          onClick={() => {
                            insertMention(m);
                            close();
                          }}
                          className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-[var(--fd-text-primary)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer text-left"
                        >
                          <Avatar name={m.name} size="xs" />
                          <span className="truncate">{m.name}</span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </Dropdown>

              <Button
                variant="primary"
                size="sm"
                loading={submitting}
                disabled={!newBody.trim()}
                onClick={handleAddComment}
              >
                <Send className="h-3.5 w-3.5" />
                <span>Comment</span>
              </Button>
            </div>
          </div>
        </div>
      ) : activeTab === 'attachments' ? (
        <div className="space-y-3">
          {attachmentsError && (
            <ErrorState message={attachmentsError} onRetry={loadAttachments} />
          )}
          {uploadSuccess && (
            <div className="p-2.5 text-xs font-medium text-[var(--fd-blue)] bg-[var(--fd-blue-tint-sm)] border border-[var(--fd-blue-tint-md)] rounded-[var(--fd-radius-md)]">
              {uploadSuccess}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[var(--fd-text-secondary)]">
              Max 5MB (PNG, JPEG, WEBP, PDF, TXT, CSV, DOCX, XLSX)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileUpload}
              className="hidden"
              id="task-attachment-input"
            />
            <Button
              variant="secondary"
              size="sm"
              loading={uploadProgress !== null}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>
                {uploadProgress !== null ? `Uploading ${uploadProgress}%` : 'Upload File'}
              </span>
            </Button>
          </div>

          {uploadProgress !== null && (
            <div className="h-1.5 w-full bg-[var(--fd-divider)] rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--fd-blue)] transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}

          {attachmentsLoading ? (
            <Spinner label="Loading attachments..." className="py-4" />
          ) : attachments.length === 0 ? (
            <p className="text-xs text-[var(--fd-text-muted)] py-2">
              No attachments uploaded for this task yet.
            </p>
          ) : (
            <div className="space-y-2">
              {attachments.map((att) => {
                const canDelete = isManager || att.uploadedBy === currentUserId;
                return (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-2 p-2.5 border border-[var(--fd-border)] rounded-[var(--fd-radius-md)] bg-[var(--fd-surface)]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Paperclip className="h-3.5 w-3.5 text-[var(--fd-blue)] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[var(--fd-text-primary)] truncate">
                          {att.originalName}
                        </p>
                        <p className="text-[11px] text-[var(--fd-text-muted)]">
                          {formatFileSize(att.size)} · {att.uploader?.name || 'Member'} ·{' '}
                          {formatTaskDate(att.createdAt, timezone)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Download ${att.originalName}`}
                        onClick={() =>
                          collaborationService.downloadAttachment(
                            workspaceId,
                            taskId,
                            att.id,
                            att.originalName
                          )
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete ${att.originalName}`}
                          onClick={() => handleDeleteAttachment(att.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {activityError && <ErrorState message={activityError} onRetry={loadActivity} />}
          {activityLoading ? (
            <Spinner label="Loading activity..." className="py-4" />
          ) : activities.length === 0 ? (
            <p className="text-xs text-[var(--fd-text-muted)] py-2">
              No activity recorded for this task yet.
            </p>
          ) : (
            <div className="space-y-2">
              {activities.map((a) => (
                <div
                  key={a.id}
                  className="flex items-start justify-between gap-2 py-1.5 border-b border-[var(--fd-divider)] last:border-b-0 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar name={a.actor?.name || 'User'} size="xs" variant="neutral" />
                    <span className="text-[var(--fd-text-primary)]">
                      {formatActivityText(a)}
                    </span>
                  </div>
                  <span className="text-[11px] text-[var(--fd-text-muted)] shrink-0">
                    {formatTaskDate(a.createdAt, timezone)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
