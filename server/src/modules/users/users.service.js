import bcrypt from 'bcryptjs';
import AppError from '../../utils/AppError.js';
import WorkspaceMember from '../memberships/workspaceMember.model.js';
import User, { toUserDTO } from './user.model.js';

const BCRYPT_ROUNDS = 12;

/**
 * Ensures users who already belong to an active workspace are recorded as onboarded.
 */
export async function syncUserOnboardedStatus(user) {
  if (!user || user.isOnboarded) return user;
  const hasMembership = await WorkspaceMember.exists({
    userId: user._id,
    status: 'active',
  });
  if (hasMembership) {
    user.isOnboarded = true;
    user.onboardedAt = user.onboardedAt || new Date();
    await user.save();
  }
  return user;
}

export async function getProfile(user) {
  await syncUserOnboardedStatus(user);
  return {
    user: toUserDTO(user),
  };
}

export async function updateProfile(userId, updates) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  if (updates.name !== undefined) {
    user.name = updates.name;
  }
  if (updates.avatarUrl !== undefined) {
    user.avatarUrl = updates.avatarUrl;
  }
  if (updates.preferences !== undefined) {
    user.preferences = {
      timezone: updates.preferences.timezone ?? user.preferences?.timezone ?? 'UTC',
      emailNotifications:
        updates.preferences.emailNotifications ??
        user.preferences?.emailNotifications ??
        true,
    };
  }
  if (updates.tutorialDismissed !== undefined) {
    user.tutorialDismissed = updates.tutorialDismissed;
  }
  if (updates.tutorialCompleted === true) {
    user.tutorialDismissed = true;
    user.tutorialCompletedAt = user.tutorialCompletedAt || new Date();
  }

  await user.save();
  return {
    user: toUserDTO(user),
  };
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new AppError('Current password is incorrect', 401, 'INVALID_CREDENTIALS');
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.tokenVersion += 1;
  await user.save();

  return {
    message: 'Password updated successfully',
  };
}
