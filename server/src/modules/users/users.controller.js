import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import * as usersService from './users.service.js';

export const getMe = asyncHandler(async (req, res) => {
  const result = await usersService.getProfile(req.user);
  return sendSuccess(res, result, 200);
});

export const updateMe = asyncHandler(async (req, res) => {
  const result = await usersService.updateProfile(req.user._id, req.body);
  return sendSuccess(res, result, 200);
});

export const updatePassword = asyncHandler(async (req, res) => {
  const result = await usersService.changePassword(req.user._id, req.body);
  return sendSuccess(res, result, 200);
});
