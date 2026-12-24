import { and, asc, count, desc, eq, gte, ilike, lt, or, sql, type SQL } from 'drizzle-orm';
import type { Request } from 'express';
import type {
  AdjustmentInput,
  InventoryItemInput,
  InventoryItemUpdate,
  InventoryListQuery,
  PurchaseInput,
  SupplierInput,
  TransactionQuery,
} from '@khas/shared';
import { db } from '../../database/client.js';
import {
  inventoryItems,
  inventoryTransactions,
  profiles,
  purchaseItems,
  purchases,
  suppliers,
} from '../../database/schema/index.js';
import { dec, money, qty, sum } from '../../lib/decimal.js';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { offsetFor } from '../../lib/http.js';
import { assertUpdated } from '../../lib/optimistic.js';
import { audit } from '../audit/audit.service.js';
import { applyMovements, availableQty, lockItems } from './ledger.service.js';
import { convert } from './units.js';

type ItemRow = typeof inventoryItems.$inferSelect;

/** Shapes an item for the admin; cost fields only for finance-permitted users. */
export function itemView(i: ItemRow, opts: { showCost: boolean }) {
  const available = availableQty(i);
  return {
    id: i.id,
    sku: i.sku,
    name: i.name,
    description: i.description,
    materialType: i.materialType,
    unit: i.unit,
    physicalQty: i.physicalQty,
    reservedQty: i.reservedQty,
    availableQty: available,
    minStockThreshold: i.minStockThreshold,
    isLowStock: dec(available).lte(i.minStockThreshold),
    defaultSupplierId: i.defaultSupplierId,
    expiryDate: i.expiryDate,
    storageInfo: i.storageInfo,
    isActive: i.isActive,
    version: i.version,
    updatedAt: i.updatedAt,
    ...(opts.showCost ? { avgUnitCost: i.avgUnitCost } : {}),
  };
}

const lowStockSql = sql`(${inventoryItems.physicalQty} - ${inventoryItems.reservedQty}) <= ${inventoryItems.minStockThreshold}`;

export async function listItems(q: InventoryListQuery) {
  const conds: (SQL | undefined)[] = [];
  if (!q.includeInactive) conds.push(eq(inventoryItems.isActive, true));
  if (q.search)
    conds.push(
      or(ilike(inventoryItems.name, `%${q.search}%`), ilike(inventoryItems.sku, `%${q.search}%`)),
    );
  if (q.materialType) conds.push(eq(inventoryItems.materialType, q.materialType));
  if (q.lowStock) conds.push(lowStockSql);
  const where = and(...conds);
  const [rows, [totalRow]] = await Promise.all([
    db()
      .select()
      .from(inventoryItems)
      .where(where)
      .orderBy(asc(inventoryItems.name))
      .limit(q.pageSize)
      .offset(offsetFor(q.page, q.pageSize)),
    db().select({ total: count() }).from(inventoryItems).where(where),
  ]);
  return { rows, total: totalRow?.total ?? 0 };
}

export async function getItem(id: string) {
  const [row] = await db().select().from(inventoryItems).where(eq(inventoryItems.id, id));
  if (!row) throw new NotFoundError('Inventory item');
  return row;
}

export async function lowStockCount() {
  const [row] = await db()
    .select({ n: count() })
    .from(inventoryItems)
    .where(and(eq(inventoryItems.isActive, true), lowStockSql));
  return row?.n ?? 0;
}

export async function createItem(req: Request, input: InventoryItemInput) {
  return db().transaction(async (tx) => {
    const [dup] = await tx
      .select({ id: inventoryItems.id })
      .from(inventoryItems)
      .where(eq(inventoryItems.sku, input.sku));
    if (dup) throw new ConflictError(`SKU ${input.sku} already exists`);
    // New items always start at zero stock; stock arrives via purchases or adjustments.
    const [row] = await tx.insert(inventoryItems).values(input).returning();
    await audit(tx, req, {
      action: 'inventory_item.create',
      entityType: 'inventory_item',
      entityId: row!.id,
      after: row,
    });
    return row!;
  });
}

