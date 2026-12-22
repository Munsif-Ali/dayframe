import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.js';

export interface TestContext {
  app: FastifyInstance;
  db: DatabaseSync;
  cleanup: () => Promise<void>;
}

export async function createTestApp(): Promise<TestContext> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dayframe-test-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const { app, db } = await buildApp({ dbPath, logger: false, serveStatic: false });

  return {
    app,
    db,
    cleanup: async () => {
      await app.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  };
}
