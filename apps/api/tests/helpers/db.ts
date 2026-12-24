import { sql } from 'drizzle-orm';
import { db } from '../../src/database/client.js';

/**
 * Truncates all application tables. The append-only triggers only fire on
 * UPDATE/DELETE row events, so TRUNCATE is permitted for tests.
 */
export async function resetDatabase(): Promise<void> {
  const url = process.env.DATABASE_URL ?? '';
  if (!url.includes('_test')) {
    throw new Error(`Refusing to reset a non-test database: ${url}`);
  }
  const { rows } = await db().execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public' and tablename not like '__drizzle%'`,
  );
  if (!rows.length) return;
  const list = rows.map((r) => `"public"."${r.tablename}"`).join(', ');
  await db().execute(sql.raw(`truncate ${list} restart identity cascade`));
}