export async function updateItem(req: Request, id: string, input: InventoryItemUpdate) {
  return db().transaction(async (tx) => {
    const [before] = await tx.select().from(inventoryItems).where(eq(inventoryItems.id, id));
    if (!before) throw new NotFoundError('Inventory item');
    const { version, ...fields } = input;
    const rows = await tx
      .update(inventoryItems)
      .set({ ...fields, version: sql`${inventoryItems.version} + 1` })
      .where(and(eq(inventoryItems.id, id), eq(inventoryItems.version, version)))
      .returning();
    const after = assertUpdated(rows, 'Inventory item');
    await audit(tx, req, {
      action: 'inventory_item.update',
      entityType: 'inventory_item',
      entityId: id,
      before,
      after,
    });
    return after;
  });
}

// ---------------------------------------------------------------- suppliers

export const listSuppliers = () => db().select().from(suppliers).orderBy(asc(suppliers.name));

export async function createSupplier(req: Request, input: SupplierInput) {
  return db().transaction(async (tx) => {
    const [row] = await tx
      .insert(suppliers)
      .values({ ...input, email: input.email || null })
      .returning();
    await audit(tx, req, {
      action: 'supplier.create',
      entityType: 'supplier',
      entityId: row!.id,
      after: row,
    });
    return row!;
  });
}

export async function updateSupplier(req: Request, id: string, input: Partial<SupplierInput>) {
  return db().transaction(async (tx) => {
    const [row] = await tx
      .update(suppliers)
      .set({ ...input, ...(input.email !== undefined ? { email: input.email || null } : {}) })
      .where(eq(suppliers.id, id))
      .returning();
    if (!row) throw new NotFoundError('Supplier');
    await audit(tx, req, {
      action: 'supplier.update',
      entityType: 'supplier',
      entityId: id,
      after: row,
    });
    return row;
  });
}

// ---------------------------------------------------------------- purchases

/**
 * Records a purchase (spec §8): converts each line into the item's unit,
 * adds stock through the ledger and updates the moving weighted-average
 * cost (D-017) — all in one transaction.
 */
export async function recordPurchase(req: Request, input: PurchaseInput) {
  return db().transaction(async (tx) => {
    if (input.supplierId) {
      const [s] = await tx
        .select({ id: suppliers.id })
        .from(suppliers)
        .where(eq(suppliers.id, input.supplierId));
      if (!s) throw new NotFoundError('Supplier');
    }
    const items = await lockItems(
      tx,
      input.items.map((l) => l.itemId),
    );

    const lines = input.items.map((l) => {
      const item = items.get(l.itemId)!;
      if (!item.isActive) throw new ValidationError(`${item.name} is inactive`);
      const quantity = convert(l.quantity, l.unit, item.unit);
      // Cost per item unit (e.g. cost per litre → cost per ml).
      const unitCost = dec(l.unitCost).times(l.quantity).div(quantity);
      return { item, quantity, unitCost, lineTotal: dec(l.unitCost).times(l.quantity), input: l };
    });

    const [purchase] = await tx
      .insert(purchases)
      .values({
        supplierId: input.supplierId ?? null,
        reference: input.reference ?? null,
        purchaseDate: input.purchaseDate,
        notes: input.notes ?? null,
        totalCost: money(sum(lines.map((l) => l.lineTotal))),
        createdBy: req.user!.id,
      })
      .returning();

    await tx.insert(purchaseItems).values(
      lines.map((l) => ({
        purchaseId: purchase!.id,
        itemId: l.item.id,
        quantity: qty(l.quantity),
        unit: l.item.unit,
        unitCost: l.unitCost.toFixed(4),
        lineTotal: money(l.lineTotal),
      })),
    );

    // Weighted average across all lines for the same item.
    const running = new Map<
      string,
      { qty: ReturnType<typeof dec>; value: ReturnType<typeof dec> }
    >();
    for (const l of lines) {
      const cur = running.get(l.item.id) ?? {
        qty: dec(l.item.physicalQty),
        value: dec(l.item.physicalQty).times(l.item.avgUnitCost),
      };
      running.set(l.item.id, {
        qty: cur.qty.plus(l.quantity),
        value: cur.value.plus(l.unitCost.times(l.quantity)),
      });
    }
    for (const [itemId, r] of running) {
      const avg = r.qty.isZero() ? dec(0) : r.value.div(r.qty);
      await tx
        .update(inventoryItems)
        .set({ avgUnitCost: avg.toFixed(4) })
        .where(eq(inventoryItems.id, itemId));
    }

    await applyMovements(
      tx,
      lines.map((l) => ({
        itemId: l.item.id,
        type: 'purchase' as const,
        physicalChange: l.quantity,
        unitCost: l.unitCost,
        purchaseId: purchase!.id,
        actorId: req.user!.id,
        reason: input.reference ? `Purchase ${input.reference}` : 'Purchase',
      })),
    );
    await audit(tx, req, {
      action: 'purchase.create',
      entityType: 'purchase',
      entityId: purchase!.id,
      after: { purchase, lines: input.items },
    });
    return purchase!;
  });
}

