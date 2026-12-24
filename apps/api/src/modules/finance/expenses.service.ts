import { and, desc, eq, gte, lte, sql, type SQL } from 'drizzle-orm';
import type { Request } from 'express';
import type { ExpenseInput, ExpenseQuery } from '@khas/shared';
import { db } from '../../database/client.js';
import { expenses } from '../../database/schema/index.js';
import { money } from '../../lib/decimal.js';
import { NotFoundError } from '../../lib/errors.js';
import { offsetFor } from '../../lib/http.js';
import { audit } from '../audit/audit.service.js';

const view = (e: typeof expenses.$inferSelect) => ({
  id: e.id,
  category: e.category,
  description: e.description,
  amount: money(e.amount),
  incurredOn: e.incurredOn,
  createdAt: e.createdAt,
});

function filters(q: Pick<ExpenseQuery, 'from' | 'to' | 'category'>) {
  const conds: SQL[] = [];
  if (q.from) conds.push(gte(expenses.incurredOn, q.from));
  if (q.to) conds.push(lte(expenses.incurredOn, q.to));
  if (q.category) conds.push(eq(expenses.category, q.category));
  return and(...conds);
}

export async function listExpenses(q: ExpenseQuery) {
  const where = filters(q);
  const [rows, [totals], byCategory] = await Promise.all([
    db()
      .select()
      .from(expenses)
      .where(where)
      .orderBy(desc(expenses.incurredOn), desc(expenses.createdAt))
      .limit(q.pageSize)
      .offset(offsetFor(q.page, q.pageSize)),
    db()
      .select({
        n: sql<number>`count(*)::int`,
        total: sql<string>`coalesce(sum(${expenses.amount}), 0)::text`,
      })
      .from(expenses)
      .where(where),
    db()
      .select({ category: expenses.category, total: sql<string>`sum(${expenses.amount})::text` })
      .from(expenses)
      .where(where)
      .groupBy(expenses.category)
      .orderBy(desc(sql`sum(${expenses.amount})`)),
  ]);
  return {
    data: rows.map(view),
    total: totals?.n ?? 0,
    summary: {
      total: money(totals?.total ?? 0),
      byCategory: byCategory.map((c) => ({ category: c.category, total: money(c.total) })),
    },
  };
}

/** Total operating expenses with `incurredOn` in [from, to] (inclusive dates). */
export async function expenseTotal(from: string, to: string) {
  const [row] = await db()
    .select({ total: sql<string>`coalesce(sum(${expenses.amount}), 0)::text` })
    .from(expenses)
    .where(filters({ from, to }));
  return money(row?.total ?? 0);
}

export async function createExpense(req: Request, input: ExpenseInput) {
  return db().transaction(async (tx) => {
    const [row] = await tx
      .insert(expenses)
      .values({ ...input, description: input.description ?? null, createdBy: req.user!.id })
      .returning();
    await audit(tx, req, {
      action: 'expense.create',
      entityType: 'expense',
      entityId: row!.id,
      after: row,
    });
    return view(row!);
  });
}

export async function updateExpense(req: Request, id: string, input: ExpenseInput) {
  return db().transaction(async (tx) => {
    const [before] = await tx.select().from(expenses).where(eq(expenses.id, id)).for('update');
    if (!before) throw new NotFoundError('Expense');
    const [row] = await tx
      .update(expenses)
      .set({ ...input, description: input.description ?? null, updatedAt: new Date() })
      .where(eq(expenses.id, id))
      .returning();
    await audit(tx, req, {
      action: 'expense.update',
      entityType: 'expense',
      entityId: id,
      before,
      after: row,
    });
    return view(row!);
  });
}

export async function deleteExpense(req: Request, id: string) {
  await db().transaction(async (tx) => {
    const [before] = await tx.delete(expenses).where(eq(expenses.id, id)).returning();
    if (!before) throw new NotFoundError('Expense');
    await audit(tx, req, { action: 'expense.delete', entityType: 'expense', entityId: id, before });
  });
}
