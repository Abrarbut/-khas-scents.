import { describe, expect, it } from 'vitest';
import { testimonialInputSchema } from './content.js';

describe('testimonial schema', () => {
  it('accepts a review and defaults order and visibility', () => {
    expect(
      testimonialInputSchema.parse({
        authorName: 'Ayesha',
        quote: 'Lovely and long lasting.',
        rating: 5,
      }),
    ).toMatchObject({
      sortOrder: 0,
      isActive: true,
    });
  });

  it('rejects ratings outside 1–5 and empty quotes', () => {
    expect(
      testimonialInputSchema.safeParse({ authorName: 'A B', quote: 'Great scent', rating: 6 })
        .success,
    ).toBe(false);
    expect(testimonialInputSchema.safeParse({ authorName: 'A B', quote: ' ' }).success).toBe(false);
  });
});
