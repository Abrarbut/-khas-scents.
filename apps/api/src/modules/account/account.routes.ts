import { Router } from 'express';
import { z } from 'zod';
import {
  addressSchema,
  updateAddressSchema,
  updateProfileSchema,
  type AddressInput,
  type UpdateProfileInput,
} from '@khas/shared';
import { created, ok } from '../../lib/http.js';
import { authenticate } from '../../middleware/authenticate.js';
import { input, validate } from '../../middleware/validate.js';
import * as account from './account.service.js';

const idParams = z.object({ id: z.uuid() });

export const accountRouter = Router();
accountRouter.use(authenticate());

accountRouter.get('/', async (req, res) => {
  ok(res, await account.getMe(req.user!));
});

accountRouter.patch('/', validate({ body: updateProfileSchema }), async (req, res) => {
  ok(res, await account.updateMe(req.user!, input<UpdateProfileInput>(req.valid.body)));
});

accountRouter.get('/addresses', async (req, res) => {
  ok(res, await account.listAddresses(req.user!.id));
});

accountRouter.post('/addresses', validate({ body: addressSchema }), async (req, res) => {
  created(res, await account.createAddress(req.user!.id, input<AddressInput>(req.valid.body)));
});

accountRouter.patch(
  '/addresses/:id',
  validate({ params: idParams, body: updateAddressSchema }),
  async (req, res) => {
    const { id } = input<{ id: string }>(req.valid.params);
    ok(
      res,
      await account.updateAddress(req.user!.id, id, input<Partial<AddressInput>>(req.valid.body)),
    );
  },
);

accountRouter.delete('/addresses/:id', validate({ params: idParams }), async (req, res) => {
  const { id } = input<{ id: string }>(req.valid.params);
  await account.deleteAddress(req.user!.id, id);
  res.status(204).end();
});
