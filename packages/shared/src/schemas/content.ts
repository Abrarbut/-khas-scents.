import { z } from 'zod';

/** A real customer review entered by staff (never invented, spec §6). */
export const testimonialInputSchema = z.object({
  authorName: z.string().trim().min(2).max(80),
  quote: z.string().trim().min(5).max(600),
  rating: z.number().int().min(1).max(5).nullish(),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
});
export type TestimonialInput = z.infer<typeof testimonialInputSchema>;
