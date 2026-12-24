import { z } from 'zod';
import { PROJECT_STATUSES } from './project.model.js';

const optionalDate = z
  .union([z.string().datetime({ offset: true }), z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.date(), z.null()])
  .optional()
  .transform((val) => (val === null || val === undefined ? val : new Date(val)));

export const createProjectSchema = z
  .object({
    name: z
      .string({ required_error: 'Project name is required' })
      .trim()
      .min(2, 'Project name must be at least 2 characters')
      .max(100, 'Project name must be at most 100 characters'),
    key: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{2,10}$/, 'Project key must be 2-10 alphanumeric characters')
      .optional(),
    description: z.string().trim().max(1000).optional().default(''),
    managerId: z.string().optional(),
    memberIds: z.array(z.string()).optional().default([]),
    status: z.enum(PROJECT_STATUSES).optional().default('Active'),
    startDate: optionalDate,
    dueDate: optionalDate,
  })
  .strict();

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(1000).optional(),
    status: z.enum(PROJECT_STATUSES.filter((s) => s !== 'Archived')).optional(),
    startDate: optionalDate,
    dueDate: optionalDate,
  })
  .strict();

export const addProjectMemberSchema = z
  .object({
    userId: z.string({ required_error: 'User ID is required' }).min(1),
  })
  .strict();

export const changeProjectManagerSchema = z
  .object({
    managerId: z.string({ required_error: 'Manager ID is required' }).min(1),
  })
  .strict();
