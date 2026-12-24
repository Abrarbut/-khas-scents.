import { Router, type Request } from 'express';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { testimonialInputSchema, type TestimonialInput } from '@khas/shared';
import { db } from '../../database/client.js';
import { testimonials } from '../../database/schema/index.js';
import { NotFoundError } from '../../lib/errors.js';
import { created, noContent, ok } from '../../lib/http.js';
import { authorize } from '../../middleware/authenticate.js';
import { input, validate } from '../../middleware/validate.js';
import { audit } from '../audit/audit.service.js';

const order = [asc(testimonials.sortOrder), asc(testimonials.createdAt)];
const publicView = (t: typeof testimonials.$inferSelect) => ({
  id: t.id,
  authorName: t.authorName,
  quote: t.quote,
  rating: t.rating,
});

/** GET /testimonials — active reviews for the homepage. */
export const publicTestimonialsRouter = Router();
publicTestimonialsRouter.get('/', async (_req, res) => {
  const rows = await db()
    .select()
    .from(testimonials)
    .where(eq(testimonials.isActive, true))
    .orderBy(...order)
    .limit(12);
  res.set('Cache-Control', 'public, max-age=300');
  ok(res, rows.map(publicView));
});

const idParams = z.object({ id: z.uuid() });
const id = (req: Request) => input<{ id: string }>(req.valid.params).id;
const write = authorize('marketing:write');

/** /admin/testimonials — staff manage real customer reviews. */
export const adminTestimonialsRouter = Router();

adminTestimonialsRouter.get('/', write, async (_req, res) => {
  ok(
    res,
    await db()
      .select()
      .from(testimonials)
      .orderBy(...order),
  );
});

adminTestimonialsRouter.post(
  '/',
  write,
  validate({ body: testimonialInputSchema }),
  async (req, res) => {
    const body = input<TestimonialInput>(req.valid.body);
    const row = await db().transaction(async (tx) => {
      const [t] = await tx
        .insert(testimonials)
        .values({ ...body, rating: body.rating ?? null })
        .returning();
      await audit(tx, req, {
        action: 'testimonial.create',
        entityType: 'testimonial',
        entityId: t!.id,
        after: t,
      });
      return t!;
    });
    created(res, row);
  },
);

adminTestimonialsRouter.put(
  '/:id',
  write,
  validate({ params: idParams, body: testimonialInputSchema }),
  async (req, res) => {
    const body = input<TestimonialInput>(req.valid.body);
    const row = await db().transaction(async (tx) => {
      const [t] = await tx
        .update(testimonials)
        .set({ ...body, rating: body.rating ?? null, updatedAt: new Date() })
        .where(eq(testimonials.id, id(req)))
        .returning();
      if (!t) throw new NotFoundError('Testimonial');
      await audit(tx, req, {
        action: 'testimonial.update',
        entityType: 'testimonial',
        entityId: t.id,
        after: t,
      });
      return t;
    });
    ok(res, row);
  },
);

adminTestimonialsRouter.delete('/:id', write, validate({ params: idParams }), async (req, res) => {
  await db().transaction(async (tx) => {
    const [t] = await tx
      .delete(testimonials)
      .where(eq(testimonials.id, id(req)))
      .returning();
    if (!t) throw new NotFoundError('Testimonial');
    await audit(tx, req, {
      action: 'testimonial.delete',
      entityType: 'testimonial',
      entityId: t.id,
      before: t,
    });
  });
  noContent(res);
});
