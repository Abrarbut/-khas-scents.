import { and, asc, count, desc, eq, ne } from 'drizzle-orm';
import type { AddressInput, UpdateProfileInput } from '@khas/shared';
import { db } from '../../database/client.js';
import { addresses, profiles } from '../../database/schema/index.js';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import type { AuthUser } from '../../types/express.js';

export const MAX_ADDRESSES = 10;

export async function getMe(user: AuthUser) {
  const [profile] = await db().select().from(profiles).where(eq(profiles.id, user.id));
  if (!profile) throw new NotFoundError('Profile');
  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.fullName,
    phone: profile.phone,
    roles: user.roles,
    permissions: [...user.permissions],
    createdAt: profile.createdAt,
  };
}

export async function updateMe(user: AuthUser, input: UpdateProfileInput) {
  await db().update(profiles).set(input).where(eq(profiles.id, user.id));
  return getMe(user);
}

export async function listAddresses(userId: string) {
  return db()
    .select()
    .from(addresses)
    .where(eq(addresses.userId, userId))
    .orderBy(desc(addresses.isDefault), asc(addresses.createdAt));
}

async function ownedAddress(userId: string, id: string) {
  const [row] = await db()
    .select()
    .from(addresses)
    .where(and(eq(addresses.id, id), eq(addresses.userId, userId)));
  if (!row) throw new NotFoundError('Address');
  return row;
}

export async function createAddress(userId: string, input: AddressInput) {
  return db().transaction(async (tx) => {
    const [{ n }] = (await tx
      .select({ n: count() })
      .from(addresses)
      .where(eq(addresses.userId, userId))) as [{ n: number }];
    if (n >= MAX_ADDRESSES)
      throw new ConflictError(`You can save up to ${MAX_ADDRESSES} addresses`);
    // First address becomes the default automatically.
    const isDefault = input.isDefault || n === 0;
    if (isDefault) {
      await tx.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, userId));
    }
    const [row] = await tx
      .insert(addresses)
      .values({ ...input, userId, isDefault })
      .returning();
    return row!;
  });
}

export async function updateAddress(userId: string, id: string, input: Partial<AddressInput>) {
  await ownedAddress(userId, id);
  return db().transaction(async (tx) => {
    if (input.isDefault) {
      await tx
        .update(addresses)
        .set({ isDefault: false })
        .where(and(eq(addresses.userId, userId), ne(addresses.id, id)));
    }
    const [row] = await tx
      .update(addresses)
      .set(input)
      .where(and(eq(addresses.id, id), eq(addresses.userId, userId)))
      .returning();
    return row!;
  });
}

export async function deleteAddress(userId: string, id: string) {
  const existing = await ownedAddress(userId, id);
  await db().transaction(async (tx) => {
    await tx.delete(addresses).where(eq(addresses.id, id));
    if (existing.isDefault) {
      // Promote the oldest remaining address to default.
      const [next] = await tx
        .select({ id: addresses.id })
        .from(addresses)
        .where(eq(addresses.userId, userId))
        .orderBy(asc(addresses.createdAt))
        .limit(1);
      if (next)
        await tx.update(addresses).set({ isDefault: true }).where(eq(addresses.id, next.id));
    }
  });
}
