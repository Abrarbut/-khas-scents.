import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createApp } from '../src/app.js';
import { db } from '../src/database/client.js';
import { adminActivityLogs } from '../src/database/schema/index.js';
import { setWebhookSecret } from '../src/modules/payments/payments.webhooks.js';
import { signWebhook } from '../src/modules/payments/webhook-signature.js';
import { resetDatabase } from './helpers/db.js';

const app = createApp();
const secret = 'whsec_test_0123456789abcdef';
const body = JSON.stringify({ type: 'payment.succeeded', reference: 'GW-1' });
const sign = (raw: string, t = Math.floor(Date.now() / 1000)) =>
  `t=${t},v1=${signWebhook(secret, t, raw)}`;
const post = (raw: string, signature?: string) => {
  const r = request(app).post('/api/v1/webhooks/payments').set('Content-Type', 'application/json');
  return (signature ? r.set('Khas-Signature', signature) : r).send(raw);
};

beforeEach(async () => {
  await resetDatabase();
  setWebhookSecret(secret);
});
afterEach(() => setWebhookSecret(undefined));

describe('payment webhooks', () => {
  it('is disabled until a secret is configured', async () => {
    setWebhookSecret(null);
    expect((await post(body, sign(body))).status).toBe(404);
  });

  it('rejects unsigned and tampered calls', async () => {
    expect((await post(body)).status).toBe(401);
    const res = await post(body.replace('GW-1', 'GW-2'), sign(body));
    expect(res.status).toBe(401);
    expect(res.body.error.details.reason).toBe('MISMATCH');
  });

  it('accepts and records a correctly signed event without changing orders', async () => {
    const res = await post(body, sign(body));
    expect(res.status).toBe(202);
    const logs = await db()
      .select()
      .from(adminActivityLogs)
      .where(eq(adminActivityLogs.action, 'payment.webhook_received'));
    expect(logs).toHaveLength(1);
    expect(logs[0]!.after).toMatchObject({ reference: 'GW-1' });
  });
});
