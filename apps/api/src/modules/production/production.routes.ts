import { Router, type Request } from 'express';
import { z } from 'zod';
import {
  batchQuerySchema,
  closeCancelledSchema,
  type CloseCancelledInput,
  finishBatchSchema,
  qualityCheckSchema,
  type BatchQuery,
  type FinishBatchInput,
  type QualityCheckInput,
} from '@khas/shared';
import { db } from '../../database/client.js';
import { ok, paged } from '../../lib/http.js';
import { authorize } from '../../middleware/authenticate.js';
import { input, validate } from '../../middleware/validate.js';
import * as svc from './production.service.js';

const idParams = z.object({ id: z.uuid() });
const id = (req: Request) => input<{ id: string }>(req.valid.params).id;

export const productionRouter = Router();
const read = authorize('production:read');
const write = authorize('production:write');

productionRouter.get('/', read, validate({ query: batchQuerySchema }), async (req, res) => {
  const q = input<BatchQuery>(req.valid.query);
  const { data, total } = await svc.listBatches(q);
  paged(res, data, { page: q.page, pageSize: q.pageSize, total });
});

productionRouter.get('/:id', read, validate({ params: idParams }), async (req, res) => {
  ok(
    res,
    await svc.getBatch(db(), id(req), { showCost: req.user!.permissions.has('finance:read') }),
  );
});

productionRouter.post(
  '/:id/finish',
  write,
  validate({ params: idParams, body: finishBatchSchema }),
  async (req, res) => {
    ok(res, await svc.finishBatch(req, id(req), input<FinishBatchInput>(req.valid.body)));
  },
);

productionRouter.post(
  '/:id/close-cancelled',
  write,
  validate({ params: idParams, body: closeCancelledSchema }),
  async (req, res) => {
    ok(
      res,
      await svc.closeCancelledBatch(req, id(req), input<CloseCancelledInput>(req.valid.body)),
    );
  },
);

productionRouter.post(
  '/:id/quality-check',
  write,
  validate({ params: idParams, body: qualityCheckSchema }),
  async (req, res) => {
    ok(res, await svc.recordQualityCheck(req, id(req), input<QualityCheckInput>(req.valid.body)));
  },
);
