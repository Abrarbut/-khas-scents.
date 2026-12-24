import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { bearer, signTestToken } from './helpers/auth.js';
import { resetDatabase } from './helpers/db.js';
import { createUser } from './helpers/users.js';

const app = createApp();
beforeEach(resetDatabase);

describe('authentication', () => {
  it('rejects requests without a token', async () => {
    const res = await request(app).get('/api/v1/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects tokens signed with the wrong secret', async () => {
    const { token } = await signTestToken({ secret: 'not-the-real-secret-0123456789' });
    expect((await request(app).get('/api/v1/me').set(bearer(token))).status).toBe(401);
  });

  it('rejects expired tokens', async () => {
    const { token } = await signTestToken({ expiresIn: '-1m' });
    expect((await request(app).get('/api/v1/me').set(bearer(token))).status).toBe(401);
  });

  it('rejects tokens for the wrong audience', async () => {
    const { token } = await signTestToken({ audience: 'service_role' });
    expect((await request(app).get('/api/v1/me').set(bearer(token))).status).toBe(401);
  });

  it('rejects anonymous supabase sessions', async () => {
    const { token } = await signTestToken({ isAnonymous: true });
    expect((await request(app).get('/api/v1/me').set(bearer(token))).status).toBe(401);
  });

  it('creates a customer profile on first sign-in', async () => {
    const { token, email, sub } = await signTestToken({ fullName: 'Ayesha Khan' });
    const res = await request(app).get('/api/v1/me').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: sub,
      email,
      fullName: 'Ayesha Khan',
      roles: ['customer'],
    });
    expect(res.body.data.permissions).toEqual([]);
  });

  it('updates profile name and phone with validation', async () => {
    const { auth } = await createUser();
    const bad = await request(app).patch('/api/v1/me').set(auth).send({ phone: 'abc' });
    expect(bad.status).toBe(400);
    const res = await request(app)
      .patch('/api/v1/me')
      .set(auth)
      .send({ fullName: 'Bilal', phone: '0300-1234567' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ fullName: 'Bilal', phone: '0300-1234567' });
  });

  it('ignores attempts to set roles through the profile endpoint', async () => {
    const { auth } = await createUser();
    const res = await request(app)
      .patch('/api/v1/me')
      .set(auth)
      .send({ fullName: 'X', roles: ['owner'] });
    expect(res.status).toBe(200);
    expect(res.body.data.roles).toEqual(['customer']);
  });
});

describe('authorization', () => {
  it('denies customers access to admin APIs', async () => {
    const { auth } = await createUser();
    const res = await request(app).get('/api/v1/admin/users').set(auth);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('requires authentication for admin APIs', async () => {
    expect((await request(app).get('/api/v1/admin/users')).status).toBe(401);
  });

  it('lets admins list users', async () => {
    const admin = await createUser(['admin']);
    await createUser([], { email: 'shopper@example.com' });
    const res = await request(app).get('/api/v1/admin/users?search=shopper').set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(1);
    expect(res.body.data[0]).toMatchObject({ email: 'shopper@example.com', roles: ['customer'] });
  });

  it('lets only owners grant roles', async () => {
    const owner = await createUser(['owner']);
    const admin = await createUser(['admin']);
    const target = await createUser();

    const denied = await request(app)
      .post(`/api/v1/admin/users/${target.id}/roles`)
      .set(admin.auth)
      .send({ role: 'admin' });
    expect(denied.status).toBe(403);

    const granted = await request(app)
      .post(`/api/v1/admin/users/${target.id}/roles`)
      .set(owner.auth)
      .send({ role: 'order_staff' });
    expect(granted.status).toBe(200);
    expect(granted.body.data.roles.sort()).toEqual(['customer', 'order_staff']);

    // New role takes effect on the target's next request.
    expect((await request(app).get('/api/v1/admin/users').set(target.auth)).status).toBe(200);
  });

  it('prevents users from changing their own roles', async () => {
    const owner = await createUser(['owner']);
    const res = await request(app)
      .post(`/api/v1/admin/users/${owner.id}/roles`)
      .set(owner.auth)
      .send({ role: 'admin' });
    expect(res.status).toBe(403);
  });

  it('keeps at least one owner', async () => {
    const owner = await createUser(['owner']);
    const other = await createUser(['owner']);
    const ok = await request(app)
      .delete(`/api/v1/admin/users/${other.id}/roles/owner`)
      .set(owner.auth);
    expect(ok.status).toBe(200);
    // `owner` is now the only owner; another owner cannot exist to remove them, and self-removal is blocked.
    const self = await request(app)
      .delete(`/api/v1/admin/users/${owner.id}/roles/owner`)
      .set(owner.auth);
    expect(self.status).toBe(403);
  });

  it('writes an audit log entry for role changes', async () => {
    const owner = await createUser(['owner']);
    const target = await createUser();
    await request(app)
      .post(`/api/v1/admin/users/${target.id}/roles`)
      .set(owner.auth)
      .send({ role: 'admin' });
    const { db } = await import('../src/database/client.js');
    const { adminActivityLogs } = await import('../src/database/schema/index.js');
    const logs = await db().select().from(adminActivityLogs);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ action: 'role.grant', entityId: target.id, actorId: owner.id });
  });
});
