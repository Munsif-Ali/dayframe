import { z } from 'zod';
import { hexColorSchema, trimmedString } from './common.js';

export const listProjectsQuerySchema = z.object({
  includeArchived: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((v) => v === true || v === 'true')
});

export const createProjectSchema = z.object({
  name: trimmedString(1, 100),
  description: z.string().max(2000).default(''),
  color: hexColorSchema.default('#4F46E5')
});

export const updateProjectSchema = z.object({
  name: trimmedString(1, 100).optional(),
  description: z.string().max(2000).optional(),
  color: hexColorSchema.optional(),
  archived: z.boolean().optional(),
  sort_order: z.number().int().optional()
});
