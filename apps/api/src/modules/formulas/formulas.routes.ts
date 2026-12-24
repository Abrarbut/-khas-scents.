import { Router, type Request } from 'express';
import { z } from 'zod';
import {
  formulaInputSchema,
  formulaUpdateSchema,
  packagingInputSchema,
  type FormulaInput,
  type FormulaUpdate,
  type PackagingInput,
} from '@khas/shared';
import { db } from '../../database/client.js';
import { created, ok } from '../../lib/http.js';
import { authorize } from '../../middleware/authenticate.js';
import { input, validate } from '../../middleware/validate.js';
import * as svc from './formulas.service.js';

const idParams = z.object({ id: z.uuid() });
const id = (req: Request) => input<{ id: string }>(req.valid.params).id;
const unitsQuery = z.object({ units: z.coerce.number().int().min(1).max(10_000).default(1) });

/** Formulas are confidential business data: admin routes only, never exposed publicly (spec §7.1). */
export const formulasRouter = Router();
const read = authorize('formulas:read');
const write = authorize('formulas:write');

formulasRouter.get(
  '/perfumes/:id/formulas',
  read,
  validate({ params: idParams }),
  async (req, res) => {
    ok(res, await svc.listFormulas(id(req)));
  },
);
formulasRouter.post(
  '/perfumes/:id/formulas',
  write,
  validate({ params: idParams, body: formulaInputSchema }),
  async (req, res) => {
    created(res, await svc.createFormula(req, id(req), input<FormulaInput>(req.valid.body)));
  },
);
formulasRouter.get(
  '/perfumes/:id/capacity',
  read,
  validate({ params: idParams }),
  async (req, res) => {
    ok(res, await svc.perfumeCapacity(id(req)));
  },
);

formulasRouter.get('/formulas/:id', read, validate({ params: idParams }), async (req, res) => {
  ok(res, await svc.getFormula(db(), id(req)));
});
formulasRouter.put(
  '/formulas/:id',
  write,
  validate({ params: idParams, body: formulaUpdateSchema }),
  async (req, res) => {
    ok(res, await svc.updateFormula(req, id(req), input<FormulaUpdate>(req.valid.body)));
  },
);
formulasRouter.post(
  '/formulas/:id/duplicate',
  write,
  validate({ params: idParams }),
  async (req, res) => {
    created(res, await svc.duplicateFormula(req, id(req)));
  },
);
formulasRouter.post(
  '/formulas/:id/activate',
  write,
  validate({ params: idParams }),
  async (req, res) => {
    ok(res, await svc.activateFormula(req, id(req)));
  },
);
formulasRouter.post(
  '/formulas/:id/archive',
  write,
  validate({ params: idParams }),
  async (req, res) => {
    ok(res, await svc.archiveFormula(req, id(req)));
  },
);

formulasRouter.get(
  '/variants/:id/packaging',
  read,
  validate({ params: idParams }),
  async (req, res) => {
    ok(res, await svc.getPackaging(db(), id(req)));
  },
);
formulasRouter.put(
  '/variants/:id/packaging',
  write,
  validate({ params: idParams, body: packagingInputSchema }),
  async (req, res) => {
    ok(res, await svc.setPackaging(req, id(req), input<PackagingInput>(req.valid.body)));
  },
);
formulasRouter.get(
  '/variants/:id/requirements',
  read,
  validate({ params: idParams, query: unitsQuery }),
  async (req, res) => {
    ok(
      res,
      await svc.variantRequirements(id(req), input<{ units: number }>(req.valid.query).units),
    );
  },
);
