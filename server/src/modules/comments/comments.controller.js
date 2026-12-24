import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import * as commentsService from './comments.service.js';

export const list = asyncHandler(async (req, res) => {
  const result = await commentsService.listComments(req.task, req.query);
  return sendSuccess(res, result, 200);
});

export const create = asyncHandler(async (req, res) => {
  const result = await commentsService.createComment(
    req.task,
    req.project,
    req.user,
    req.body.body
  );
  return sendSuccess(res, result, 201);
});

export const update = asyncHandler(async (req, res) => {
  const result = await commentsService.updateComment(
    req.params.commentId,
    req.task,
    req.project,
    req.isProjectManager,
    req.user,
    req.body.body
  );
  return sendSuccess(res, result, 200);
});

export const remove = asyncHandler(async (req, res) => {
  const result = await commentsService.deleteComment(
    req.params.commentId,
    req.task,
    req.project,
    req.isProjectManager,
    req.user
  );
  return sendSuccess(res, result, 200);
});
