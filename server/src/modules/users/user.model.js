import mongoose from 'mongoose';

const preferencesSchema = new mongoose.Schema(
  {
    timezone: {
      type: String,
      default: 'UTC',
      trim: true,
    },
    emailNotifications: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name must be at most 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    avatarUrl: {
      type: String,
      default: '',
      trim: true,
    },
    preferences: {
      type: preferencesSchema,
      default: () => ({}),
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    isOnboarded: {
      type: Boolean,
      default: false,
    },
    onboardedAt: {
      type: Date,
      default: null,
    },
    tutorialDismissed: {
      type: Boolean,
      default: false,
    },
    tutorialCompletedAt: {
      type: Date,
      default: null,
    },
    resetTokenHash: {
      type: String,
      select: false,
    },
    resetTokenExpiresAt: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

/**
 * Returns a sanitized user DTO safe for API responses.
 */
export function toUserDTO(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl || '',
    preferences: {
      timezone: user.preferences?.timezone || 'UTC',
      emailNotifications: user.preferences?.emailNotifications ?? true,
    },
    isOnboarded: Boolean(user.isOnboarded),
    onboardedAt: user.onboardedAt || null,
    tutorialDismissed: Boolean(user.tutorialDismissed),
    tutorialCompletedAt: user.tutorialCompletedAt || null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

const User = mongoose.model('User', userSchema);
export default User;
