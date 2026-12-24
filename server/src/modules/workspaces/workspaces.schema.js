import { z } from 'zod';

export const createWorkspaceSchema = z.object({
  name: z
    .string({ required_error: 'Workspace name is required' })
    .trim()
    .min(2, 'Workspace name must be at least 2 characters')
    .max(80, 'Workspace name must be at most 80 characters'),
  description: z
    .string()
    .trim()
    .max(500, 'Description must be at most 500 characters')
    .optional()
    .default(''),
});

export const updateWorkspaceSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Workspace name must be at least 2 characters')
      .max(80, 'Workspace name must be at most 80 characters')
      .optional(),
    description: z.string().trim().max(500, 'Description must be at most 500 characters').optional(),
    settings: z
      .object({
        allowMemberInvites: z.boolean().optional(),
      })
      .optional(),
  })
  .strict();

export const transferOwnershipSchema = z.object({
  targetUserId: z.string({ required_error: 'Target user ID is required' }).min(1),
});

export const deleteWorkspaceSchema = z.object({
  confirmName: z.string({ required_error: 'Confirmation name is required' }).min(1),
});
