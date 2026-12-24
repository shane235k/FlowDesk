import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import * as workspacesService from './workspaces.service.js';

export const create = asyncHandler(async (req, res) => {
  const result = await workspacesService.createWorkspace(req.user._id, req.body);
  return sendSuccess(res, result, 201);
});

export const listMine = asyncHandler(async (req, res) => {
  const result = await workspacesService.listUserWorkspaces(req.user._id);
  return sendSuccess(res, result, 200);
});

export const getOne = asyncHandler(async (req, res) => {
  const result = workspacesService.getWorkspaceDetails(
    req.workspace,
    req.workspaceRole
  );
  return sendSuccess(res, result, 200);
});

export const update = asyncHandler(async (req, res) => {
  const result = await workspacesService.updateWorkspace(
    req.workspace,
    req.workspaceRole,
    req.body,
    req.user._id
  );
  return sendSuccess(res, result, 200);
});

export const transfer = asyncHandler(async (req, res) => {
  const result = await workspacesService.transferOwnership(
    req.workspace,
    req.user._id,
    req.body.targetUserId
  );
  return sendSuccess(res, result, 200);
});

export const remove = asyncHandler(async (req, res) => {
  const result = await workspacesService.deleteWorkspace(
    req.workspace,
    req.body.confirmName
  );
  return sendSuccess(res, result, 200);
});
