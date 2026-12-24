import { Router } from 'express';
import { z } from 'zod';
import { ok } from '../../lib/http.js';
import { authorize } from '../../middleware/authenticate.js';
import { rateLimits } from '../../middleware/rate-limit.js';
import { input, validate } from '../../middleware/validate.js';
import * as settings from './settings.service.js';

export const publicSettingsRouter = Router();
publicSettingsRouter.get('/', rateLimits.public(), async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  ok(res, await settings.getPublicSettings());
});

export const adminSettingsRouter = Router();
adminSettingsRouter.get('/', authorize('settings:write'), async (_req, res) => {
  ok(res, await settings.getSettings());
});
adminSettingsRouter.patch(
  '/',
  authorize('settings:write'),
  validate({ body: z.record(z.string(), z.unknown()) }),
  async (req, res) => {
    ok(res, await settings.updateSettings(req, input<Record<string, unknown>>(req.valid.body)));
  },
);
