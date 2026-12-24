import { z } from 'zod';

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(80, 'Name must be at most 80 characters')
      .optional(),
    avatarUrl: z.string().trim().max(500, 'Avatar URL is too long').optional(),
    preferences: z
      .object({
        timezone: z.string().trim().min(1).max(64).optional(),
        emailNotifications: z.boolean().optional(),
      })
      .optional(),
    tutorialDismissed: z.boolean().optional(),
    tutorialCompleted: z.boolean().optional(),
  })
  .strict();

export const changePasswordSchema = z.object({
  currentPassword: z
    .string({ required_error: 'Current password is required' })
    .min(1, 'Current password is required'),
  newPassword: z
    .string({ required_error: 'New password is required' })
    .min(8, 'New password must be at least 8 characters')
    .max(128, 'New password must be at most 128 characters'),
});
