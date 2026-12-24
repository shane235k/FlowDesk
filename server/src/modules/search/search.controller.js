import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import * as searchService from './search.service.js';

export const search = asyncHandler(async (req, res) => {
  const result = await searchService.globalSearch(
    req.workspaceId,
    req.workspaceRole,
    req.user._id,
    req.query
  );
  return sendSuccess(res, result, 200);
});
