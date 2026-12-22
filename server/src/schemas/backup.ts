import { z } from 'zod';
import {
  dateStringSchema,
  hexColorSchema,
  isoDateTimeSchema,
  trimmedString,
  uuidSchema
} from './common.js';

const boolOrInt = z.union([z.boolean(), z.literal(0), z.literal(1)]).transform((v) =>
  typeof v === 'boolean' ? v : v === 1
);

const backupProjectSchema = z.object({
  id: uuidSchema,
  name: trimmedString(1, 100),
  description: z.string().default(''),
  color: hexColorSchema.default('#4F46E5'),
  archived: boolOrInt.default(false),
  sort_order: z.number().int().default(0),
  created_at: isoDateTimeSchema,
  updated_at: isoDateTimeSchema
});

const backupTaskSchema = z.object({
  id: uuidSchema,
  project_id: uuidSchema.nullable().default(null),
  title: trimmedString(1, 250),
  description: z.string().default(''),
  status: z.enum(['todo', 'in_progress', 'done']).default('todo'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  due_date: dateStringSchema.nullable().default(null),
  scheduled_date: dateStringSchema.nullable().default(null),
  estimated_minutes: z.number().int().positive().nullable().default(null),
  actual_focus_minutes: z.number().int().min(0).default(0),
  sort_order: z.number().int().default(0),
  completed_at: isoDateTimeSchema.nullable().default(null),
  created_at: isoDateTimeSchema,
  updated_at: isoDateTimeSchema
});

const backupSubtaskSchema = z.object({
  id: uuidSchema,
  task_id: uuidSchema,
  title: trimmedString(1, 250),
  completed: boolOrInt.default(false),
  sort_order: z.number().int().default(0),
  created_at: isoDateTimeSchema
});

const backupTagSchema = z.object({
  id: uuidSchema,
  name: trimmedString(1, 50),
  color: hexColorSchema.default('#64748B'),
  created_at: isoDateTimeSchema
});

const backupTaskTagSchema = z.object({
  task_id: uuidSchema,
  tag_id: uuidSchema
});

const backupNoteSchema = z.object({
  id: uuidSchema,
  project_id: uuidSchema.nullable().default(null),
  title: trimmedString(1, 200),
  slug: z.string().min(1).max(250),
  content: z.string().default(''),
  pinned: boolOrInt.default(false),
  archived: boolOrInt.default(false),
  created_at: isoDateTimeSchema,
  updated_at: isoDateTimeSchema
});

const backupNoteTagSchema = z.object({
  note_id: uuidSchema,
  tag_id: uuidSchema
});

const backupNoteLinkSchema = z.object({
  source_note_id: uuidSchema,
  target_note_id: uuidSchema.nullable().default(null),
  raw_title: z.string().min(1)
});

const backupTaskNoteSchema = z.object({
  task_id: uuidSchema,
  note_id: uuidSchema
});

const backupFocusSessionSchema = z.object({
  id: uuidSchema,
  task_id: uuidSchema.nullable().default(null),
  project_id: uuidSchema.nullable().default(null),
  mode: z.enum(['focus', 'short_break', 'long_break']),
  planned_minutes: z.number().int().min(1).max(600),
  actual_seconds: z.number().int().min(0).default(0),
  status: z.enum(['running', 'paused', 'completed', 'cancelled']),
  started_at: isoDateTimeSchema,
  last_resumed_at: isoDateTimeSchema.nullable().default(null),
  paused_at: isoDateTimeSchema.nullable().default(null),
  ended_at: isoDateTimeSchema.nullable().default(null),
  notes: z.string().default(''),
  created_at: isoDateTimeSchema
});

const backupSettingSchema = z.object({
  key: z.string().min(1),
  value: z.unknown(),
  updated_at: isoDateTimeSchema.optional()
});

export const backupPayloadSchema = z.object({
  schema_version: z.number().int().min(1).default(1),
  exported_at: isoDateTimeSchema.optional(),
  projects: z.array(backupProjectSchema).default([]),
  tasks: z.array(backupTaskSchema).default([]),
  subtasks: z.array(backupSubtaskSchema).default([]),
  tags: z.array(backupTagSchema).default([]),
  task_tags: z.array(backupTaskTagSchema).default([]),
  notes: z.array(backupNoteSchema).default([]),
  note_tags: z.array(backupNoteTagSchema).default([]),
  note_links: z.array(backupNoteLinkSchema).default([]),
  task_notes: z.array(backupTaskNoteSchema).default([]),
  focus_sessions: z.array(backupFocusSessionSchema).default([]),
  settings: z.union([z.array(backupSettingSchema), z.record(z.unknown())]).default([])
});

export const importJsonSchema = z.object({
  mode: z.enum(['replace', 'merge']),
  data: backupPayloadSchema
});

export type BackupPayload = z.infer<typeof backupPayloadSchema>;
