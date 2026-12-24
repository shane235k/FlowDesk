import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import { emitToUser } from '../../realtime/emitter.js';
import Notification, { toNotificationDTO } from './notification.model.js';

/**
 * Persists notifications with deduplication and self-notification suppression,
 * then delivers them via Socket.IO to each recipient's personal room.
 */
export async function createNotifications(entries = []) {
  const seen = new Set();
  const docsToInsert = [];

  for (const entry of entries) {
    if (!entry?.recipientId) continue;
    const recipientStr = entry.recipientId.toString();
    const actorStr = entry.actorId ? entry.actorId.toString() : null;

    if (actorStr && recipientStr === actorStr) continue;

    const dedupeKey = `${recipientStr}:${entry.type}:${entry.entityId ? entry.entityId.toString() : ''}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    docsToInsert.push({
      recipientId: entry.recipientId,
      workspaceId: entry.workspaceId || null,
      projectId: entry.projectId || null,
      taskId: entry.taskId || null,
      actorId: entry.actorId || null,
      type: entry.type,
      entityType: entry.entityType || null,
      entityId: entry.entityId || null,
      title: entry.title,
      message: entry.message,
      ...(entry.dedupeKey ? { dedupeKey: entry.dedupeKey } : {}),
    });
  }

  if (docsToInsert.length === 0) return [];

  const candidateKeys = docsToInsert.map((d) => d.dedupeKey).filter(Boolean);
  let filteredDocs = docsToInsert;
  if (candidateKeys.length > 0) {
    const existing = await Notification.find({
      dedupeKey: { $in: candidateKeys },
    })
      .select('dedupeKey')
      .lean();
    const existingSet = new Set(existing.map((e) => e.dedupeKey));
    filteredDocs = docsToInsert.filter(
      (d) => !d.dedupeKey || !existingSet.has(d.dedupeKey)
    );
  }

  if (filteredDocs.length === 0) return [];

  const created = await Notification.insertMany(filteredDocs);
  const populated = await Notification.find({
    _id: { $in: created.map((c) => c._id) },
  }).populate('actorId', 'name email avatarUrl');

  const dtos = populated.map(toNotificationDTO);
  for (const dto of dtos) {
    emitToUser(dto.recipientId, 'notification:new', { notification: dto });
  }

  return dtos;
}

export async function listMyNotifications(
  userId,
  { workspaceId, unreadOnly, page = 1, limit = 20 } = {}
) {
  const filter = { recipientId: userId };
  if (workspaceId && mongoose.Types.ObjectId.isValid(workspaceId)) {
    filter.workspaceId = workspaceId;
  }
  if (unreadOnly === 'true' || unreadOnly === true) {
    filter.readAt = null;
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (safePage - 1) * safeLimit;

  const unreadFilter = {
    recipientId: userId,
    readAt: null,
    ...(filter.workspaceId ? { workspaceId: filter.workspaceId } : {}),
  };

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .populate('actorId', 'name email avatarUrl')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit),
    Notification.countDocuments(filter),
    Notification.countDocuments(unreadFilter),
  ]);

  return {
    notifications: items.map(toNotificationDTO),
    unreadCount,
    pagination: { page: safePage, limit: safeLimit, total },
  };
}

export async function markNotificationRead(userId, notificationId) {
  if (!mongoose.Types.ObjectId.isValid(notificationId)) {
    throw new AppError('Invalid notification identifier', 400, 'INVALID_ID');
  }

  const notification = await Notification.findOne({
    _id: notificationId,
    recipientId: userId,
  }).populate('actorId', 'name email avatarUrl');

  if (!notification) {
    throw new AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
  }

  if (!notification.readAt) {
    notification.readAt = new Date();
    await notification.save();
  }

  const dto = toNotificationDTO(notification);
  emitToUser(userId, 'notification:read', { notificationId: dto.id });
  return { notification: dto };
}

export async function markAllNotificationsRead(userId, workspaceId = null) {
  const filter = { recipientId: userId, readAt: null };
  if (workspaceId && mongoose.Types.ObjectId.isValid(workspaceId)) {
    filter.workspaceId = workspaceId;
  }

  const result = await Notification.updateMany(filter, {
    $set: { readAt: new Date() },
  });

  emitToUser(userId, 'notifications:all_read', {
    workspaceId: workspaceId ? workspaceId.toString() : null,
  });

  return { modifiedCount: result.modifiedCount };
}
