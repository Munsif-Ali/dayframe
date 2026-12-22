import { z } from 'zod';
import { trimmedString, uuidSchema } from './common.js';

export const listNotesQuerySchema = z.object({
  projectId: uuidSchema.optional(),
  tag: z.string().trim().min(1).max(50).optional(),
  archived: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((v) => v === true || v === 'true'),
  pinned: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === true || v === 'true'))
});

export const createNoteSchema = z.object({
  title: trimmedString(1, 200),
  content: z.string().max(500000).default(''),
  project_id: uuidSchema.nullable().optional(),
  tags: z.array(trimmedString(1, 50)).max(50).default([]),
  pinned: z.boolean().default(false),
  task_id: uuidSchema.optional()
});

export const updateNoteSchema = z.object({
  title: trimmedString(1, 200).optional(),
  content: z.string().max(500000).optional(),
  project_id: uuidSchema.nullable().optional(),
  tags: z.array(trimmedString(1, 50)).max(50).optional(),
  pinned: z.boolean().optional(),
  archived: z.boolean().optional()
});
