import { and, desc, eq, gte, lt, ne, sql } from 'drizzle-orm';
import { db } from '../../database/client.js';
import {
  inventoryItems,
  orderItems,
  orders,
  productionBatches,
  productionConsumptions,
} from '../../database/schema/index.js';
import { dec, money } from '../../lib/decimal.js';
import { availableQty } from '../inventory/ledger.service.js';
import { expenseTotal } from '../finance/expenses.service.js';

export interface Period {
  from: Date;
  /** Exclusive. */
  to: Date;
}

/** Defaults to the last 30 days (inclusive of today). */
export function periodFrom(from?: string, to?: string): Period {
  const end = to
    ? new Date(`${to}T00:00:00Z`)
    : new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z');
  const toExcl = new Date(end.getTime() + 86_400_000);
  const start = from ? new Date(`${from}T00:00:00Z`) : new Date(toExcl.getTime() - 30 * 86_400_000);
  return { from: start, to: toExcl };
}

const inPeriod = (p: Period) => and(gte(orders.createdAt, p.from), lt(orders.createdAt, p.to));

/**
 * Dashboard summary (spec §11). Sales figures exclude cancelled orders.
 * Financial figures (revenue, material cost, margin) only when allowed.
 */
export async function dashboardSummary(p: Period, opts: { showFinance: boolean }) {
  const live = and(inPeriod(p), ne(orders.status, 'cancelled'));

  const [statusRows, [sales], topPerfumes, dailyRows, lowStock, [production], [cogs]] =
    await Promise.all([
      db()
        .select({ status: orders.status, n: sql<number>`count(*)::int` })
        .from(orders)
        .groupBy(orders.status),
      db()
        .select({
          orders: sql<number>`count(*)::int`,
          revenue: sql<string>`coalesce(sum(${orders.grandTotal}), 0)::text`,
          paidRevenue: sql<string>`coalesce(sum(${orders.grandTotal}) filter (where ${orders.paymentStatus} = 'paid'), 0)::text`,
          discounts: sql<string>`coalesce(sum(${orders.discountTotal}), 0)::text`,
          cancelled: sql<number>`(select count(*)::int from orders o where o.status = 'cancelled' and o.created_at >= ${p.from} and o.created_at < ${p.to})`,
        })
        .from(orders)
        .where(live),
      db()
        .select({
          perfumeId: orderItems.perfumeId,
          name: orderItems.perfumeName,
          units: sql<number>`sum(${orderItems.quantity})::int`,
          revenue: sql<string>`sum(${orderItems.lineTotal})::text`,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .where(live)
        .groupBy(orderItems.perfumeId, orderItems.perfumeName)
        .orderBy(desc(sql`sum(${orderItems.quantity})`))
        .limit(5),
      db()
        .select({
          day: sql<string>`to_char(date_trunc('day', ${orders.createdAt} at time zone 'Asia/Karachi'), 'YYYY-MM-DD')`,
          orders: sql<number>`count(*)::int`,
          revenue: sql<string>`sum(${orders.grandTotal})::text`,
        })
        .from(orders)
        .where(live)
        .groupBy(sql`1`)
        .orderBy(sql`1`),
      db()
        .select()
        .from(inventoryItems)
        .where(
          and(
            eq(inventoryItems.isActive, true),
            sql`(${inventoryItems.physicalQty} - ${inventoryItems.reservedQty}) <= ${inventoryItems.minStockThreshold}`,
          ),
        )
        .orderBy(
          sql`(${inventoryItems.physicalQty} - ${inventoryItems.reservedQty}) / nullif(${inventoryItems.minStockThreshold}, 0) nulls first`,
        )
        .limit(10),
      db()
        .select({
          inProduction: sql<number>`count(*) filter (where ${productionBatches.status} = 'in_production')::int`,
          awaitingQc: sql<number>`count(*) filter (where ${productionBatches.status} = 'quality_check')::int`,
          completedInPeriod: sql<number>`count(*) filter (where ${productionBatches.status} = 'completed' and ${productionBatches.completedAt} >= ${p.from} and ${productionBatches.completedAt} < ${p.to})::int`,
        })
        .from(productionBatches),
      // Material cost of batches completed in the period, at the cost recorded at issue.
      db()
        .select({
          cost: sql<string>`coalesce(sum(coalesce(${productionConsumptions.actualQty}, ${productionConsumptions.issuedQty}) * ${productionConsumptions.unitCost}), 0)::text`,
          revenue: sql<string>`(select coalesce(sum(oi.line_total), 0)::text from order_items oi join production_batches pb on pb.order_item_id = oi.id where pb.status = 'completed' and pb.completed_at >= ${p.from} and pb.completed_at < ${p.to})`,
        })
        .from(productionConsumptions)
        .innerJoin(productionBatches, eq(productionBatches.id, productionConsumptions.batchId))
        .where(
          and(
            eq(productionBatches.status, 'completed'),
            gte(productionBatches.completedAt, p.from),
            lt(productionBatches.completedAt, p.to),
          ),
        ),
    ]);

  const ordersByStatus = Object.fromEntries(statusRows.map((r) => [r.status, r.n]));
  const avgOrder = sales!.orders ? dec(sales!.revenue).div(sales!.orders) : dec(0);
  const fromDay = p.from.toISOString().slice(0, 10);
  const toDay = new Date(p.to.getTime() - 86_400_000).toISOString().slice(0, 10);
  const expenses = opts.showFinance ? await expenseTotal(fromDay, toDay) : '0.00';
  const grossMargin = dec(cogs!.revenue).minus(cogs!.cost);
  const finance = opts.showFinance
    ? {
        revenue: money(sales!.revenue),
        paidRevenue: money(sales!.paidRevenue),
        discounts: money(sales!.discounts),
        averageOrderValue: money(avgOrder),
        completedProduction: {
          revenue: money(cogs!.revenue),
          materialCost: money(cogs!.cost),
          grossMargin: money(grossMargin),
        },
        /** Operating expenses dated within the period. */
        expenses,
        /**
         * Gross margin on completed production minus operating expenses.
         * An estimate: packaging labour, refunds and delivery costs paid to
         * couriers are not tracked separately yet.
         */
        estimatedOperatingProfit: money(grossMargin.minus(expenses)),
      }
    : null;

  return {
    period: {
      from: p.from.toISOString().slice(0, 10),
      to: new Date(p.to.getTime() - 86_400_000).toISOString().slice(0, 10),
    },
    orders: {
      count: sales!.orders,
      cancelled: sales!.cancelled,
      byStatus: ordersByStatus,
      pendingAction: ordersByStatus.pending ?? 0,
    },
    finance,
    topPerfumes: topPerfumes.map((t) => ({
      ...t,
      revenue: opts.showFinance ? money(t.revenue) : undefined,
    })),
    daily: dailyRows.map((d) => ({
      day: d.day,
      orders: d.orders,
      ...(opts.showFinance ? { revenue: money(d.revenue) } : {}),
    })),
    lowStock: lowStock.map((i) => ({
      id: i.id,
      name: i.name,
      sku: i.sku,
      unit: i.unit,
      availableQty: availableQty(i),
      minStockThreshold: i.minStockThreshold,
    })),
    production: production!,
  };
}
