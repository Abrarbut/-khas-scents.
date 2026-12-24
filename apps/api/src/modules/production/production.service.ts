import { and, asc, count, desc, eq, inArray, ne, type SQL } from 'drizzle-orm';
import type { Request } from 'express';
import type { BatchStatus } from '@khas/shared';
import { db, type Executor } from '../../database/client.js';
import {
  inventoryItems,
  orderItems,
  orderReservations,
  orders,
  productionBatches,
  productionConsumptions,
  productionQualityChecks,
  productionWastage,
  profiles,
  type FormulaSnapshot,
} from '../../database/schema/index.js';
import { dec, money, qty, sum } from '../../lib/decimal.js';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { offsetFor } from '../../lib/http.js';
import { newBatchNumber } from '../../lib/ids.js';
import { audit } from '../audit/audit.service.js';
import { getFormula, getPackaging } from '../formulas/formulas.service.js';
import { applyMovements, type Movement } from '../inventory/ledger.service.js';

type BatchRow = typeof productionBatches.$inferSelect;

async function snapshotFor(
  ex: Executor,
  formulaId: string,
  variantId: string,
): Promise<FormulaSnapshot> {
  const f = await getFormula(ex, formulaId);
  const packaging = await getPackaging(ex, variantId);
  return {
    formulaId: f.id,
    versionNumber: f.versionNumber,
    mode: f.mode,
    referenceOutputQty: f.referenceOutputQty,
    referenceOutputUnit: f.referenceOutputUnit,
    lines: f.ingredients.map((i) => ({
      itemId: i.itemId,
      itemName: i.itemName,
      quantity: i.quantity,
      unit: i.unit,
    })),
    packaging: packaging.map((p) => ({
      itemId: p.itemId,
      itemName: p.itemName,
      quantityPerUnit: p.quantityPerUnit,
      unit: p.unit,
    })),
  };
}

/**
 * Starts production for a confirmed order (D-011): one batch per order line
 * with a frozen formula snapshot, and the reserved materials are issued
 * (physical and reserved stock both drop). Safe to repeat: batches are
 * unique per order line and each issue movement has an idempotency key.
 * Caller holds the order lock inside a transaction.
 */
export async function startProductionForOrder(
  ex: Executor,
  orderId: string,
  actorId: string | null,
) {
  const lines = await ex.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  const reservations = await ex
    .select()
    .from(orderReservations)
    .where(and(eq(orderReservations.orderId, orderId), eq(orderReservations.status, 'active')));
  if (!reservations.length) {
    throw new ConflictError('This order has no reserved materials to issue', {
      reason: 'NOT_RESERVED',
    });
  }
  const costs = new Map(
    (
      await ex
        .select({
          id: inventoryItems.id,
          unit: inventoryItems.unit,
          cost: inventoryItems.avgUnitCost,
        })
        .from(inventoryItems)
        .where(inArray(inventoryItems.id, [...new Set(reservations.map((r) => r.itemId))]))
    ).map((r) => [r.id, r]),
  );

  const now = new Date();
  const movements: Movement[] = [];
  for (const line of lines) {
    const lineRes = reservations.filter((r) => r.orderItemId === line.id);
    if (!lineRes.length) continue;
    const [existing] = await ex
      .select()
      .from(productionBatches)
      .where(
        and(eq(productionBatches.orderItemId, line.id), ne(productionBatches.status, 'cancelled')),
      );
    if (existing) continue;
    const formulaId = lineRes[0]!.formulaId!;
    const [batch] = await ex
      .insert(productionBatches)
      .values({
        batchNumber: newBatchNumber(now),
        orderId,
        orderItemId: line.id,
        perfumeId: line.perfumeId,
        variantId: line.variantId,
        bottleCount: line.quantity,
        bottleVolumeMl: line.volumeMl,
        finishedQtyMl: qty(dec(line.volumeMl).times(line.quantity)),
        formulaId,
        formulaSnapshot: await snapshotFor(ex, formulaId, line.variantId),
        status: 'in_production',
        startedAt: now,
        startedBy: actorId,
      })
      .returning();
    await ex.insert(productionConsumptions).values(
      lineRes.map((r) => ({
        batchId: batch!.id,
        itemId: r.itemId,
        plannedQty: r.quantity,
        issuedQty: r.quantity,
        unit: costs.get(r.itemId)!.unit,
        unitCost: costs.get(r.itemId)!.cost,
      })),
    );
    for (const r of lineRes) {
      movements.push({
        itemId: r.itemId,
        type: 'production_issue',
        physicalChange: `-${r.quantity}`,
        reservedChange: `-${r.quantity}`,
        orderId,
        batchId: batch!.id,
        actorId,
        reason: `Issued to batch ${batch!.batchNumber}`,
        idempotencyKey: `reservation:${r.id}:issue`,
      });
    }
  }
  await applyMovements(ex, movements);
  await ex
    .update(orderReservations)
    .set({ status: 'consumed' })
    .where(
      inArray(
        orderReservations.id,
        reservations.map((r) => r.id),
      ),
    );
}

