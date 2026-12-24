import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { db } from '../src/database/client.js';
import { notifications } from '../src/database/schema/index.js';
import { setEmailProvider } from '../src/modules/notifications/email-provider.js';
import {
  dispatchPending,
  MAX_ATTEMPTS,
} from '../src/modules/notifications/notifications.service.js';
import type { RenderedEmail } from '../src/modules/notifications/templates.js';
import { resetDatabase } from './helpers/db.js';
import { makePerfume } from './helpers/fixtures.js';
import { createUser } from './helpers/users.js';

const app = createApp();
const outbox: { to: string; email: RenderedEmail }[] = [];
let failing = false;

beforeEach(async () => {
  await resetDatabase();
  outbox.length = 0;
  failing = false;
  setEmailProvider({
    async send(to, email) {
      if (failing) throw new Error('provider down');
      outbox.push({ to, email });
      return {};
    },
  });
});
afterEach(() => setEmailProvider(null));

async function placeOrder() {
  const customer = await createUser([], { email: 'buyer@example.com' });
  const { variants } = await makePerfume({ name: 'Oud Noir' }, [
    { volumeMl: '50', label: 'Medium', price: '1500' },
  ]);
  await request(app)
    .post('/api/v1/cart/items')
    .set(customer.auth)
    .send({ variantId: variants[0]!.id, quantity: 1 });
  const res = await request(app)
    .post('/api/v1/orders')
    .set(customer.auth)
    .set('Idempotency-Key', `t-${randomUUID()}`)
    .send({
      paymentMethod: 'cod',
      address: { recipientName: 'Ayesha', phone: '03001234567', line1: 'House 1', city: 'Lahore' },
    });
  return res.body.data as { id: string; orderNumber: string };
}

describe('notifications outbox', () => {
  it('queues and sends an order confirmation', async () => {
    const order = await placeOrder();
    const queued = await db().select().from(notifications);
    expect(queued).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          recipient: 'buyer@example.com',
          template: 'order_placed',
          status: 'queued',
        }),
        expect.objectContaining({
          recipient: 'alerts@example.test',
          template: 'admin_new_order',
          status: 'queued',
        }),
      ]),
    );
    expect(queued).toHaveLength(2);
    expect(await dispatchPending()).toEqual({ sent: 2, failed: 0 });
    expect(outbox.map((o) => o.email.subject).join(' ')).toContain(order.orderNumber);
    expect((await dispatchPending()).sent).toBe(0);
  });

  it('does not queue anything when checkout fails', async () => {
    const customer = await createUser();
    await request(app)
      .post('/api/v1/orders')
      .set(customer.auth)
      .set('Idempotency-Key', `t-${randomUUID()}`)
      .send({
        paymentMethod: 'cod',
        address: { recipientName: 'A', phone: '03001234567', line1: 'House 1', city: 'Lahore' },
      });
    expect(await db().select().from(notifications)).toHaveLength(0);
  });

  it('retries failures up to a limit', async () => {
    await placeOrder();
    failing = true;
    for (let i = 0; i < MAX_ATTEMPTS + 2; i++) await dispatchPending();
    const [n] = await db().select().from(notifications);
    expect(n).toMatchObject({ status: 'failed', attempts: MAX_ATTEMPTS, error: 'provider down' });
  });

  it('emails customers on key status changes only', async () => {
    const order = await placeOrder();
    const admin = await createUser(['admin']);
    await db().delete(notifications);
    await request(app)
      .post(`/api/v1/admin/orders/${order.id}/transition`)
      .set(admin.auth)
      .send({ to: 'cancelled', note: 'Out of stock', customerVisible: true });
    const rows = await db()
      .select()
      .from(notifications)
      .where(eq(notifications.template, 'order_status'));
    expect(rows).toHaveLength(1);
    await dispatchPending();
    expect(outbox[0]!.email.subject).toBe(`Order ${order.orderNumber}: Cancelled`);
    expect(outbox[0]!.email.text).toContain('Out of stock');
  });
});
