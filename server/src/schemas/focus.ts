import { z } from 'zod';
import { isoDateTimeSchema, uuidSchema } from './common.js';

export const focusModeSchema = z.enum(['focus', 'short_break', 'long_break']);

export const listFocusSessionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  taskId: uuidSchema.optional(),
  projectId: uuidSchema.optional()
});

export const startFocusSchema = z.object({
  mode: focusModeSchema,
  planned_minutes: z.number().int().min(1).max(180),
  task_id: uuidSchema.nullable().optional(),
  project_id: uuidSchema.nullable().optional(),
  notes: z.string().max(2000).default('')
});

export const completeFocusSchema = z
  .object({
    notes: z.string().max(2000).optional()
  })
  .default({});

export const manualFocusSchema = z.object({
  task_id: uuidSchema.nullable().optional(),
  project_id: uuidSchema.nullable().optional(),
  minutes: z.number().int().min(1).max(600),
  ended_at: isoDateTimeSchema.optional(),
  notes: z.string().max(2000).default('')
});
