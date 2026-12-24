import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import AppError from '../../utils/AppError.js';
import User, { toUserDTO } from '../users/user.model.js';
import { syncUserOnboardedStatus } from '../users/users.service.js';

const BCRYPT_ROUNDS = 12;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      v: user.tokenVersion,
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: env.JWT_EXPIRES_IN,
    }
  );
}

function hashResetToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function registerUser({ name, email, password }) {
  const existing = await User.findOne({ email }).lean();
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'DUPLICATE_EMAIL');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({
    name,
    email,
    passwordHash,
  });

  const token = signAccessToken(user);
  return {
    user: toUserDTO(user),
    token,
  };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  await syncUserOnboardedStatus(user);

  const token = signAccessToken(user);
  return {
    user: toUserDTO(user),
    token,
  };
}

/**
 * Stateless JWT logout: the server does not maintain a token blocklist in MVP;
 * clients must discard their stored JWT. Changing or resetting the password
 * increments tokenVersion to immediately revoke all active JWTs.
 */
export function logoutUser() {
  return {
    message: 'Logged out successfully',
  };
}

export async function requestPasswordReset({ email }, logDevResetLink = console.info) {
  const genericResponse = {
    message: 'If an account with that email exists, a password reset link has been sent.',
  };

  const user = await User.findOne({ email });
  if (!user) {
    return genericResponse;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.resetTokenHash = hashResetToken(rawToken);
  user.resetTokenExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  await user.save();

  if (env.NODE_ENV === 'development') {
    const resetUrl = `${env.CLIENT_URL}/reset-password?token=${rawToken}`;
    logDevResetLink(`[DEV ONLY] Password reset link for ${user.email}: ${resetUrl}`);
  }

  return genericResponse;
}

export async function resetPassword({ token, password }) {
  const tokenHash = hashResetToken(token);
  const user = await User.findOne({
    resetTokenHash: tokenHash,
    resetTokenExpiresAt: { $gt: new Date() },
  }).select('+resetTokenHash +resetTokenExpiresAt');

  if (!user) {
    throw new AppError('Password reset token is invalid or expired', 400, 'INVALID_RESET_TOKEN');
  }

  user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  user.resetTokenHash = undefined;
  user.resetTokenExpiresAt = undefined;
  user.tokenVersion += 1;
  await user.save();

  return {
    message: 'Password has been reset successfully',
  };
}
