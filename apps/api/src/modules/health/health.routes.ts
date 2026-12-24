import { sql } from 'drizzle-orm';
import { Router } from 'express';
import { db } from '../../database/client.js';
import { ok } from '../../lib/http.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  let dbStatus: 'ok' | 'error' = 'ok';
  try {
    await db().execute(sql`select 1`);
  } catch {
    dbStatus = 'error';
  }
  const healthy = dbStatus === 'ok';
  ok(res, { status: healthy ? 'ok' : 'degraded', db: dbStatus }, healthy ? 200 : 503);
});
