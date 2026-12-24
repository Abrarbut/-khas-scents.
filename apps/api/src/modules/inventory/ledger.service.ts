import { adminUrl, enqueueAdminEmail } from '../notifications/notifications.service.js';
import type { LowStockPayload } from '../notifications/templates.js';
import { asc, eq, inArray } from 'drizzle-orm';
import type { InventoryTxnType } from '@khas/shared';
import type { Executor } from '../../database/client.js';
import { inventoryItems, inventoryTransactions } from '../../database/schema/index.js';
import { dec, qty, type DecimalInput } from '../../lib/decimal.js';
import {
  InsufficientStockError,
  NotFoundError,
  ValidationError,
  type StockShortfall,
} from '../../lib/errors.js';

export interface Movement {
  itemId: string;
  type: InventoryTxnType;
  /** Signed change to physical stock. */
  physicalChange?: DecimalInput;
  /** Signed change to reserved stock. */
  reservedChange?: DecimalInput;
  unitCost?: DecimalInput | null;
  orderId?: string | null;
  batchId?: string | null;
  purchaseId?: string | null;
  actorId?: string | null;
  reason?: string | null;
  /** Unique per logical operation; a repeated key is a no-op (D-012). */
  idempotencyKey?: string | null;
}

export type InventoryItemRow = typeof inventoryItems.$inferSelect;

/** Locks item rows in ascending id order (deadlock avoidance, D-008). */
export async function lockItems(
  ex: Executor,
  itemIds: string[],
): Promise<Map<string, InventoryItemRow>> {
  const ids = [...new Set(itemIds)].sort();
  if (!ids.length) return new Map();
  const rows = await ex
    .select()
    .from(inventoryItems)
    .where(inArray(inventoryItems.id, ids))
    .orderBy(asc(inventoryItems.id))
    .for('update');
  if (rows.length !== ids.length) throw new NotFoundError('Inventory item');
  return new Map(rows.map((r) => [r.id, r]));
}

/**
 * Applies a set of inventory movements atomically. THE ONLY code path that
 * changes stock: every change writes an immutable ledger row with before /
 * after values and updates the item balance in the same transaction.
 *
 * - Rejects (and writes nothing) if any item would go negative or have
 *   more reserved than physical stock, reporting every shortfall.
 * - Movements whose idempotency key was already applied are skipped.
 *
 * Must be called inside a transaction.
 */
export async function applyMovements(ex: Executor, movements: Movement[]) {
  const keys = movements.map((m) => m.idempotencyKey).filter((k): k is string => !!k);
  const applied = keys.length
    ? new Set(
        (
          await ex
            .select({ key: inventoryTransactions.idempotencyKey })
            .from(inventoryTransactions)
            .where(inArray(inventoryTransactions.idempotencyKey, keys))
        ).map((r) => r.key),
      )
    : new Set<string | null>();
  const pending = movements.filter((m) => !m.idempotencyKey || !applied.has(m.idempotencyKey));
  if (!pending.length) return { applied: 0, skipped: movements.length };

  const items = await lockItems(
    ex,
    pending.map((m) => m.itemId),
  );

  // Simulate all movements first so a failure leaves nothing behind.
  const state = new Map(
    [...items].map(([id, i]) => [
      id,
      { physical: dec(i.physicalQty), reserved: dec(i.reservedQty) },
    ]),
  );
  const rows: (typeof inventoryTransactions.$inferInsert)[] = [];
  const shortfalls = new Map<string, StockShortfall>();

  for (const m of pending) {
    const item = items.get(m.itemId)!;
    const s = state.get(m.itemId)!;
    const dp = dec(m.physicalChange ?? 0);
    const dr = dec(m.reservedChange ?? 0);
    if (dp.isZero() && dr.isZero())
      throw new ValidationError('Inventory movement must change stock');

    const physicalAfter = s.physical.plus(dp);
    const reservedAfter = s.reserved.plus(dr);
    if (physicalAfter.lt(0) || reservedAfter.lt(0) || reservedAfter.gt(physicalAfter)) {
      // What was needed vs what was free for this movement.
      const available = s.physical.minus(s.reserved);
      const required = dr.gt(0) ? dr : dp.lt(0) ? dp.abs() : dec(0);
      const prev = shortfalls.get(item.id);
      shortfalls.set(item.id, {
        itemId: item.id,
        itemName: item.name,
        unit: item.unit,
        required: qty(dec(prev?.required ?? 0).plus(required)),
        available: qty(prev ? prev.available : available),
      });
      continue;
    }

    rows.push({
      itemId: item.id,
      type: m.type,
      qtyBefore: qty(s.physical),
      qtyChange: qty(dp),
      qtyAfter: qty(physicalAfter),
      reservedBefore: qty(s.reserved),
      reservedChange: qty(dr),
      reservedAfter: qty(reservedAfter),
      unit: item.unit,
      unitCost: m.unitCost != null ? dec(m.unitCost).toFixed(4) : item.avgUnitCost,
      orderId: m.orderId ?? null,
      batchId: m.batchId ?? null,
      purchaseId: m.purchaseId ?? null,
      actorId: m.actorId ?? null,
      reason: m.reason ?? null,
      idempotencyKey: m.idempotencyKey ?? null,
    });
    state.set(item.id, { physical: physicalAfter, reserved: reservedAfter });
  }

  if (shortfalls.size) throw new InsufficientStockError([...shortfalls.values()]);

  await ex.insert(inventoryTransactions).values(rows);
  const crossedLow: LowStockPayload['items'] = [];
  for (const [id, s] of state) {
    const before = items.get(id)!;
    if (s.physical.eq(before.physicalQty) && s.reserved.eq(before.reservedQty)) continue;
    await ex
      .update(inventoryItems)
      .set({ physicalQty: qty(s.physical), reservedQty: qty(s.reserved) })
      .where(eq(inventoryItems.id, id));
    // Alert once, when available stock drops to or below the threshold.
    const threshold = dec(before.minStockThreshold);
    const availBefore = dec(before.physicalQty).minus(before.reservedQty);
    const availAfter = s.physical.minus(s.reserved);
    if (
      before.isActive &&
      threshold.gt(0) &&
      availBefore.gt(threshold) &&
      availAfter.lte(threshold)
    ) {
      crossedLow.push({
        name: before.name,
        sku: before.sku,
        unit: before.unit,
        available: qty(availAfter),
        threshold: qty(threshold),
      });
    }
  }
  if (crossedLow.length) {
    await enqueueAdminEmail(ex, 'low_stock', {
      items: crossedLow,
      inventoryUrl: adminUrl('/inventory?lowStock=true'),
    });
  }
  return { applied: rows.length, skipped: movements.length - pending.length };
}

export const availableQty = (i: Pick<InventoryItemRow, 'physicalQty' | 'reservedQty'>) =>
  qty(dec(i.physicalQty).minus(i.reservedQty));
