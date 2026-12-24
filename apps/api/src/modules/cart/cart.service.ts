import { and, asc, eq, inArray } from 'drizzle-orm';
import type { CartItemInput } from '@khas/shared';
import { db, type Executor } from '../../database/client.js';
import {
  cartItems,
  carts,
  perfumeImages,
  perfumes,
  perfumeVariants,
} from '../../database/schema/index.js';
import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { effectiveUnitPrice, lineTotal } from '../pricing/pricing.js';

export type CartIssue = 'unavailable' | 'below_minimum' | 'above_maximum';

export interface CartLine {
  id: string;
  variantId: string;
  perfumeId: string;
  perfumeSlug: string;
  perfumeName: string;
  variantLabel: string;
  volumeMl: string;
  price: string;
  discountPrice: string | null;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
  minOrderQty: number;
  maxOrderQty: number | null;
  imageUrl: string | null;
  issue: CartIssue | null;
}

async function ensureCart(ex: Executor, userId: string): Promise<string> {
  const [existing] = await ex.select({ id: carts.id }).from(carts).where(eq(carts.userId, userId));
  if (existing) return existing.id;
  const [created] = await ex
    .insert(carts)
    .values({ userId })
    .onConflictDoNothing()
    .returning({ id: carts.id });
  if (created) return created.id;
  const [raced] = await ex.select({ id: carts.id }).from(carts).where(eq(carts.userId, userId));
  return raced!.id;
}

/** Loads the cart with CURRENT prices and availability for each line. */
export async function getCartLines(ex: Executor, userId: string): Promise<CartLine[]> {
  const rows = await ex
    .select({ item: cartItems, variant: perfumeVariants, perfume: perfumes })
    .from(cartItems)
    .innerJoin(carts, eq(carts.id, cartItems.cartId))
    .innerJoin(perfumeVariants, eq(perfumeVariants.id, cartItems.variantId))
    .innerJoin(perfumes, eq(perfumes.id, perfumeVariants.perfumeId))
    .where(eq(carts.userId, userId))
    .orderBy(asc(cartItems.createdAt));

  const perfumeIds = [...new Set(rows.map((r) => r.perfume.id))];
  const images = perfumeIds.length
    ? await ex
        .select()
        .from(perfumeImages)
        .where(and(inArray(perfumeImages.perfumeId, perfumeIds), eq(perfumeImages.isPrimary, true)))
    : [];

  return rows.map(({ item, variant, perfume }) => {
    const sellable =
      variant.isActive && !variant.archivedAt && perfume.isActive && !perfume.archivedAt;
    const issue: CartIssue | null = !sellable
      ? 'unavailable'
      : item.quantity < variant.minOrderQty
        ? 'below_minimum'
        : variant.maxOrderQty != null && item.quantity > variant.maxOrderQty
          ? 'above_maximum'
          : null;
    return {
      id: item.id,
      variantId: variant.id,
      perfumeId: perfume.id,
      perfumeSlug: perfume.slug,
      perfumeName: perfume.name,
      variantLabel: variant.label,
      volumeMl: variant.volumeMl,
      price: variant.price,
      discountPrice: variant.discountPrice,
      unitPrice: effectiveUnitPrice(variant),
      quantity: item.quantity,
      lineTotal: lineTotal(variant, item.quantity),
      minOrderQty: variant.minOrderQty,
      maxOrderQty: variant.maxOrderQty,
      imageUrl: images.find((i) => i.perfumeId === perfume.id)?.url ?? null,
      issue,
    };
  });
}

async function sellableVariant(ex: Executor, variantId: string) {
  const [row] = await ex
    .select({ variant: perfumeVariants, perfume: perfumes })
    .from(perfumeVariants)
    .innerJoin(perfumes, eq(perfumes.id, perfumeVariants.perfumeId))
    .where(eq(perfumeVariants.id, variantId));
  if (
    !row ||
    !row.variant.isActive ||
    row.variant.archivedAt ||
    !row.perfume.isActive ||
    row.perfume.archivedAt
  ) {
    throw new NotFoundError('Product size');
  }
  return row.variant;
}

