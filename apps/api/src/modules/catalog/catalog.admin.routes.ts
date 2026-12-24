import express, { Router } from 'express';
import { z } from 'zod';
import {
  categoryInputSchema,
  categoryUpdateSchema,
  imageInputSchema,
  paginationQuerySchema,
  perfumeInputSchema,
  perfumeUpdateSchema,
  sizePresetInputSchema,
  variantInputSchema,
  variantUpdateSchema,
  type CategoryInput,
  type ImageInput,
  type PerfumeInput,
  type PerfumeUpdate,
  type VariantInput,
  type VariantUpdate,
} from '@khas/shared';
import { ValidationError } from '../../lib/errors.js';
import { created, ok, paged } from '../../lib/http.js';
import { authorize } from '../../middleware/authenticate.js';
import { input, validate } from '../../middleware/validate.js';
import { detectImageType, MAX_IMAGE_BYTES } from '../storage/image-type.js';
import { deleteStoredObject, uploadProductImage } from '../storage/storage.service.js';
import * as svc from './catalog.admin.service.js';

const idParams = z.object({ id: z.uuid() });
const listQuery = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['active', 'inactive', 'archived', 'all']).optional(),
});
const id = (req: { valid: { params?: unknown } }) => input<{ id: string }>(req.valid.params).id;

export const adminCatalogRouter = Router();
const write = authorize('catalog:write');

// Perfumes
adminCatalogRouter.get('/perfumes', validate({ query: listQuery }), async (req, res) => {
  const q = input<svc.AdminPerfumeQuery>(req.valid.query);
  const { data, total } = await svc.listPerfumes(q);
  paged(res, data, { page: q.page, pageSize: q.pageSize, total });
});
adminCatalogRouter.get('/perfumes/:id', validate({ params: idParams }), async (req, res) => {
  ok(res, await svc.getPerfume(id(req)));
});
adminCatalogRouter.post(
  '/perfumes',
  write,
  validate({ body: perfumeInputSchema }),
  async (req, res) => {
    created(res, await svc.createPerfume(req, input<PerfumeInput>(req.valid.body)));
  },
);
adminCatalogRouter.patch(
  '/perfumes/:id',
  write,
  validate({ params: idParams, body: perfumeUpdateSchema }),
  async (req, res) => {
    ok(res, await svc.updatePerfume(req, id(req), input<PerfumeUpdate>(req.valid.body)));
  },
);
adminCatalogRouter.post(
  '/perfumes/:id/archive',
  write,
  validate({ params: idParams }),
  async (req, res) => {
    ok(res, await svc.setPerfumeArchived(req, id(req), true));
  },
);
adminCatalogRouter.post(
  '/perfumes/:id/restore',
  write,
  validate({ params: idParams }),
  async (req, res) => {
    ok(res, await svc.setPerfumeArchived(req, id(req), false));
  },
);

// Variants (sizes)
adminCatalogRouter.post(
  '/perfumes/:id/variants',
  write,
  validate({ params: idParams, body: variantInputSchema }),
  async (req, res) => {
    created(res, await svc.createVariant(req, id(req), input<VariantInput>(req.valid.body)));
  },
);
adminCatalogRouter.patch(
  '/variants/:id',
  write,
  validate({ params: idParams, body: variantUpdateSchema }),
  async (req, res) => {
    ok(res, await svc.updateVariant(req, id(req), input<VariantUpdate>(req.valid.body)));
  },
);
adminCatalogRouter.delete(
  '/variants/:id',
  write,
  validate({ params: idParams }),
  async (req, res) => {
    ok(res, await svc.archiveVariant(req, id(req)));
  },
);

// Images
adminCatalogRouter.post(
  '/perfumes/:id/images',
  write,
  validate({ params: idParams, body: imageInputSchema }),
  async (req, res) => {
    created(res, await svc.addImage(req, id(req), input<ImageInput>(req.valid.body)));
  },
);
// Binary upload: body is the raw image (Content-Type image/jpeg|png|webp), max 5 MB.
adminCatalogRouter.post(
  '/perfumes/:id/images/upload',
  write,
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: MAX_IMAGE_BYTES }),
  validate({ params: idParams }),
  async (req, res) => {
    const body = Buffer.isBuffer(req.body) ? new Uint8Array(req.body) : new Uint8Array();
    const mime = detectImageType(body);
    if (!mime) throw new ValidationError('Upload a JPEG, PNG or WebP image');
    await svc.getPerfume(id(req)); // 404 before uploading
    const stored = await uploadProductImage(id(req), body, mime);
    const altText = typeof req.query.alt === 'string' ? req.query.alt.slice(0, 200) : null;
    created(
      res,
      await svc.addImage(req, id(req), { ...stored, altText, sortOrder: 0, isPrimary: false }),
    );
  },
);
adminCatalogRouter.patch(
  '/images/:id',
  write,
  validate({ params: idParams, body: imageInputSchema.partial() }),
  async (req, res) => {
    ok(res, await svc.updateImage(req, id(req), input<Partial<ImageInput>>(req.valid.body)));
  },
);
adminCatalogRouter.delete(
  '/images/:id',
  write,
  validate({ params: idParams }),
  async (req, res) => {
    const image = await svc.deleteImage(req, id(req));
    if (image.storagePath) await deleteStoredObject(image.storagePath);
    ok(res, image);
  },
);

// Categories
adminCatalogRouter.get('/categories', async (_req, res) => {
  ok(res, await svc.listCategories());
});
adminCatalogRouter.post(
  '/categories',
  write,
  validate({ body: categoryInputSchema }),
  async (req, res) => {
    created(res, await svc.createCategory(req, input<CategoryInput>(req.valid.body)));
  },
);
adminCatalogRouter.patch(
  '/categories/:id',
  write,
  validate({ params: idParams, body: categoryUpdateSchema }),
  async (req, res) => {
    ok(res, await svc.updateCategory(req, id(req), input<Partial<CategoryInput>>(req.valid.body)));
  },
);
adminCatalogRouter.delete(
  '/categories/:id',
  write,
  validate({ params: idParams }),
  async (req, res) => {
    await svc.deleteCategory(req, id(req));
    res.status(204).end();
  },
);

// Size presets
adminCatalogRouter.get('/size-presets', async (_req, res) => {
  ok(res, await svc.listSizePresets());
});
adminCatalogRouter.post(
  '/size-presets',
  write,
  validate({ body: sizePresetInputSchema }),
  async (req, res) => {
    created(
      res,
      await svc.createSizePreset(
        req,
        input<{ volumeMl: string; label: string; sortOrder: number }>(req.valid.body),
      ),
    );
  },
);
adminCatalogRouter.delete(
  '/size-presets/:id',
  write,
  validate({ params: idParams }),
  async (req, res) => {
    await svc.deleteSizePreset(req, id(req));
    res.status(204).end();
  },
);
