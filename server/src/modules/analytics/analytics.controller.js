import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import * as analyticsService from './analytics.service.js';

export const dashboard = asyncHandler(async (req, res) => {
  const result = await analyticsService.getPersonalDashboard(
    req.workspaceId,
    req.workspaceRole,
    req.user._id
  );
  return sendSuccess(res, result, 200);
});

export const workspace = asyncHandler(async (req, res) => {
  const result = await analyticsService.getWorkspaceAnalytics(
    req.workspaceId,
    req.workspaceRole,
    req.user._id
  );
  return sendSuccess(res, result, 200);
});

export const project = asyncHandler(async (req, res) => {
  const result = await analyticsService.getProjectAnalytics(req.project);
  return sendSuccess(res, result, 200);
});
