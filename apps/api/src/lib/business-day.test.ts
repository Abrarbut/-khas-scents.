import { describe, expect, it } from 'vitest';
import { businessToday, endOfBusinessDay, startOfBusinessDay } from './business-day.js';

describe('business days (Pakistan time)', () => {
  it('starts a day at midnight PKT', () => {
    expect(startOfBusinessDay('2026-12-25').toISOString()).toBe('2026-12-24T19:00:00.000Z');
    expect(endOfBusinessDay('2026-12-25').toISOString()).toBe('2026-12-25T19:00:00.000Z');
  });

  it('rolls over to the next date at 19:00 UTC', () => {
    expect(businessToday(new Date('2026-12-24T18:59:59Z'))).toBe('2026-12-24');
    expect(businessToday(new Date('2026-12-24T19:00:00Z'))).toBe('2026-12-25');
  });
});