/** Cancels unfinished batches of a cancelled order. Issued materials stay issued; return leftovers via adjustments. */
export async function cancelBatchesForOrder(ex: Executor, orderId: string) {
  await ex
    .update(productionBatches)
    .set({ status: 'cancelled' })
    .where(
      and(
        eq(productionBatches.orderId, orderId),
        inArray(productionBatches.status, ['planned', 'in_production', 'quality_check']),
      ),
    );
}

// ---------------------------------------------------------------- batches

async function lockBatch(ex: Executor, id: string) {
  const [b] = await ex
    .select()
    .from(productionBatches)
    .where(eq(productionBatches.id, id))
    .for('update');
  if (!b) throw new NotFoundError('Production batch');
  return b;
}

export async function listBatches(q: {
  status?: BatchStatus;
  orderId?: string;
  page: number;
  pageSize: number;
}) {
  const conds: SQL[] = [];
  if (q.status) conds.push(eq(productionBatches.status, q.status));
  if (q.orderId) conds.push(eq(productionBatches.orderId, q.orderId));
  const where = and(...conds);
  const [rows, [totalRow]] = await Promise.all([
    db()
      .select({
        batch: productionBatches,
        orderNumber: orders.orderNumber,
        perfumeName: orderItems.perfumeName,
      })
      .from(productionBatches)
      .innerJoin(orders, eq(orders.id, productionBatches.orderId))
      .innerJoin(orderItems, eq(orderItems.id, productionBatches.orderItemId))
      .where(where)
      .orderBy(desc(productionBatches.createdAt))
      .limit(q.pageSize)
      .offset(offsetFor(q.page, q.pageSize)),
    db().select({ total: count() }).from(productionBatches).where(where),
  ]);
  return {
    data: rows.map(({ batch, orderNumber, perfumeName }) => {
      const { formulaSnapshot: _snapshot, ...rest } = batch;
      return { ...rest, orderNumber, perfumeName };
    }),
    total: totalRow?.total ?? 0,
  };
}

/** Batch detail. Costs are included only for finance-permitted users. */
export async function getBatch(ex: Executor, id: string, opts: { showCost: boolean }) {
  const [b] = await ex.select().from(productionBatches).where(eq(productionBatches.id, id));
  if (!b) throw new NotFoundError('Production batch');
  const [consumptions, wastage, checks] = await Promise.all([
    ex
      .select({ c: productionConsumptions, itemName: inventoryItems.name, sku: inventoryItems.sku })
      .from(productionConsumptions)
      .innerJoin(inventoryItems, eq(inventoryItems.id, productionConsumptions.itemId))
      .where(eq(productionConsumptions.batchId, id))
      .orderBy(asc(inventoryItems.name)),
    ex
      .select()
      .from(productionWastage)
      .where(eq(productionWastage.batchId, id))
      .orderBy(asc(productionWastage.createdAt)),
    ex
      .select({ qc: productionQualityChecks, checkedByEmail: profiles.email })
      .from(productionQualityChecks)
      .leftJoin(profiles, eq(profiles.id, productionQualityChecks.checkedBy))
      .where(eq(productionQualityChecks.batchId, id))
      .orderBy(asc(productionQualityChecks.checkedAt)),
  ]);
  const materials = consumptions.map(({ c, itemName, sku }) => {
    const used = c.actualQty ?? c.issuedQty;
    const { unitCost, ...rest } = c;
    return {
      ...rest,
      itemName,
      sku,
      ...(opts.showCost ? { unitCost, cost: money(dec(used).times(unitCost)) } : {}),
    };
  });
  return {
    ...b,
    materials,
    wastage,
    qualityChecks: checks.map(({ qc, checkedByEmail }) => ({ ...qc, checkedByEmail })),
    ...(opts.showCost
      ? {
          materialCost: money(
            sum(consumptions.map(({ c }) => dec(c.actualQty ?? c.issuedQty).times(c.unitCost))),
          ),
        }
      : {}),
  };
}