function assertQuantity(v: { minOrderQty: number; maxOrderQty: number | null }, quantity: number) {
  if (quantity < v.minOrderQty)
    throw new ValidationError(`Minimum order quantity is ${v.minOrderQty}`);
  if (v.maxOrderQty != null && quantity > v.maxOrderQty) {
    throw new ValidationError(`Maximum order quantity is ${v.maxOrderQty}`);
  }
}

export async function addItem(userId: string, input: CartItemInput) {
  await db().transaction(async (tx) => {
    const variant = await sellableVariant(tx, input.variantId);
    const cartId = await ensureCart(tx, userId);
    const [existing] = await tx
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, input.variantId)))
      .for('update');
    const quantity = (existing?.quantity ?? 0) + input.quantity;
    assertQuantity(variant, quantity);
    if (existing) await tx.update(cartItems).set({ quantity }).where(eq(cartItems.id, existing.id));
    else await tx.insert(cartItems).values({ cartId, variantId: input.variantId, quantity });
  });
  return getCartLines(db(), userId);
}

async function ownedItem(ex: Executor, userId: string, itemId: string) {
  const [row] = await ex
    .select({ item: cartItems })
    .from(cartItems)
    .innerJoin(carts, eq(carts.id, cartItems.cartId))
    .where(and(eq(cartItems.id, itemId), eq(carts.userId, userId)));
  if (!row) throw new NotFoundError('Cart item');
  return row.item;
}

export async function updateItem(userId: string, itemId: string, quantity: number) {
  const item = await ownedItem(db(), userId, itemId);
  const variant = await sellableVariant(db(), item.variantId);
  assertQuantity(variant, quantity);
  await db().update(cartItems).set({ quantity }).where(eq(cartItems.id, itemId));
  return getCartLines(db(), userId);
}

export async function removeItem(userId: string, itemId: string) {
  await ownedItem(db(), userId, itemId);
  await db().delete(cartItems).where(eq(cartItems.id, itemId));
  return getCartLines(db(), userId);
}

/**
 * Merges a guest cart (spec §4.6): quantities are summed, clamped to the
 * variant's limits, and unavailable/unknown variants are skipped silently.
 */
/**
 * Merges items into the server cart, clamping to each size's limits and
 * skipping unavailable sizes. With `replace`, the server cart becomes
 * exactly the given items (used to mirror the browser cart at checkout).
 */
export async function mergeItems(
  userId: string,
  items: CartItemInput[],
  opts: { replace?: boolean } = {},
) {
  await db().transaction(async (tx) => {
    const cartId = await ensureCart(tx, userId);
    if (opts.replace) await tx.delete(cartItems).where(eq(cartItems.cartId, cartId));
    const byVariant = new Map<string, number>();
    for (const i of items)
      byVariant.set(i.variantId, (byVariant.get(i.variantId) ?? 0) + i.quantity);
    if (!byVariant.size) return;

    const variants = await tx
      .select({ variant: perfumeVariants, perfume: perfumes })
      .from(perfumeVariants)
      .innerJoin(perfumes, eq(perfumes.id, perfumeVariants.perfumeId))
      .where(inArray(perfumeVariants.id, [...byVariant.keys()]));
    const existing = await tx
      .select()
      .from(cartItems)
      .where(eq(cartItems.cartId, cartId))
      .for('update');

    for (const { variant, perfume } of variants) {
      if (!variant.isActive || variant.archivedAt || !perfume.isActive || perfume.archivedAt)
        continue;
      const current = existing.find((e) => e.variantId === variant.id);
      const wanted = (current?.quantity ?? 0) + byVariant.get(variant.id)!;
      const quantity = Math.max(variant.minOrderQty, Math.min(variant.maxOrderQty ?? 999, wanted));
      if (current) await tx.update(cartItems).set({ quantity }).where(eq(cartItems.id, current.id));
      else await tx.insert(cartItems).values({ cartId, variantId: variant.id, quantity });
    }
  });
  return getCartLines(db(), userId);
}

export async function clearCart(ex: Executor, userId: string) {
  const [cart] = await ex.select({ id: carts.id }).from(carts).where(eq(carts.userId, userId));
  if (cart) await ex.delete(cartItems).where(eq(cartItems.cartId, cart.id));
}
