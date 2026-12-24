import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import { emitToRoom } from '../../realtime/emitter.js';
import WorkspaceMember from '../memberships/workspaceMember.model.js';
import { logActivity } from '../activity/activity.service.js';
import { createNotifications } from '../notifications/notifications.service.js';
import Comment, { toCommentDTO } from './comment.model.js';

const MENTION_REGEX = /@\[[^\]]+\]\(([a-fA-F0-9]{24})\)/g;

/**
 * Extracts @[Name](userId) tokens from body and validates each candidate
 * against active workspace membership and project access rules.
 */
async function resolveValidMentions(body, project) {
  const candidateIds = new Set();
  for (const match of body.matchAll(MENTION_REGEX)) {
    if (mongoose.Types.ObjectId.isValid(match[1])) {
      candidateIds.add(match[1]);
    }
  }

  if (candidateIds.size === 0) return [];

  const memberships = await WorkspaceMember.find({
    workspaceId: project.workspaceId,
    userId: { $in: [...candidateIds] },
    status: 'active',
  }).lean();

  const projectMemberSet = new Set([
    project.managerId.toString(),
    ...(project.memberIds || []).map((id) => id.toString()),
  ]);

  const validIds = [];
  for (const m of memberships) {
    const uid = m.userId.toString();
    const isAdminOrOwner = m.role === 'Owner' || m.role === 'Admin';
    if (isAdminOrOwner || projectMemberSet.has(uid)) {
      validIds.push(m.userId);
    }
  }

  return validIds;
}

export async function listComments(task, { page = 1, limit = 50 } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
  const skip = (safePage - 1) * safeLimit;

  const filter = {
    workspaceId: task.workspaceId,
    taskId: task._id,
  };

  const [items, total] = await Promise.all([
    Comment.find(filter)
      .populate('authorId', 'name email avatarUrl')
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(safeLimit),
    Comment.countDocuments(filter),
  ]);

  return {
    comments: items.map(toCommentDTO),
    pagination: { page: safePage, limit: safeLimit, total },
  };
}

export async function createComment(task, project, author, body) {
  if (project.status === 'Archived') {
    throw new AppError(
      'Cannot comment on tasks in an archived project',
      400,
      'PROJECT_ARCHIVED'
    );
  }

  const mentions = await resolveValidMentions(body, project);

  const comment = await Comment.create({
    workspaceId: task.workspaceId,
    projectId: task.projectId,
    taskId: task._id,
    authorId: author._id,
    body,
    mentions,
  });

  await comment.populate('authorId', 'name email avatarUrl');
  const dto = toCommentDTO(comment);

  await logActivity({
    workspaceId: task.workspaceId,
    projectId: task.projectId,
    taskId: task._id,
    actorId: author._id,
    entityType: 'comment',
    entityId: comment._id,
    action: 'comment.created',
    metadata: { taskKey: task.key },
  });

  const notificationsToCreate = [];
  const mentionedSet = new Set(mentions.map((id) => id.toString()));

  for (const mentionedUserId of mentionedSet) {
    notificationsToCreate.push({
      recipientId: mentionedUserId,
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      actorId: author._id,
      type: 'mention',
      entityType: 'comment',
      entityId: comment._id,
      title: `Mentioned in ${task.key}`,
      message: `${author.name} mentioned you in a comment on ${task.key}: ${task.title}`,
    });
  }

  const watchers = [task.assigneeId, task.reporterId]
    .filter(Boolean)
    .map((id) => id.toString());
  for (const watcherId of new Set(watchers)) {
    if (!mentionedSet.has(watcherId)) {
      notificationsToCreate.push({
        recipientId: watcherId,
        workspaceId: task.workspaceId,
        projectId: task.projectId,
        taskId: task._id,
        actorId: author._id,
        type: 'task_commented',
        entityType: 'comment',
        entityId: comment._id,
        title: `New comment on ${task.key}`,
        message: `${author.name} commented on ${task.key}: ${task.title}`,
      });
    }
  }

  await createNotifications(notificationsToCreate);
  emitToRoom(`project:${task.projectId.toString()}`, 'comment:created', {
    comment: dto,
  });

  return { comment: dto };
}

export async function updateComment(
  commentId,
  task,
  project,
  isProjectManager,
  user,
  body
) {
  if (project.status === 'Archived') {
    throw new AppError(
      'Cannot edit comments in an archived project',
      400,
      'PROJECT_ARCHIVED'
    );
  }

  if (!mongoose.Types.ObjectId.isValid(commentId)) {
    throw new AppError('Invalid comment identifier', 400, 'INVALID_ID');
  }

  const comment = await Comment.findOne({
    _id: commentId,
    taskId: task._id,
    workspaceId: task.workspaceId,
  });

  if (!comment) {
    throw new AppError('Comment not found', 404, 'COMMENT_NOT_FOUND');
  }

  const isAuthor = comment.authorId.toString() === user._id.toString();
  if (!isAuthor && !isProjectManager) {
    throw new AppError(
      'You do not have permission to edit this comment',
      403,
      'FORBIDDEN'
    );
  }

  const mentions = await resolveValidMentions(body, project);
  comment.body = body;
  comment.mentions = mentions;
  comment.editedAt = new Date();
  await comment.save();
  await comment.populate('authorId', 'name email avatarUrl');

  const dto = toCommentDTO(comment);

  await logActivity({
    workspaceId: task.workspaceId,
    projectId: task.projectId,
    taskId: task._id,
    actorId: user._id,
    entityType: 'comment',
    entityId: comment._id,
    action: 'comment.updated',
    metadata: { taskKey: task.key },
  });

  emitToRoom(`project:${task.projectId.toString()}`, 'comment:updated', {
    comment: dto,
  });

  return { comment: dto };
}

export async function deleteComment(
  commentId,
  task,
  project,
  isProjectManager,
  user
) {
  if (project.status === 'Archived') {
    throw new AppError(
      'Cannot delete comments in an archived project',
      400,
      'PROJECT_ARCHIVED'
    );
  }

  if (!mongoose.Types.ObjectId.isValid(commentId)) {
    throw new AppError('Invalid comment identifier', 400, 'INVALID_ID');
  }

  const comment = await Comment.findOne({
    _id: commentId,
    taskId: task._id,
    workspaceId: task.workspaceId,
  });

  if (!comment) {
    throw new AppError('Comment not found', 404, 'COMMENT_NOT_FOUND');
  }

  const isAuthor = comment.authorId.toString() === user._id.toString();
  if (!isAuthor && !isProjectManager) {
    throw new AppError(
      'You do not have permission to delete this comment',
      403,
      'FORBIDDEN'
    );
  }

  await Comment.deleteOne({ _id: comment._id });

  await logActivity({
    workspaceId: task.workspaceId,
    projectId: task.projectId,
    taskId: task._id,
    actorId: user._id,
    entityType: 'comment',
    entityId: comment._id,
    action: 'comment.deleted',
    metadata: { taskKey: task.key },
  });

  emitToRoom(`project:${task.projectId.toString()}`, 'comment:deleted', {
    commentId: comment._id.toString(),
    taskId: task._id.toString(),
    projectId: task.projectId.toString(),
  });

  return { message: 'Comment deleted successfully' };
}
