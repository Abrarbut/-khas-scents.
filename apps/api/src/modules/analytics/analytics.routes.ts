import { Router } from 'express';
import { z } from 'zod';
import { ok } from '../../lib/http.js';
import { input, validate } from '../../middleware/validate.js';
import { dashboardSummary, periodFrom } from './analytics.service.js';

const periodQuery = z
  .object({ from: z.iso.date().optional(), to: z.iso.date().optional() })
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    path: ['to'],
    message: 'End date is before start date',
  });

export const analyticsRouter = Router();

/** Any staff member sees operational numbers; money only with finance:read. */
analyticsRouter.get('/summary', validate({ query: periodQuery }), async (req, res) => {
  const { from, to } = input<{ from?: string; to?: string }>(req.valid.query);
  ok(
    res,
    await dashboardSummary(periodFrom(from, to), {
      showFinance: req.user!.permissions.has('finance:read'),
    }),
  );
});
