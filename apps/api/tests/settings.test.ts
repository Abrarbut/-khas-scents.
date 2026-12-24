import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetDatabase } from './helpers/db.js';
import { createUser } from './helpers/users.js';

const app = createApp();
beforeEach(resetDatabase);

describe('business settings', () => {
  it('serves public defaults without exposing private settings', async () => {
    const res = await request(app).get('/api/v1/settings');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ currency: 'PKR', 'store.name': 'Khas Scents' });
    expect(res.body.data).not.toHaveProperty('orders.maxPendingCodPerCustomer');
    expect(res.body.data).not.toHaveProperty('payments.bankDetails');
  });

  it('lets admins update whitelisted settings', async () => {
    const admin = await createUser(['admin']);
    const res = await request(app)
      .patch('/api/v1/admin/settings')
      .set(admin.auth)
      .send({
        'contact.whatsapp': '923001234567',
        'social.instagram': 'https://instagram.com/khasscents',
      });
    expect(res.status).toBe(200);
    const pub = await request(app).get('/api/v1/settings');
    expect(pub.body.data['contact.whatsapp']).toBe('923001234567');
  });

  it('rejects unknown keys and invalid values', async () => {
    const admin = await createUser(['admin']);
    const unknown = await request(app)
      .patch('/api/v1/admin/settings')
      .set(admin.auth)
      .send({ 'inventory.allowNegative': true });
    expect(unknown.status).toBe(400);
    const bad = await request(app)
      .patch('/api/v1/admin/settings')
      .set(admin.auth)
      .send({ 'social.facebook': 'javascript:alert(1)' });
    expect(bad.status).toBe(400);
    const empty = await request(app)
      .patch('/api/v1/admin/settings')
      .set(admin.auth)
      .send({ 'payments.enabled': [] });
    expect(empty.status).toBe(400);
  });

  it('restricts settings to authorised staff', async () => {
    const staff = await createUser(['order_staff']);
    expect(
      (
        await request(app)
          .patch('/api/v1/admin/settings')
          .set(staff.auth)
          .send({ 'store.name': 'X' })
      ).status,
    ).toBe(403);
  });
});
