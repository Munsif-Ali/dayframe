import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { openDatabase } from './db/connection.js';
import { runMigrations } from './db/migrate.js';
import { registerAnalyticsRoutes } from './routes/analytics.js';
import { registerFocusRoutes } from './routes/focus.js';
import { registerHealthRoutes } from './routes/health.js';
import { registerIoRoutes } from './routes/io.js';
import { registerNoteRoutes } from './routes/notes.js';
import { registerProjectRoutes } from './routes/projects.js';
import { registerSearchRoutes } from './routes/search.js';
import { registerSettingsRoutes } from './routes/settings.js';
import { registerTaskRoutes } from './routes/tasks.js';
import { AppError, formatErrorEnvelope } from './utils/errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface BuildAppOptions {
  dbPath?: string;
  db?: DatabaseSync;
  logger?: boolean;
  serveStatic?: boolean;
  clientDistPath?: string;
}

export async function buildApp(opts: BuildAppOptions = {}): Promise<{
  app: FastifyInstance;
  db: DatabaseSync;
}> {
  const ownsDb = !opts.db;
  const db = opts.db ?? openDatabase(opts.dbPath ?? ':memory:');
  runMigrations(db);

  const app = Fastify({
    logger: opts.logger ?? false,
    bodyLimit: 1048576 // 1 MiB default
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof AppError) {
      return reply
        .status(err.statusCode)
        .send(formatErrorEnvelope(err.code, err.message, err.details));
    }

    const fastifyErr = err as { statusCode?: number; code?: string; message?: string };
    if (fastifyErr.statusCode === 400 || fastifyErr.code === 'FST_ERR_CTP_INVALID_JSON') {
      return reply
        .status(400)
        .send(formatErrorEnvelope('BAD_REQUEST', fastifyErr.message ?? 'Bad request'));
    }

    if (fastifyErr.statusCode === 413) {
      return reply
        .status(413)
        .send(formatErrorEnvelope('BAD_REQUEST', 'Request payload too large'));
    }

    req.log.error(err);
    return reply
      .status(500)
      .send(formatErrorEnvelope('INTERNAL_ERROR', 'Internal server error'));
  });

  // Register API routes
  registerHealthRoutes(app, db);
  registerProjectRoutes(app, db);
  registerTaskRoutes(app, db);
  registerFocusRoutes(app, db);
  registerNoteRoutes(app, db);
  registerSearchRoutes(app, db);
  registerAnalyticsRoutes(app, db);
  registerSettingsRoutes(app, db);
  registerIoRoutes(app, db);

  // Serve built client/dist static files in production or when explicitly enabled
  const defaultClientDist =
    [
      path.resolve(__dirname, '../../client/dist'),
      path.resolve(__dirname, '../../../client/dist')
    ].find((p) => fs.existsSync(p)) ?? path.resolve(__dirname, '../../client/dist');
  const clientDistPath = opts.clientDistPath ?? defaultClientDist;
  const shouldServeStatic =
    opts.serveStatic ?? process.env.NODE_ENV === 'production';

  if (shouldServeStatic && fs.existsSync(clientDistPath)) {
    await app.register(fastifyStatic, {
      root: clientDistPath,
      wildcard: false
    });

    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api')) {
        return reply
          .status(404)
          .send(formatErrorEnvelope('NOT_FOUND', `Route ${req.method} ${req.url} not found`));
      }
      const indexPath = path.join(clientDistPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        return reply.sendFile('index.html');
      }
      return reply
        .status(404)
        .send(formatErrorEnvelope('NOT_FOUND', 'Not found'));
    });
  } else {
    app.setNotFoundHandler((req, reply) => {
      return reply
        .status(404)
        .send(formatErrorEnvelope('NOT_FOUND', `Route ${req.method} ${req.url} not found`));
    });
  }

  app.addHook('onClose', async () => {
    if (ownsDb) {
      db.close();
    }
  });

  return { app, db };
}
