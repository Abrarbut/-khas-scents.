import type { AppRole } from '@khas/shared';
import { db } from '../../src/database/client.js';
import { ensureRole, upsertProfile } from '../../src/modules/auth/auth.repository.js';
import { signTestToken } from './auth.js';

/** Creates a profile with the given roles and returns a valid token for it. */
export async function createUser(roles: AppRole[] = ['customer'], opts: { email?: string } = {}) {
  const { token, sub, email } = await signTestToken({ email: opts.email });
  await upsertProfile(db(), { id: sub, email });
  for (const role of new Set<AppRole>(['customer', ...roles])) await ensureRole(db(), sub, role);
  return { token, id: sub, email, auth: { Authorization: `Bearer ${token}` } };
}
