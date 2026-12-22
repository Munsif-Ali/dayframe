import { z } from 'zod';
import { dateStringSchema, trimmedString, tzOffsetSchema, uuidSchema } from './common.js';

export const taskStatusSchema = z.enum(['todo', 'in_progress', 'done']);
export const taskPrioritySchema = z.enum(['low', 'medium', 'high', 'urgent']);

export const listTasksQuerySchema = z.object({
  view: z.enum(['today', 'inbox', 'upcoming', 'all']).default('all'),
  today: dateStringSchema.optional(),
  tzOffsetMinutes: tzOffsetSchema,
  projectId: uuidSchema.optional(),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  tag: z.string().trim().min(1).max(50).optional(),
  sort: z.enum(['sort_order', 'priority', 'due_date', 'created_at']).default('sort_order')
});

export const createTaskSchema = z.object({
  title: trimmedString(1, 250),
  description: z.string().max(20000).default(''),
  status: taskStatusSchema.default('todo'),
  priority: taskPrioritySchema.default('medium'),
  due_date: dateStringSchema.nullable().optional(),
  scheduled_date: dateStringSchema.nullable().optional(),
  estimated_minutes: z.number().int().positive().max(1440).nullable().optional(),
  project_id: uuidSchema.nullable().optional(),
  tags: z.array(trimmedString(1, 50)).max(50).default([])
});

export const updateTaskSchema = z.object({
  title: trimmedString(1, 250).optional(),
  description: z.string().max(20000).optional(),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  due_date: dateStringSchema.nullable().optional(),
  scheduled_date: dateStringSchema.nullable().optional(),
  estimated_minutes: z.number().int().positive().max(1440).nullable().optional(),
  project_id: uuidSchema.nullable().optional(),
  sort_order: z.number().int().optional(),
  tags: z.array(trimmedString(1, 50)).max(50).optional()
});

export const reorderTasksSchema = z.object({
  items: z
    .array(
      z.object({
        id: uuidSchema,
        sort_order: z.number().int(),
        status: taskStatusSchema.optional()
      })
    )
    .min(1)
    .max(500)
});

export const createSubtaskSchema = z.object({
  title: trimmedString(1, 250)
});

export const updateSubtaskSchema = z.object({
  title: trimmedString(1, 250).optional(),
  completed: z.boolean().optional(),
  sort_order: z.number().int().optional()
});

export const subtaskParamsSchema = z.object({
  id: uuidSchema,
  subtaskId: uuidSchema
});

export const taskNoteParamsSchema = z.object({
  id: uuidSchema,
  noteId: uuidSchema
});
