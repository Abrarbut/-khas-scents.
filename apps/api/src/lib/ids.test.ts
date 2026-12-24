import { describe, expect, it } from 'vitest';
import { newBatchNumber, newOrderNumber, randomCode } from './ids.js';

describe('ids', () => {
  it('formats order numbers with the date', () => {
    expect(newOrderNumber(new Date('2026-12-25T10:00:00Z'))).toMatch(/^KS-261225-[2-9A-Z]{6}$/);
    expect(newBatchNumber(new Date('2026-12-25T10:00:00Z'))).toMatch(/^PB-261225-[2-9A-Z]{5}$/);
  });

  it('avoids ambiguous characters', () => {
    const sample = Array.from({ length: 200 }, () => randomCode(8)).join('');
    expect(sample).not.toMatch(/[01OIL]/);
  });
});
