import { Router } from 'express';
import { z } from 'zod';
import { catalogQuerySchema, slugSchema, type CatalogQuery } from '@khas/shared';
import { ok, paged } from '../../lib/http.js';
import { rateLimits } from '../../middleware/rate-limit.js';
import { input, validate } from '../../middleware/validate.js';
import * as catalog from './catalog.public.service.js';

const slugParams = z.object({ slug: slugSchema });
const searchQuery = catalogQuerySchema.extend({ q: z.string().trim().min(1).max(100) });

export const publicCatalogRouter = Router();

publicCatalogRouter.get(
  '/perfumes',
  rateLimits.public(),
  validate({ query: catalogQuerySchema }),
  async (req, res) => {
    const q = input<CatalogQuery>(req.valid.query);
    const { data, total } = await catalog.listPerfumes(q);
    res.set('Cache-Control', 'public, max-age=30');
    paged(res, data, { page: q.page, pageSize: q.pageSize, total });
  },
);

publicCatalogRouter.get(
  '/perfumes/:slug',
  rateLimits.public(),
  validate({ params: slugParams }),
  async (req, res) => {
    const { slug } = input<{ slug: string }>(req.valid.params);
    res.set('Cache-Control', 'public, max-age=30');
    ok(res, await catalog.getPerfumeBySlug(slug));
  },
);

publicCatalogRouter.get(
  '/perfumes/:slug/related',
  rateLimits.public(),
  validate({ params: slugParams }),
  async (req, res) => {
    const { slug } = input<{ slug: string }>(req.valid.params);
    ok(res, await catalog.relatedPerfumes(slug));
  },
);

publicCatalogRouter.get(
  '/search',
  rateLimits.search(),
  validate({ query: searchQuery }),
  async (req, res) => {
    const q = input<CatalogQuery>(req.valid.query);
    const { data, total } = await catalog.listPerfumes(q);
    paged(res, data, { page: q.page, pageSize: q.pageSize, total });
  },
);

publicCatalogRouter.get('/categories', rateLimits.public(), async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  ok(res, await catalog.listPublicCategories());
});

publicCatalogRouter.get('/sizes', rateLimits.public(), async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  ok(res, await catalog.listAvailableSizes());
});
