import { describe, expect, it } from 'vitest';
import {
  adminOrderQuerySchema,
  finishBatchSchema,
  orderAdminUpdateSchema,
  qualityCheckSchema,
} from './orders.js';

describe('order schemas', () => {
  it('defaults admin order queries', () => {
    expect(adminOrderQuerySchema.parse({})).toMatchObject({ page: 1, sort: 'newest' });
    expect(adminOrderQuerySchema.safeParse({ status: 'lost' }).success).toBe(false);
  });

  it('requires a note when QC fails', () => {
    expect(qualityCheckSchema.safeParse({ result: 'fail' }).success).toBe(false);
    expect(qualityCheckSchema.safeParse({ result: 'fail', notes: 'Cloudy liquid' }).success).toBe(
      true,
    );
    expect(qualityCheckSchema.safeParse({ result: 'pass' }).success).toBe(true);
  });

  it('rejects empty admin updates', () => {
    expect(orderAdminUpdateSchema.safeParse({}).success).toBe(false);
  });

  it('defaults batch finish lists', () => {
    expect(finishBatchSchema.parse({})).toEqual({ actuals: [], wastage: [] });
  });
});
