import { z } from 'zod';

export const searchQuerySchema = z.object({
  q: z
    .string({ required_error: 'Search query is required' })
    .trim()
    .min(1, 'Search query cannot be empty')
    .max(100, 'Search query is too long'),
  limit: z.coerce.number().int().min(1).max(25).optional().default(8),
  page: z.coerce.number().int().min(1).optional().default(1),
});
