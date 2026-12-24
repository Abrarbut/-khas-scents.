import { and, count, desc, eq, ilike, inArray, or } from 'drizzle-orm';
import type { Request } from 'express';
import type { AppRole } from '@khas/shared';
import { db } from '../../database/client.js';
import { profiles, userRoles } from '../../database/schema/index.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../lib/errors.js';
import { offsetFor } from '../../lib/http.js';
import { audit } from '../audit/audit.service.js';
import { ensureRole, findProfileById, removeRole, rolesOf } from '../auth/auth.repository.js';

export async function listUsers(q: {
  page: number;
  pageSize: number;
  search?: string;
  role?: AppRole;
}) {
  const conditions = [];
  if (q.search) {
    const term = `%${q.search}%`;
    conditions.push(
      or(ilike(profiles.email, term), ilike(profiles.fullName, term), ilike(profiles.phone, term)),
    );
  }
  if (q.role) {
    conditions.push(
      inArray(
        profiles.id,
        db().select({ id: userRoles.userId }).from(userRoles).where(eq(userRoles.role, q.role)),
      ),
    );
  }
  const where = conditions.length ? and(...conditions) : undefined;
  const [rows, [{ total }]] = (await Promise.all([
    db()
      .select()
      .from(profiles)
      .where(where)
      .orderBy(desc(profiles.createdAt))
      .limit(q.pageSize)
      .offset(offsetFor(q.page, q.pageSize)),
    db().select({ total: count() }).from(profiles).where(where),
  ])) as [(typeof profiles.$inferSelect)[], [{ total: number }]];

  const ids = rows.map((r) => r.id);
  const roleRows = ids.length
    ? await db().select().from(userRoles).where(inArray(userRoles.userId, ids))
    : [];
  const data = rows.map((p) => ({
    id: p.id,
    email: p.email,
    fullName: p.fullName,
    phone: p.phone,
    createdAt: p.createdAt,
    roles: roleRows.filter((r) => r.userId === p.id).map((r) => r.role),
  }));
  return { data, total };
}

function assertNotSelf(req: Request, userId: string) {
  // A user can never change their own roles (spec §14.1).
  if (req.user!.id === userId) throw new ForbiddenError('You cannot change your own roles');
}

export async function grantRole(req: Request, userId: string, role: AppRole) {
  assertNotSelf(req, userId);
  if (!(await findProfileById(db(), userId))) throw new NotFoundError('User');
  await db().transaction(async (tx) => {
    await ensureRole(tx, userId, role, req.user!.id);
    await audit(tx, req, {
      action: 'role.grant',
      entityType: 'user',
      entityId: userId,
      after: { role },
    });
  });
  return { userId, roles: await rolesOf(db(), userId) };
}

export async function revokeRole(req: Request, userId: string, role: AppRole) {
  assertNotSelf(req, userId);
  if (role === 'customer') throw new ConflictError('The customer role cannot be removed');
  await db().transaction(async (tx) => {
    if (role === 'owner') {
      // Lock owner rows so two concurrent revocations cannot remove the last owner.
      const owners = await tx
        .select({ userId: userRoles.userId })
        .from(userRoles)
        .where(eq(userRoles.role, 'owner'))
        .for('update');
      if (owners.length <= 1) throw new ConflictError('At least one owner must remain');
    }
    const removed = await removeRole(tx, userId, role);
    if (!removed) throw new NotFoundError('Role assignment');
    await audit(tx, req, {
      action: 'role.revoke',
      entityType: 'user',
      entityId: userId,
      before: { role },
    });
  });
  return { userId, roles: await rolesOf(db(), userId) };
}
