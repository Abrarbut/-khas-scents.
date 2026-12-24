import { describe, expect, it } from 'vitest';
import { moneySchema, phoneSchema, quantitySchema, slugSchema } from './common.js';

describe('moneySchema', () => {
  it('accepts integers and two-decimal amounts as strings', () => {
    expect(moneySchema.parse('1250')).toBe('1250');
    expect(moneySchema.parse(99.5)).toBe('99.5');
    expect(moneySchema.parse('0.00')).toBe('0.00');
  });
  it('rejects negatives and extra precision', () => {
    expect(moneySchema.safeParse('-1').success).toBe(false);
    expect(moneySchema.safeParse('1.999').success).toBe(false);
    expect(moneySchema.safeParse('abc').success).toBe(false);
  });
});

describe('quantitySchema', () => {
  it('accepts positive decimals up to 4 places', () => {
    expect(quantitySchema.parse('2.5')).toBe('2.5');
    expect(quantitySchema.parse('0.0001')).toBe('0.0001');
  });
  it('rejects zero and negatives', () => {
    expect(quantitySchema.safeParse('0').success).toBe(false);
    expect(quantitySchema.safeParse('-3').success).toBe(false);
  });
});

describe('slugSchema', () => {
  it('accepts kebab-case', () => {
    expect(slugSchema.parse('oud-royale-2')).toBe('oud-royale-2');
  });
  it('rejects spaces and uppercase', () => {
    expect(slugSchema.safeParse('Oud Royale').success).toBe(false);
  });
});

describe('phoneSchema', () => {
  it('accepts local and international Pakistani numbers', () => {
    expect(phoneSchema.parse('0300-1234567')).toBe('0300-1234567');
    expect(phoneSchema.parse('+92 300 1234567')).toBe('+92 300 1234567');
  });
  it('rejects short or alphabetic input', () => {
    expect(phoneSchema.safeParse('12345').success).toBe(false);
    expect(phoneSchema.safeParse('call me').success).toBe(false);
  });
});

describe('httpUrlSchema', () => {
  it('accepts http and https urls', async () => {
    const { httpUrlSchema } = await import('./common.js');
    expect(httpUrlSchema.safeParse('https://cdn.example.com/a.jpg').success).toBe(true);
    expect(httpUrlSchema.safeParse('http://localhost.example/a.jpg').success).toBe(true);
  });
  it('rejects dangerous schemes', async () => {
    const { httpUrlSchema } = await import('./common.js');
    expect(httpUrlSchema.safeParse('javascript:alert(1)').success).toBe(false);
    expect(httpUrlSchema.safeParse('data:image/png;base64,AAA').success).toBe(false);
    expect(httpUrlSchema.safeParse('ftp://example.com/x').success).toBe(false);
  });
});
