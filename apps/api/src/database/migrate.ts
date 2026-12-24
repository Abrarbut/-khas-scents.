import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { closeDb, db } from './client.js';
import { logger } from '../lib/logger.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// Works from src/ (tsx) and dist/ (bundled) – both are one level below the package root.
const migrationsFolder = path.resolve(
  here,
  here.endsWith('database') ? '../../drizzle' : '../drizzle',
);

export async function runMigrations(): Promise<void> {
  await migrate(db(), { migrationsFolder });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  runMigrations()
    .then(() => logger.info('migrations applied'))
    .catch((err) => {
      logger.error({ err }, 'migration failed');
      process.exitCode = 1;
    })
    .finally(() => closeDb());
}
