import { createApp } from './app.js';
import { env } from './config/env.js';
import { closeDb } from './database/client.js';
import { logger } from './lib/logger.js';
import { startDispatcher } from './modules/notifications/notifications.service.js';

const config = env();
const server = createApp().listen(config.PORT, () => {
  logger.info({ port: config.PORT, env: config.NODE_ENV }, 'api listening');
});

const stopDispatcher = startDispatcher();

let shuttingDown = false;
function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'shutting down');
  stopDispatcher();
  server.close(async () => {
    await closeDb();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
