import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { parseOrThrow } from '../schemas/common.js';
import { updateSettingsSchema } from '../schemas/settings.js';
import { getSettings, updateSettings } from '../services/settings.service.js';

export function registerSettingsRoutes(app: FastifyInstance, db: DatabaseSync): void {
  app.get('/api/v1/settings', async () => {
    return { settings: getSettings(db) };
  });

  app.patch('/api/v1/settings', async (req) => {
    const body = parseOrThrow(updateSettingsSchema, req.body);
    return { settings: updateSettings(db, body) };
  });
}
