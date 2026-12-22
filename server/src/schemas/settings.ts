import { z } from 'zod';

export const updateSettingsSchema = z
  .object({
    theme: z.enum(['system', 'light', 'dark']).optional(),
    default_focus_minutes: z.number().int().min(1).max(180).optional(),
    default_short_break_minutes: z.number().int().min(1).max(60).optional(),
    default_long_break_minutes: z.number().int().min(1).max(120).optional(),
    sound_enabled: z.boolean().optional(),
    week_starts_on: z.enum(['monday', 'sunday']).optional()
  })
  .strict();
