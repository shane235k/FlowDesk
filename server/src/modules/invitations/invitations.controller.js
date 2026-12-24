import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import * as invitationsService from './invitations.service.js';

export const list = asyncHandler(async (req, res) => {
  const result = await invitationsService.listInvitations(req.workspaceId);
  return sendSuccess(res, result, 200);
});

export const create = asyncHandler(async (req, res) => {
  const result = await invitationsService.createInvitation(
    req.workspace,
    req.user._id,
    req.body
  );
  return sendSuccess(res, result, 201);
});

export const revoke = asyncHandler(async (req, res) => {
  const result = await invitationsService.revokeInvitation(
    req.workspaceId,
    req.params.invitationId,
    req.user._id
  );
  return sendSuccess(res, result, 200);
});

export const accept = asyncHandler(async (req, res) => {
  const result = await invitationsService.acceptInvitation(
    req.user,
    req.body.token
  );
  return sendSuccess(res, result, 200);
});

export const suggestions = asyncHandler(async (req, res) => {
  const result = await invitationsService.suggestInviteCandidates(
    req.workspaceId,
    req.query.q
  );
  return sendSuccess(res, result, 200);
});

export const listMine = asyncHandler(async (req, res) => {
  const result = await invitationsService.listMyPendingInvitations(req.user);
  return sendSuccess(res, result, 200);
});

export const acceptById = asyncHandler(async (req, res) => {
  const result = await invitationsService.acceptInvitationById(
    req.user,
    req.params.invitationId
  );
  return sendSuccess(res, result, 200);
});

export const declineById = asyncHandler(async (req, res) => {
  const result = await invitationsService.declineInvitationById(
    req.user,
    req.params.invitationId
  );
  return sendSuccess(res, result, 200);
});
