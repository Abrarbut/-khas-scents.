import { Decimal } from 'decimal.js';

/**
 * Decimal helpers. All money and quantity arithmetic in the API must use
 * these rather than JavaScript numbers (see D-007).
 */
export const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export type Dec = InstanceType<typeof D>;

export type DecimalInput = string | number | Dec;

export const dec = (v: DecimalInput): Dec => new D(v);

/** Format as money string with exactly 2 decimals. */
export const money = (v: DecimalInput): string => dec(v).toDecimalPlaces(2).toFixed(2);

/** Format as quantity string with up to 4 decimals (trailing zeros kept for DB consistency). */
export const qty = (v: DecimalInput): string => dec(v).toDecimalPlaces(4).toFixed(4);

export const sum = (values: DecimalInput[]): Dec =>
  values.reduce<Dec>((acc, v) => acc.plus(v), dec(0));

export const max = (a: DecimalInput, b: DecimalInput): Dec => D.max(a, b);
export const min = (a: DecimalInput, b: DecimalInput): Dec => D.min(a, b);

/** Rounds a material requirement UP to ledger precision, so stock is never under-reserved. */
export const qtyCeil = (v: DecimalInput): string =>
  dec(v).toDecimalPlaces(4, D.ROUND_UP).toFixed(4);
