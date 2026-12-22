import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { parseOrThrow } from '../schemas/common.js';
import { searchWorkspace } from '../services/search.service.js';

const searchQuerySchema = z.object({
  q: z.string().optional().default(''),
  type: z.enum(['all', 'task', 'note', 'project']).default('all'),
  tag: z.string().trim().max(50).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30)
});

export function registerSearchRoutes(app: FastifyInstance, db: DatabaseSync): void {
  app.get('/api/v1/search', async (req) => {
    const query = parseOrThrow(searchQuerySchema, req.query);
    const results = searchWorkspace(db, query);
    return { results };
  });
}
