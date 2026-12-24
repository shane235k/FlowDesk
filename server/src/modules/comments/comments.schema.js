import { z } from 'zod';

export const commentBodySchema = z
  .object({
    body: z
      .string({ required_error: 'Comment body is required' })
      .trim()
      .min(1, 'Comment cannot be empty')
      .max(3000, 'Comment must be at most 3000 characters'),
  })
  .strict();
