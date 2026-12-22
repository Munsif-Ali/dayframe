import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { dateStringSchema, parseOrThrow, tzOffsetSchema } from '../schemas/common.js';
import { getAnalytics } from '../services/analytics.service.js';

const analyticsQuerySchema = z.object({
  range: z.enum(['7d', '30d', 'all']).default('7d'),
  today: dateStringSchema.optional(),
  tzOffsetMinutes: tzOffsetSchema
});

export function registerAnalyticsRoutes(app: FastifyInstance, db: DatabaseSync): void {
  app.get('/api/v1/analytics', async (req) => {
    const query = parseOrThrow(analyticsQuerySchema, req.query);
    return getAnalytics(db, query);
  });
}
