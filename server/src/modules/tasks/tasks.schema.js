import { z } from 'zod';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES,
} from './task.model.js';

const optionalDate = z
  .union([
    z.string().datetime({ offset: true }),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    z.date(),
    z.null(),
  ])
  .optional()
  .transform((val) => (val === null || val === undefined ? val : new Date(val)));

const labelsSchema = z
  .array(z.string().trim().min(1).max(30))
  .max(20)
  .transform((arr) => [...new Set(arr.map((l) => l.toLowerCase()))]);

const checklistInputSchema = z.array(
  z.object({
    id: z.string().optional(),
    title: z.string().trim().min(1).max(200),
    completed: z.boolean().optional().default(false),
  })
);

export const createTaskSchema = z
  .object({
    title: z
      .string({ required_error: 'Task title is required' })
      .trim()
      .min(2, 'Task title must be at least 2 characters')
      .max(200, 'Task title must be at most 200 characters'),
    description: z.string().trim().max(5000).optional().default(''),
    type: z.enum(TASK_TYPES).optional().default('Task'),
    status: z.enum(TASK_STATUSES).optional().default('To Do'),
    priority: z.enum(TASK_PRIORITIES).optional().default('Medium'),
    assigneeId: z.string().nullable().optional().default(null),
    startDate: optionalDate,
    dueDate: optionalDate,
    labels: labelsSchema.optional().default([]),
    checklist: checklistInputSchema.optional().default([]),
  })
  .strict();

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().max(5000).optional(),
    type: z.enum(TASK_TYPES).optional(),
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    assigneeId: z.string().nullable().optional(),
    startDate: optionalDate,
    dueDate: optionalDate,
    labels: labelsSchema.optional(),
    checklist: checklistInputSchema.optional(),
    version: z.number().int().min(0).optional(),
  })
  .strict();

export const toggleChecklistItemSchema = z
  .object({
    completed: z.boolean(),
  })
  .strict();
