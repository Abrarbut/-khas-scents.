import type { AuthUser } from '../../types/express.js';
import { db } from '../../database/client.js';
import { permissionsFor } from './permissions.js';
import { ensureRole, rolesOf, upsertProfile } from './auth.repository.js';
import type { VerifiedToken } from './verify-token.js';

/**
 * Resolves the application user for a verified token, creating the profile
 * and default `customer` role on first sign-in.
 */
export async function resolveUser(token: VerifiedToken): Promise<AuthUser> {
  const database = db();
  const profile = await upsertProfile(database, {
    id: token.sub,
    email: token.email,
    fullName: token.fullName,
  });
  let roles = await rolesOf(database, profile.id);
  if (roles.length === 0) {
    await ensureRole(database, profile.id, 'customer');
    roles = ['customer'];
  }
  return { id: profile.id, email: profile.email, roles, permissions: permissionsFor(roles) };
}