export interface FinishInput {
  actuals: { itemId: string; actualQty: string }[];
  wastage: { itemId: string; quantity: string; reason?: string | null }[];
  notes?: string | null;
}

/**
 * Finishes production of a batch: reconciles actual usage against what
 * was issued (D-011). Leftovers return to stock; overuse is issued from
 * stock (and can fail with INSUFFICIENT_STOCK). Wastage is recorded for
 * reporting and is part of the actual quantity. Batch → quality_check.
 */
export async function finishBatch(req: Request, batchId: string, input: FinishInput) {
  return db().transaction(async (tx) => {
    const b = await lockBatch(tx, batchId);
    if (b.status !== 'in_production')
      throw new ConflictError(`Batch is ${b.status}, not in production`);
    const consumptions = await tx
      .select()
      .from(productionConsumptions)
      .where(eq(productionConsumptions.batchId, batchId));
    const byItem = new Map(consumptions.map((c) => [c.itemId, c]));
    for (const a of [...input.actuals, ...input.wastage]) {
      if (!byItem.has(a.itemId))
        throw new ValidationError('Material is not part of this batch', { itemId: a.itemId });
    }
    const actual = new Map(input.actuals.map((a) => [a.itemId, dec(a.actualQty)]));
    const wasted = new Map<string, ReturnType<typeof dec>>();
    for (const w of input.wastage)
      wasted.set(w.itemId, (wasted.get(w.itemId) ?? dec(0)).plus(w.quantity));

    // Each rework round (after a failed QC) reconciles against the previous round.
    const [{ round }] = (await tx
      .select({ round: count() })
      .from(productionQualityChecks)
      .where(eq(productionQualityChecks.batchId, batchId))) as [{ round: number }];

    const movements: Movement[] = [];
    for (const c of consumptions) {
      // Net quantity already taken from stock for this material.
      const baseline = dec(c.actualQty ?? c.issuedQty);
      // Materials not reported were used exactly as already taken.
      const used = actual.get(c.itemId) ?? baseline;
      if (used.lt(wasted.get(c.itemId) ?? 0)) {
        throw new ValidationError('Wastage cannot exceed the actual quantity used', {
          itemId: c.itemId,
        });
      }
      const diff = baseline.minus(used);
      if (!diff.isZero()) {
        movements.push({
          itemId: c.itemId,
          type: diff.gt(0) ? 'return_to_stock' : 'production_issue',
          physicalChange: qty(diff),
          orderId: b.orderId,
          batchId,
          actorId: req.user!.id,
          reason: diff.gt(0)
            ? `Unused material returned from ${b.batchNumber}`
            : `Extra material for ${b.batchNumber}`,
          idempotencyKey: `batch:${batchId}:reconcile:${round}:${c.itemId}`,
        });
      }
      await tx
        .update(productionConsumptions)
        .set({ actualQty: qty(used) })
        .where(eq(productionConsumptions.id, c.id));
    }
    await applyMovements(tx, movements);
    if (input.wastage.length) {
      await tx.insert(productionWastage).values(
        input.wastage.map((w) => ({
          batchId,
          itemId: w.itemId,
          quantity: w.quantity,
          reason: w.reason ?? null,
          recordedBy: req.user!.id,
        })),
      );
    }
    const [after] = await tx
      .update(productionBatches)
      .set({ status: 'quality_check', notes: input.notes ?? b.notes })
      .where(eq(productionBatches.id, batchId))
      .returning();
    await audit(tx, req, {
      action: 'batch.finish',
      entityType: 'production_batch',
      entityId: batchId,
      before: b,
      after: { batch: after, input },
    });
    return after!;
  });
}

