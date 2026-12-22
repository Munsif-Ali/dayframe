import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { seedDemoDataIfEmpty } from './db/seed.js';

async function main() {
  const config = loadConfig();
  const { app, db } = await buildApp({
    dbPath: config.dbPath,
    logger: true,
    serveStatic: config.isProduction
  });

  seedDemoDataIfEmpty(db);

  try {
    await app.listen({ port: config.port, host: config.host });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

main();
