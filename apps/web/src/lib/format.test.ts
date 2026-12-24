import { describe, expect, it } from 'vitest';
import { formatMl, formatMoney } from './format';

describe('format helpers', () => {
  it('formats rupees', () => {
    expect(formatMoney('1250.00')).toBe('Rs. 1,250');
    expect(formatMoney('99.50')).toBe('Rs. 99.5');
    expect(formatMoney(null)).toBe('—');
  });
  it('formats volumes', () => {
    expect(formatMl('50.00')).toBe('50ml');
    expect(formatMl('15.50')).toBe('15.5ml');
  });
});
