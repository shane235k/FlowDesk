import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import * as activityService from './activity.service.js';

export const listWorkspace = asyncHandler(async (req, res) => {
  const result = await activityService.listWorkspaceActivity(
    req.workspaceId,
    req.workspaceRole,
    req.user._id,
    req.query
  );
  return sendSuccess(res, result, 200);
});

export const listProject = asyncHandler(async (req, res) => {
  const result = await activityService.listProjectActivity(req.project, req.query);
  return sendSuccess(res, result, 200);
});

export const listTask = asyncHandler(async (req, res) => {
  const result = await activityService.listTaskActivity(req.task, req.query);
  return sendSuccess(res, result, 200);
});
