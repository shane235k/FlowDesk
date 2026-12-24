import { z } from 'zod';

export const createInvitationSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Invalid email address'),
  role: z
    .enum(['Admin', 'Member'], {
      errorMap: () => ({ message: 'Invitation role must be Admin or Member' }),
    })
    .default('Member'),
});

export const acceptInvitationSchema = z.object({
  token: z
    .string({ required_error: 'Invitation token is required' })
    .min(1, 'Invitation token is required'),
});
