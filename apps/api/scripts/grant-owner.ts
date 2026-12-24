/**
 * Bootstraps the first owner account. The user must have signed in once so
 * their profile exists.
 *
 *   pnpm --filter @khas/api grant-owner owner@example.com
 */
import { closeDb, db } from '../src/database/client.js';
import { adminActivityLogs } from '../src/database/schema/index.js';
import { ensureRole, findProfileByEmail } from '../src/modules/auth/auth.repository.js';

async function main() {
  const email = process.argv[2];
  if (!email) throw new Error('Usage: grant-owner <email>');
  const profile = await findProfileByEmail(db(), email);
  if (!profile) throw new Error(`No profile for ${email}. Sign in to the web app once first.`);
  await db().transaction(async (tx) => {
    await ensureRole(tx, profile.id, 'owner');
    await tx.insert(adminActivityLogs).values({
      action: 'role.grant',
      entityType: 'user',
      entityId: profile.id,
      after: { role: 'owner', via: 'cli' },
    });
  });
  console.warn(`Granted owner role to ${email}`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
