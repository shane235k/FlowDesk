import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import * as notificationsService from './notifications.service.js';

export const listMine = asyncHandler(async (req, res) => {
  const result = await notificationsService.listMyNotifications(
    req.user._id,
    req.query
  );
  return sendSuccess(res, result, 200);
});

export const markRead = asyncHandler(async (req, res) => {
  const result = await notificationsService.markNotificationRead(
    req.user._id,
    req.params.notificationId
  );
  return sendSuccess(res, result, 200);
});

export const markAllRead = asyncHandler(async (req, res) => {
  const workspaceId = req.body?.workspaceId || req.query?.workspaceId || null;
  const result = await notificationsService.markAllNotificationsRead(
    req.user._id,
    workspaceId
  );
  return sendSuccess(res, result, 200);
});
