import { z } from 'zod';
import { ValidationError } from '../utils/errors.js';

export const uuidSchema = z.string().uuid();
export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be a valid YYYY-MM-DD date');
export const isoDateTimeSchema = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Must be a valid ISO-8601 timestamp');
export const hexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a #RRGGBB hex string');
export const tzOffsetSchema = z.coerce.number().int().min(-840).max(840).default(0);

export const idParamSchema = z.object({
  id: uuidSchema
});

export function trimmedString(min: number, max: number) {
  return z
    .string()
    .transform((s) => s.trim())
    .pipe(z.string().min(min).max(max));
}

export function parseOrThrow<T extends z.ZodTypeAny>(
  schema: T,
  data: unknown,
  message = 'Validation failed'
): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new ValidationError(message, { issues: result.error.issues });
  }
  return result.data;
}