export async function listPurchases(page: number, pageSize: number) {
  const [rows, [totalRow]] = await Promise.all([
    db()
      .select({ purchase: purchases, supplierName: suppliers.name })
      .from(purchases)
      .leftJoin(suppliers, eq(suppliers.id, purchases.supplierId))
      .orderBy(desc(purchases.purchaseDate), desc(purchases.createdAt))
      .limit(pageSize)
      .offset(offsetFor(page, pageSize)),
    db().select({ total: count() }).from(purchases),
  ]);
  return {
    data: rows.map((r) => ({ ...r.purchase, supplierName: r.supplierName })),
    total: totalRow?.total ?? 0,
  };
}

export async function getPurchase(id: string) {
  const [p] = await db().select().from(purchases).where(eq(purchases.id, id));
  if (!p) throw new NotFoundError('Purchase');
  const lines = await db()
    .select({ line: purchaseItems, itemName: inventoryItems.name, sku: inventoryItems.sku })
    .from(purchaseItems)
    .innerJoin(inventoryItems, eq(inventoryItems.id, purchaseItems.itemId))
    .where(eq(purchaseItems.purchaseId, id));
  return { ...p, items: lines.map((l) => ({ ...l.line, itemName: l.itemName, sku: l.sku })) };
}

// ---------------------------------------------------------------- adjustments

/** Manual stock change with a mandatory reason (spec §6.7). Never silent. */
export async function adjustStock(req: Request, input: AdjustmentInput) {
  return db().transaction(async (tx) => {
    await applyMovements(tx, [
      {
        itemId: input.itemId,
        type: input.type,
        physicalChange: input.quantityChange,
        actorId: req.user!.id,
        reason: input.reason,
      },
    ]);
    const [item] = await tx
      .select()
      .from(inventoryItems)
      .where(eq(inventoryItems.id, input.itemId));
    await audit(tx, req, {
      action: `inventory.${input.type}`,
      entityType: 'inventory_item',
      entityId: input.itemId,
      after: { change: input.quantityChange, reason: input.reason, physicalQty: item!.physicalQty },
    });
    return item!;
  });
}

// ---------------------------------------------------------------- ledger

export async function listTransactions(q: TransactionQuery, opts: { showCost: boolean }) {
  const conds: (SQL | undefined)[] = [];
  if (q.itemId) conds.push(eq(inventoryTransactions.itemId, q.itemId));
  if (q.type) conds.push(eq(inventoryTransactions.type, q.type));
  if (q.orderId) conds.push(eq(inventoryTransactions.orderId, q.orderId));
  if (q.batchId) conds.push(eq(inventoryTransactions.batchId, q.batchId));
  if (q.from) conds.push(gte(inventoryTransactions.createdAt, new Date(`${q.from}T00:00:00Z`)));
  if (q.to)
    conds.push(
      lt(
        inventoryTransactions.createdAt,
        new Date(new Date(`${q.to}T00:00:00Z`).getTime() + 86_400_000),
      ),
    );
  const where = and(...conds);
  const [rows, [totalRow]] = await Promise.all([
    db()
      .select({
        txn: inventoryTransactions,
        itemName: inventoryItems.name,
        sku: inventoryItems.sku,
        actorEmail: profiles.email,
      })
      .from(inventoryTransactions)
      .innerJoin(inventoryItems, eq(inventoryItems.id, inventoryTransactions.itemId))
      .leftJoin(profiles, eq(profiles.id, inventoryTransactions.actorId))
      .where(where)
      .orderBy(desc(inventoryTransactions.createdAt), desc(inventoryTransactions.id))
      .limit(q.pageSize)
      .offset(offsetFor(q.page, q.pageSize)),
    db().select({ total: count() }).from(inventoryTransactions).where(where),
  ]);
  return {
    data: rows.map(({ txn, itemName, sku, actorEmail }) => {
      const { unitCost, ...rest } = txn;
      return { ...rest, ...(opts.showCost ? { unitCost } : {}), itemName, sku, actorEmail };
    }),
    total: totalRow?.total ?? 0,
  };
}
