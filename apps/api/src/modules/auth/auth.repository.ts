import { and, eq, sql } from 'drizzle-orm';
import type { AppRole } from '@khas/shared';
import type { Executor } from '../../database/client.js';
import { profiles, userRoles } from '../../database/schema/index.js';

export async function upsertProfile(
  ex: Executor,
  input: { id: string; email: string; fullName?: string },
) {
  const [row] = await ex
    .insert(profiles)
    .values({ id: input.id, email: input.email, fullName: input.fullName ?? null })
    .onConflictDoUpdate({
      target: profiles.id,
      // Keep email in sync with Supabase; never overwrite a name the user set.
      set: {
        email: input.email,
        fullName: sql`coalesce(${profiles.fullName}, excluded.full_name)`,
      },
      setWhere: sql`${profiles.email} is distinct from excluded.email or ${profiles.fullName} is null`,
    })
    .returning();
  if (row) return row;
  const [existing] = await ex.select().from(profiles).where(eq(profiles.id, input.id));
  return existing!;
}

export async function ensureRole(ex: Executor, userId: string, role: AppRole, grantedBy?: string) {
  await ex
    .insert(userRoles)
    .values({ userId, role, grantedBy: grantedBy ?? null })
    .onConflictDoNothing();
}

export async function removeRole(ex: Executor, userId: string, role: AppRole) {
  const rows = await ex
    .delete(userRoles)
    .where(and(eq(userRoles.userId, userId), eq(userRoles.role, role)))
    .returning();
  return rows.length > 0;
}

export async function rolesOf(ex: Executor, userId: string): Promise<AppRole[]> {
  const rows = await ex
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(eq(userRoles.userId, userId));
  return rows.map((r) => r.role);
}

export async function findProfileByEmail(ex: Executor, email: string) {
  const [row] = await ex
    .select()
    .from(profiles)
    .where(eq(profiles.email, email.toLowerCase()));
  return row;
}

export async function findProfileById(ex: Executor, id: string) {
  const [row] = await ex.select().from(profiles).where(eq(profiles.id, id));
  return row;
}
