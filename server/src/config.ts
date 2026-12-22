import path from 'node:path';

export interface AppConfig {
  port: number;
  host: string;
  dbPath: string;
  nodeEnv: string;
  isProduction: boolean;
}

export function loadConfig(): AppConfig {
  const port = Number(process.env.PORT ?? 3001);
  const host = process.env.HOST ?? '127.0.0.1';
  const dbPath =
    process.env.DAYFRAME_DB_PATH || path.resolve(process.cwd(), 'data/dayframe.db');
  const nodeEnv = process.env.NODE_ENV ?? 'development';

  return {
    port: Number.isFinite(port) && port > 0 ? port : 3001,
    host,
    dbPath,
    nodeEnv,
    isProduction: nodeEnv === 'production'
  };
}
