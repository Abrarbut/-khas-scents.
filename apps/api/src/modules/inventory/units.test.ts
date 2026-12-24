import { describe, expect, it } from 'vitest';
import { convert } from './units.js';

describe('unit conversion', () => {
  it('converts within the same dimension', () => {
    expect(convert('1.5', 'l', 'ml').toString()).toBe('1500');
    expect(convert('250', 'g', 'kg').toString()).toBe('0.25');
    expect(convert('7', 'unit', 'unit').toString()).toBe('7');
  });

  it('never converts between mass and volume', () => {
    expect(() => convert('1', 'kg', 'ml')).toThrow(/Cannot convert kg to ml/);
    expect(() => convert('1', 'ml', 'unit')).toThrow();
  });
});
