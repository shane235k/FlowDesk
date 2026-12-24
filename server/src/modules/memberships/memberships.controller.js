import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import * as membershipsService from './memberships.service.js';

export const list = asyncHandler(async (req, res) => {
  const result = await membershipsService.listMembers(req.workspaceId);
  return sendSuccess(res, result, 200);
});

export const updateRole = asyncHandler(async (req, res) => {
  const result = await membershipsService.updateMemberRole(
    req.workspaceId,
    req.params.memberId,
    req.body.role,
    req.user._id
  );
  return sendSuccess(res, result, 200);
});

export const remove = asyncHandler(async (req, res) => {
  const result = await membershipsService.removeMember(
    req.workspaceId,
    req.params.memberId,
    req.user._id
  );
  return sendSuccess(res, result, 200);
});

export const leave = asyncHandler(async (req, res) => {
  const result = await membershipsService.leaveWorkspace(
    req.workspaceId,
    req.user._id
  );
  return sendSuccess(res, result, 200);
});
