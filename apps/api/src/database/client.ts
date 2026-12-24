import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { env } from '../config/env.js';
import * as schema from './schema/index.js';

// Return numeric/decimal columns as strings (never JS floats) – D-007.
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (v) => v);
// Drizzle parses json/jsonb itself; letting pg parse first double-decodes
// string scalars (e.g. "923001234567" would become a number).
pg.types.setTypeParser(pg.types.builtins.JSON, (v) => v);
pg.types.setTypeParser(pg.types.builtins.JSONB, (v) => v);

export type Database = NodePgDatabase<typeof schema>;
/** A transaction handle; services accept `Executor` so they compose inside one transaction. */
export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
export type Executor = Database | Tx;

let pool: pg.Pool | undefined;
let instance: Database | undefined;

export function getPool(): pg.Pool {
  if (!pool) {
    const config = env();
    pool = new pg.Pool({
      connectionString: config.DATABASE_URL,
      max: config.DATABASE_POOL_MAX,
      ssl: config.DATABASE_SSL ? { rejectUnauthorized: false } : undefined,
    });
  }
  return pool;
}

export function db(): Database {
  instance ??= drizzle(getPool(), { schema, casing: 'snake_case' });
  return instance;
}

export async function closeDb(): Promise<void> {
  await pool?.end();
  pool = undefined;
  instance = undefined;
}

export { schema };
