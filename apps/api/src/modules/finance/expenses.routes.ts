import { Router, type Request } from 'express';
import { z } from 'zod';
import {
  expenseInputSchema,
  expenseQuerySchema,
  type ExpenseInput,
  type ExpenseQuery,
} from '@khas/shared';
import { created, noContent, ok, paged } from '../../lib/http.js';
import { authorize } from '../../middleware/authenticate.js';
import { input, validate } from '../../middleware/validate.js';
import * as svc from './expenses.service.js';

const idParams = z.object({ id: z.uuid() });
const id = (req: Request) => input<{ id: string }>(req.valid.params).id;
const read = authorize('finance:read');
const write = authorize('finance:write');

/** Operating expenses (rent, salaries…) for profit estimates. Mounted at /admin/expenses. */
export const expensesRouter = Router();

expensesRouter.get('/', read, validate({ query: expenseQuerySchema }), async (req, res) => {
  const q = input<ExpenseQuery>(req.valid.query);
  const { data, total, summary } = await svc.listExpenses(q);
  paged(res, data, { page: q.page, pageSize: q.pageSize, total, summary });
});

expensesRouter.post('/', write, validate({ body: expenseInputSchema }), async (req, res) => {
  created(res, await svc.createExpense(req, input<ExpenseInput>(req.valid.body)));
});

expensesRouter.put(
  '/:id',
  write,
  validate({ params: idParams, body: expenseInputSchema }),
  async (req, res) => {
    ok(res, await svc.updateExpense(req, id(req), input<ExpenseInput>(req.valid.body)));
  },
);

expensesRouter.delete('/:id', write, validate({ params: idParams }), async (req, res) => {
  await svc.deleteExpense(req, id(req));
  noContent(res);
});
