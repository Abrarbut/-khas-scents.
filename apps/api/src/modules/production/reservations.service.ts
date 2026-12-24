import { and, eq, inArray } from 'drizzle-orm';
import type { Executor } from '../../database/client.js';
import { orderItems, orderReservations, perfumes } from '../../database/schema/index.js';
import { qtyCeil } from '../../lib/decimal.js';
import { ConflictError } from '../../lib/errors.js';
import { bottleRequirements, type PackagingSpec } from '../formulas/formula-math.js';
import { activeFormula, getPackaging, toSpec } from '../formulas/formulas.service.js';
import { applyMovements, type Movement } from '../inventory/ledger.service.js';

/**
 * Reserves every material an order needs, pinning the active formula
 * version per line (D-009). All-or-nothing: on any shortfall nothing is
 * reserved and InsufficientStockError lists every short material (D-018).
 * Caller holds the order lock inside a transaction.
 */
export async function reserveForOrder(ex: Executor, orderId: string, actorId: string | null) {
  const lines = await ex.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  const formulas = new Map<string, Awaited<ReturnType<typeof activeFormula>>>();
  for (const perfumeId of new Set(lines.map((l) => l.perfumeId))) {
    formulas.set(perfumeId, await activeFormula(ex, perfumeId));
  }
  const missing = lines.filter((l) => !formulas.get(l.perfumeId));
  if (missing.length) {
    const names = await ex
      .select({ name: perfumes.name })
      .from(perfumes)
      .where(inArray(perfumes.id, [...new Set(missing.map((l) => l.perfumeId))]));
    throw new ConflictError(`No active formula for: ${names.map((n) => n.name).join(', ')}`, {
      reason: 'NO_ACTIVE_FORMULA',
    });
  }

  const movements: Movement[] = [];
  const rows: (typeof orderReservations.$inferInsert)[] = [];
  for (const line of lines) {
    const formula = formulas.get(line.perfumeId)!;
    const packaging = (await getPackaging(ex, line.variantId)) as PackagingSpec[];
    const req = bottleRequirements(toSpec(formula), line.volumeMl, line.quantity, packaging);
    for (const [itemId, need] of req.entries()) {
      const quantity = qtyCeil(need);
      movements.push({
        itemId,
        type: 'reservation',
        reservedChange: quantity,
        orderId,
        actorId,
        reason: `Reserved for order line ${line.perfumeName} ${Number(line.volumeMl)}ml × ${line.quantity}`,
        idempotencyKey: `order:${orderId}:reserve:${line.id}:${itemId}`,
      });
      rows.push({ orderId, orderItemId: line.id, itemId, formulaId: formula.id, quantity });
    }
  }
  const result = await applyMovements(ex, movements);
  if (result.applied) await ex.insert(orderReservations).values(rows);
  return rows;
}

/** Returns all still-active reservations of an order to available stock (cancellation before production). */
export async function releaseForOrder(
  ex: Executor,
  orderId: string,
  actorId: string | null,
  reason: string,
) {
  const active = await ex
    .select()
    .from(orderReservations)
    .where(and(eq(orderReservations.orderId, orderId), eq(orderReservations.status, 'active')));
  if (!active.length) return 0;
  await applyMovements(
    ex,
    active.map((r) => ({
      itemId: r.itemId,
      type: 'reservation_release' as const,
      reservedChange: `-${r.quantity}`,
      orderId,
      actorId,
      reason,
      idempotencyKey: `reservation:${r.id}:release`,
    })),
  );
  await ex
    .update(orderReservations)
    .set({ status: 'released' })
    .where(
      inArray(
        orderReservations.id,
        active.map((r) => r.id),
      ),
    );
  return active.length;
}
