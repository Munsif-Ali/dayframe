import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';

export function registerHealthRoutes(app: FastifyInstance, db: DatabaseSync): void {
  const handler = async () => {
    db.prepare('SELECT 1').get();
    return {
      status: 'ok',
      db: 'connected',
      version: '1.0.0',
      timestamp: new Date().toISOString()
    };
  };

  app.get('/api/health', handler);
  app.get('/api/v1/health', handler);
}
