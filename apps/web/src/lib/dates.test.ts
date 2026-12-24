import { describe, expect, it } from 'vitest';
import { localDay, localDaysAgo } from './dates';

describe('local dates', () => {
  it('formats the local calendar date', () => {
    expect(localDay(new Date(2026, 11, 25, 3, 50))).toBe('2026-12-25');
    expect(localDay(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('counts back whole calendar days, across months', () => {
    expect(localDaysAgo(6, new Date(2026, 11, 3, 1))).toBe('2026-11-27');
  });
});
