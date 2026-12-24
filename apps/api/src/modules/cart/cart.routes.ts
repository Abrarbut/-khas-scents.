import { Router } from 'express';
import { z } from 'zod';
import {
  cartItemInputSchema,
  cartMergeSchema,
  cartQuantitySchema,
  quoteSchema,
  type CartItemInput,
  type CartMergeInput,
  type QuoteInput,
} from '@khas/shared';
import { db } from '../../database/client.js';
import { ok } from '../../lib/http.js';
import { authenticate } from '../../middleware/authenticate.js';
import { input, validate } from '../../middleware/validate.js';
import { quoteCart } from '../checkout/quote.service.js';
import * as cart from './cart.service.js';

const idParams = z.object({ id: z.uuid() });

export const cartRouter = Router();
cartRouter.use(authenticate());

cartRouter.get('/', async (req, res) => {
  ok(res, await cart.getCartLines(db(), req.user!.id));
});

cartRouter.post('/items', validate({ body: cartItemInputSchema }), async (req, res) => {
  ok(res, await cart.addItem(req.user!.id, input<CartItemInput>(req.valid.body)));
});

cartRouter.patch(
  '/items/:id',
  validate({ params: idParams, body: cartQuantitySchema }),
  async (req, res) => {
    const { id } = input<{ id: string }>(req.valid.params);
    ok(
      res,
      await cart.updateItem(req.user!.id, id, input<{ quantity: number }>(req.valid.body).quantity),
    );
  },
);

cartRouter.delete('/items/:id', validate({ params: idParams }), async (req, res) => {
  const { id } = input<{ id: string }>(req.valid.params);
  ok(res, await cart.removeItem(req.user!.id, id));
});

cartRouter.put('/', validate({ body: cartMergeSchema }), async (req, res) => {
  ok(
    res,
    await cart.mergeItems(req.user!.id, input<CartMergeInput>(req.valid.body).items, {
      replace: true,
    }),
  );
});

cartRouter.post('/merge', validate({ body: cartMergeSchema }), async (req, res) => {
  ok(res, await cart.mergeItems(req.user!.id, input<CartMergeInput>(req.valid.body).items));
});

cartRouter.post('/quote', validate({ body: quoteSchema }), async (req, res) => {
  ok(res, await quoteCart(db(), req.user!.id, input<QuoteInput>(req.valid.body)));
});
