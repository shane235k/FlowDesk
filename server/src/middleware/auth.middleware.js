import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import User from '../modules/users/user.model.js';

/**
 * Verifies the Bearer JWT (HS256), loads the user, and ensures tokenVersion matches.
 */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new AppError('Authentication token is invalid or expired', 401, 'UNAUTHORIZED');
  }

  if (!payload?.sub || typeof payload.v !== 'number') {
    throw new AppError('Authentication token is invalid', 401, 'UNAUTHORIZED');
  }

  const user = await User.findById(payload.sub);
  if (!user || user.tokenVersion !== payload.v) {
    throw new AppError('Session is no longer valid', 401, 'UNAUTHORIZED');
  }

  req.user = user;
  next();
});