/** Records a QC result: pass completes the batch, fail sends it back to production (spec §10). */
export async function recordQualityCheck(
  req: Request,
  batchId: string,
  input: { result: 'pass' | 'fail'; notes?: string | null },
) {
  return db().transaction(async (tx) => {
    const b = await lockBatch(tx, batchId);
    if (b.status !== 'quality_check')
      throw new ConflictError(`Batch is ${b.status}, not awaiting quality check`);
    await tx.insert(productionQualityChecks).values({
      batchId,
      result: input.result,
      notes: input.notes ?? null,
      checkedBy: req.user!.id,
    });
    const next: Partial<BatchRow> =
      input.result === 'pass'
        ? { status: 'completed', completedAt: new Date(), completedBy: req.user!.id }
        : { status: 'in_production' };
    const [after] = await tx
      .update(productionBatches)
      .set(next)
      .where(eq(productionBatches.id, batchId))
      .returning();
    await audit(tx, req, {
      action: `batch.qc_${input.result}`,
      entityType: 'production_batch',
      entityId: batchId,
      before: b,
      after,
    });
    return after!;
  });
}

export interface CloseCancelledInput {
  /** Materials that can be reused; everything else issued is recorded as wastage. */
  returns: { itemId: string; quantity: string }[];
  notes?: string | null;
}

/**
 * Closes a batch whose order was cancelled after production started:
 * reusable materials go back to stock (return_to_stock), the remainder is
 * recorded as wastage. Can be done once per batch.
 */
export async function closeCancelledBatch(
  req: Request,
  batchId: string,
  input: CloseCancelledInput,
) {
  return db().transaction(async (tx) => {
    const b = await lockBatch(tx, batchId);
    if (b.status !== 'cancelled')
      throw new ConflictError('Only cancelled batches can be closed this way');
    if (b.completedAt) throw new ConflictError('This batch has already been closed');
    const consumptions = await tx
      .select()
      .from(productionConsumptions)
      .where(eq(productionConsumptions.batchId, batchId));
    const byItem = new Map(consumptions.map((c) => [c.itemId, c]));
    const returned = new Map<string, ReturnType<typeof dec>>();
    for (const r of input.returns) {
      const c = byItem.get(r.itemId);
      if (!c) throw new ValidationError('Material is not part of this batch', { itemId: r.itemId });
      returned.set(r.itemId, (returned.get(r.itemId) ?? dec(0)).plus(r.quantity));
    }

    const movements: Movement[] = [];
    const wastage: (typeof productionWastage.$inferInsert)[] = [];
    for (const c of consumptions) {
      const taken = dec(c.actualQty ?? c.issuedQty);
      const back = returned.get(c.itemId) ?? dec(0);
      if (back.gt(taken)) {
        throw new ValidationError('Cannot return more than was taken from stock', {
          itemId: c.itemId,
        });
      }
      if (back.gt(0)) {
        movements.push({
          itemId: c.itemId,
          type: 'return_to_stock',
          physicalChange: qty(back),
          orderId: b.orderId,
          batchId,
          actorId: req.user!.id,
          reason: `Returned from cancelled batch ${b.batchNumber}`,
          idempotencyKey: `batch:${batchId}:cancel-return:${c.itemId}`,
        });
      }
      const lost = taken.minus(back);
      if (lost.gt(0)) {
        wastage.push({
          batchId,
          itemId: c.itemId,
          quantity: qty(lost),
          reason: 'Order cancelled during production',
          recordedBy: req.user!.id,
        });
      }
      await tx
        .update(productionConsumptions)
        .set({ actualQty: qty(lost) })
        .where(eq(productionConsumptions.id, c.id));
    }
    await applyMovements(tx, movements);
    if (wastage.length) await tx.insert(productionWastage).values(wastage);
    const [after] = await tx
      .update(productionBatches)
      .set({ completedAt: new Date(), completedBy: req.user!.id, notes: input.notes ?? b.notes })
      .where(eq(productionBatches.id, batchId))
      .returning();
    await audit(tx, req, {
      action: 'batch.close_cancelled',
      entityType: 'production_batch',
      entityId: batchId,
      before: b,
      after: { batch: after, input },
    });
    return after!;
  });
}

/** Statuses of an order's live batches (used to guard order transitions). */
export async function batchStatuses(ex: Executor, orderId: string) {
  const rows = await ex
    .select({ status: productionBatches.status })
    .from(productionBatches)
    .where(and(eq(productionBatches.orderId, orderId), ne(productionBatches.status, 'cancelled')));
  return rows.map((r) => r.status);
}
