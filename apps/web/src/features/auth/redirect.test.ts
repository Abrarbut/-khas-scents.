import { describe, expect, it } from 'vitest';
import { safeNext } from './redirect';

describe('safeNext', () => {
  it('allows relative paths', () => {
    expect(safeNext('/checkout')).toBe('/checkout');
    expect(safeNext('/orders/1?x=2')).toBe('/orders/1?x=2');
  });
  it('rejects absolute and protocol-relative urls', () => {
    expect(safeNext('https://evil.com')).toBe('/');
    expect(safeNext('//evil.com')).toBe('/');
    expect(safeNext('/\\evil.com')).toBe('/');
    expect(safeNext(null, '/account')).toBe('/account');
  });
});
