import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { importJsonSchema } from '../schemas/backup.js';
import { parseOrThrow } from '../schemas/common.js';
import {
  exportJsonBackup,
  exportMarkdownZip,
  importJsonBackup
} from '../services/backup.service.js';

export function registerIoRoutes(app: FastifyInstance, db: DatabaseSync): void {
  app.get('/api/v1/export/json', async (_req, reply) => {
    const payload = exportJsonBackup(db);
    const dateStr = new Date().toISOString().slice(0, 10);
    return reply
      .header('Content-Type', 'application/json; charset=utf-8')
      .header(
        'Content-Disposition',
        `attachment; filename="dayframe-backup-${dateStr}.json"`
      )
      .send(payload);
  });

  app.get('/api/v1/export/markdown', async (_req, reply) => {
    const zipBuffer = await exportMarkdownZip(db);
    const dateStr = new Date().toISOString().slice(0, 10);
    return reply
      .header('Content-Type', 'application/zip')
      .header(
        'Content-Disposition',
        `attachment; filename="dayframe-notes-${dateStr}.zip"`
      )
      .send(zipBuffer);
  });

  app.post(
    '/api/v1/import/json',
    { bodyLimit: 10 * 1024 * 1024 },
    async (req) => {
      const body = parseOrThrow(importJsonSchema, req.body);
      return importJsonBackup(db, body.mode, body.data);
    }
  );
}
