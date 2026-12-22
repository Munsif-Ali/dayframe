import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseOrThrow } from '../schemas/common.js';
import {
  completeFocusSchema,
  listFocusSessionsQuerySchema,
  manualFocusSchema,
  startFocusSchema
} from '../schemas/focus.js';
import {
  cancelFocusSession,
  completeFocusSession,
  getActiveFocusSession,
  listFocusSessions,
  logManualFocusSession,
  pauseFocusSession,
  resumeFocusSession,
  startFocusSession
} from '../services/focus.service.js';

export function registerFocusRoutes(app: FastifyInstance, db: DatabaseSync): void {
  app.get('/api/v1/focus/active', async () => {
    const session = getActiveFocusSession(db);
    return { session };
  });

  app.get('/api/v1/focus/sessions', async (req) => {
    const query = parseOrThrow(listFocusSessionsQuerySchema, req.query);
    const sessions = listFocusSessions(db, query);
    return { sessions };
  });

  app.post('/api/v1/focus/start', async (req, reply) => {
    const body = parseOrThrow(startFocusSchema, req.body);
    const session = startFocusSession(db, body);
    return reply.status(201).send({ session });
  });

  app.post('/api/v1/focus/:id/pause', async (req) => {
    const { id } = parseOrThrow(idParamSchema, req.params);
    const session = pauseFocusSession(db, id);
    return { session };
  });

  app.post('/api/v1/focus/:id/resume', async (req) => {
    const { id } = parseOrThrow(idParamSchema, req.params);
    const session = resumeFocusSession(db, id);
    return { session };
  });

  app.post('/api/v1/focus/:id/complete', async (req) => {
    const { id } = parseOrThrow(idParamSchema, req.params);
    const body = parseOrThrow(completeFocusSchema, req.body ?? {});
    return completeFocusSession(db, id, body.notes);
  });

  app.post('/api/v1/focus/:id/cancel', async (req) => {
    const { id } = parseOrThrow(idParamSchema, req.params);
    const session = cancelFocusSession(db, id);
    return { session };
  });

  app.post('/api/v1/focus/manual', async (req, reply) => {
    const body = parseOrThrow(manualFocusSchema, req.body);
    const result = logManualFocusSession(db, body);
    return reply.status(201).send(result);
  });
}
