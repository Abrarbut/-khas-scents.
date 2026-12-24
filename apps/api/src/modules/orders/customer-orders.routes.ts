import { Router } from 'express';
import { z } from 'zod';
import {
  checkoutSchema,
  paginationQuerySchema,
  paymentProofSchema,
  type CheckoutInput,
} from '@khas/shared';
import { ValidationError } from '../../lib/errors.js';
import { ok, paged } from '../../lib/http.js';
import { authenticate } from '../../middleware/authenticate.js';
import { rateLimits } from '../../middleware/rate-limit.js';
import { input, validate } from '../../middleware/validate.js';
import { IDEMPOTENCY_KEY_PATTERN, placeOrder } from '../checkout/checkout.service.js';
import * as svc from './customer-orders.service.js';

const idParams = z.object({ id: z.uuid() });
const cancelBody = z.object({ reason: z.string().trim().max(500).nullish() });

export const customerOrdersRouter = Router();
customerOrdersRouter.use(authenticate());

customerOrdersRouter.post(
  '/',
  rateLimits.checkout(),
  validate({ body: checkoutSchema }),
  async (req, res) => {
    const key = req.header('Idempotency-Key');
    if (!key || !IDEMPOTENCY_KEY_PATTERN.test(key)) {
      throw new ValidationError('An Idempotency-Key header (16–100 characters) is required');
    }
    const { order, replayed } = await placeOrder(
      req.user!.id,
      input<CheckoutInput>(req.valid.body),
      key,
    );
    res.setHeader('Idempotent-Replayed', String(replayed));
    ok(res, order, replayed ? 200 : 201);
  },
);

customerOrdersRouter.get('/', validate({ query: paginationQuerySchema }), async (req, res) => {
  const { page, pageSize } = input<{ page: number; pageSize: number }>(req.valid.query);
  const { data, total } = await svc.listMyOrders(req.user!.id, page, pageSize);
  paged(res, data, { page, pageSize, total });
});

customerOrdersRouter.get('/:id', validate({ params: idParams }), async (req, res) => {
  ok(res, await svc.getMyOrder(req.user!.id, input<{ id: string }>(req.valid.params).id));
});

customerOrdersRouter.get('/:id/reorder', validate({ params: idParams }), async (req, res) => {
  ok(res, await svc.reorderItems(req.user!.id, input<{ id: string }>(req.valid.params).id));
});

customerOrdersRouter.post(
  '/:id/cancel',
  validate({ params: idParams, body: cancelBody }),
  async (req, res) => {
    const { id } = input<{ id: string }>(req.valid.params);
    ok(
      res,
      await svc.cancelMyOrder(
        req.user!.id,
        id,
        input<{ reason?: string | null }>(req.valid.body).reason,
      ),
    );
  },
);

customerOrdersRouter.post(
  '/:id/payment-proof',
  validate({ params: idParams, body: paymentProofSchema }),
  async (req, res) => {
    const { id } = input<{ id: string }>(req.valid.params);
    ok(
      res,
      await svc.submitPaymentProof(
        req.user!.id,
        id,
        input<{ reference: string; proofUrl?: string | null }>(req.valid.body),
      ),
    );
  },
);
