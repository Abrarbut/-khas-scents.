import { describe, expect, it } from 'vitest';
import { dec, money, qty, sum } from './decimal.js';

describe('decimal helpers', () => {
  it('avoids floating point errors', () => {
    expect(dec('0.1').plus('0.2').toString()).toBe('0.3');
  });
  it('formats money with 2 decimals, half-up', () => {
    expect(money('1250')).toBe('1250.00');
    expect(money('10.005')).toBe('10.01');
  });
  it('formats quantities with 4 decimals', () => {
    expect(qty('2.5')).toBe('2.5000');
    expect(qty('0.33335')).toBe('0.3334');
  });
  it('sums mixed inputs', () => {
    expect(sum(['1.10', 2, dec('3.3')]).toString()).toBe('6.4');
  });
});
