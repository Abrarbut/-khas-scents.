import { describe, expect, it } from 'vitest';
import {
  bottleRequirements,
  productionCapacity,
  scaleFormula,
  type FormulaSpec,
} from './formula-math.js';

// Illustrative test formula only — not a real product formula.
const formula: FormulaSpec = {
  referenceOutputQty: '100',
  referenceOutputUnit: 'ml',
  ingredients: [
    { itemId: 'oil', quantity: '20', unit: 'ml', itemUnit: 'ml' },
    { itemId: 'alcohol', quantity: '0.078', unit: 'l', itemUnit: 'ml' },
    { itemId: 'fixative', quantity: '2', unit: 'g', itemUnit: 'kg' },
  ],
};

const asStrings = (m: Map<string, { toString(): string }>) =>
  Object.fromEntries([...m].map(([k, v]) => [k, v.toString()]));

describe('formula scaling', () => {
  it('scales linearly and converts into item units', () => {
    expect(asStrings(scaleFormula(formula, '50').byItem)).toEqual({
      oil: '10',
      alcohol: '39',
      fixative: '0.001',
    });
  });

  it('scales a batch written for 1 litre', () => {
    const batch: FormulaSpec = { ...formula, referenceOutputQty: '1', referenceOutputUnit: 'l' };
    expect(scaleFormula(batch, '250', 'ml').byItem.get('oil')!.toString()).toBe('5');
  });

  it('adds per-bottle packaging for each unit', () => {
    const req = bottleRequirements(formula, '30', 3, [
      { itemId: 'bottle30', quantityPerUnit: '1' },
      { itemId: 'oil', quantityPerUnit: '0.5' },
    ]);
    expect(req.byItem.get('bottle30')!.toString()).toBe('3');
    // 90 ml of liquid → 18 ml oil, plus 1.5 ml extra from the packaging line.
    expect(req.byItem.get('oil')!.toString()).toBe('19.5');
  });
});

describe('production capacity', () => {
  it('returns the floor over the limiting material', () => {
    const perUnit = bottleRequirements(formula, '50', 1, [
      { itemId: 'bottle50', quantityPerUnit: '1' },
    ]);
    const available = new Map([
      ['oil', '105'],
      ['alcohol', '10000'],
      ['fixative', '1'],
      ['bottle50', '40'],
    ]);
    expect(productionCapacity(perUnit, available)).toEqual({ units: 10, limitingItemId: 'oil' });
  });

  it('is zero when a material is missing', () => {
    const perUnit = bottleRequirements(formula, '50', 1, []);
    expect(productionCapacity(perUnit, new Map([['oil', '100']])).units).toBe(0);
  });
});
