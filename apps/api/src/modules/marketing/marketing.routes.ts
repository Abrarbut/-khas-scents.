import { Router, type Request } from 'express';
import { z } from 'zod';
import {
  couponInputSchema,
  deliveryRuleInputSchema,
  type CouponInput,
  type DeliveryRuleInput,
} from '@khas/shared';
import { created, noContent, ok } from '../../lib/http.js';
import { authorize } from '../../middleware/authenticate.js';
import { input, validate } from '../../middleware/validate.js';
import * as svc from './marketing.service.js';

const idParams = z.object({ id: z.uuid() });
const id = (req: Request) => input<{ id: string }>(req.valid.params).id;

export const marketingRouter = Router();
const coupons = authorize('marketing:write');
const delivery = authorize('settings:write');

marketingRouter.get('/coupons', coupons, async (_req, res) => {
  ok(res, await svc.listCoupons());
});
marketingRouter.post(
  '/coupons',
  coupons,
  validate({ body: couponInputSchema }),
  async (req, res) => {
    created(res, await svc.createCoupon(req, input<CouponInput>(req.valid.body)));
  },
);
marketingRouter.put(
  '/coupons/:id',
  coupons,
  validate({ params: idParams, body: couponInputSchema }),
  async (req, res) => {
    ok(res, await svc.updateCoupon(req, id(req), input<CouponInput>(req.valid.body)));
  },
);
marketingRouter.delete(
  '/coupons/:id',
  coupons,
  validate({ params: idParams }),
  async (req, res) => {
    await svc.deleteCoupon(req, id(req));
    noContent(res);
  },
);

marketingRouter.get('/delivery-rules', delivery, async (_req, res) => {
  ok(res, await svc.listDeliveryRules());
});
marketingRouter.post(
  '/delivery-rules',
  delivery,
  validate({ body: deliveryRuleInputSchema }),
  async (req, res) => {
    created(res, await svc.createDeliveryRule(req, input<DeliveryRuleInput>(req.valid.body)));
  },
);
marketingRouter.put(
  '/delivery-rules/:id',
  delivery,
  validate({ params: idParams, body: deliveryRuleInputSchema }),
  async (req, res) => {
    ok(res, await svc.updateDeliveryRule(req, id(req), input<DeliveryRuleInput>(req.valid.body)));
  },
);
marketingRouter.delete(
  '/delivery-rules/:id',
  delivery,
  validate({ params: idParams }),
  async (req, res) => {
    await svc.deleteDeliveryRule(req, id(req));
    noContent(res);
  },
);
