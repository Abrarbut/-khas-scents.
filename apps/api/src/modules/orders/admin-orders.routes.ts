import { Router, type Request } from 'express';
import { z } from 'zod';
import {
  adminOrderQuerySchema,
  orderAdminUpdateSchema,
  orderTransitionSchema,
  paymentUpdateSchema,
  type AdminOrderQuery,
  type OrderAdminUpdate,
  type OrderTransitionInput,
  type PaymentUpdateInput,
} from '@khas/shared';
import { db } from '../../database/client.js';
import { ok, paged } from '../../lib/http.js';
import { authorize } from '../../middleware/authenticate.js';
import { input, validate } from '../../middleware/validate.js';
import * as svc from './admin-orders.service.js';

const idParams = z.object({ id: z.uuid() });
const id = (req: Request) => input<{ id: string }>(req.valid.params).id;

export const adminOrdersRouter = Router();
const read = authorize('orders:read');
const write = authorize('orders:write');

adminOrdersRouter.get('/', read, validate({ query: adminOrderQuerySchema }), async (req, res) => {
  const q = input<AdminOrderQuery>(req.valid.query);
  const { data, total } = await svc.listOrders(q);
  paged(res, data, { page: q.page, pageSize: q.pageSize, total });
});

adminOrdersRouter.get(
  '/export.csv',
  read,
  validate({ query: adminOrderQuerySchema }),
  async (req, res) => {
    const { csv, truncated } = await svc.exportOrders(
      input<AdminOrderQuery>(req.valid.query),
      req.user!.permissions.has('finance:read'),
    );
    const day = new Date().toISOString().slice(0, 10);
    res
      .type('text/csv; charset=utf-8')
      .set('Content-Disposition', `attachment; filename="orders-${day}.csv"`)
      .set('Cache-Control', 'no-store')
      .set('X-Export-Truncated', String(truncated))
      .send(csv);
  },
);

adminOrdersRouter.get('/:id', read, validate({ params: idParams }), async (req, res) => {
  ok(res, await svc.getAdminOrder(db(), id(req)));
});

adminOrdersRouter.post(
  '/:id/transition',
  write,
  validate({ params: idParams, body: orderTransitionSchema }),
  async (req, res) => {
    ok(res, await svc.transition(req, id(req), input<OrderTransitionInput>(req.valid.body)));
  },
);

adminOrdersRouter.patch(
  '/:id',
  write,
  validate({ params: idParams, body: orderAdminUpdateSchema }),
  async (req, res) => {
    ok(res, await svc.updateOrderAdmin(req, id(req), input<OrderAdminUpdate>(req.valid.body)));
  },
);

// Payment changes affect revenue reporting → finance permission too.
adminOrdersRouter.post(
  '/:id/payment',
  write,
  authorize('finance:write'),
  validate({ params: idParams, body: paymentUpdateSchema }),
  async (req, res) => {
    ok(res, await svc.updatePayment(req, id(req), input<PaymentUpdateInput>(req.valid.body)));
  },
);
