import type { Unit } from '@khas/shared';
import { dec, type Dec, type DecimalInput } from '../../lib/decimal.js';
import { ValidationError } from '../../lib/errors.js';

type Dimension = 'volume' | 'mass' | 'count';

const UNIT_INFO: Record<Unit, { dimension: Dimension; toBase: number }> = {
  ml: { dimension: 'volume', toBase: 1 },
  l: { dimension: 'volume', toBase: 1000 },
  g: { dimension: 'mass', toBase: 1 },
  kg: { dimension: 'mass', toBase: 1000 },
  unit: { dimension: 'count', toBase: 1 },
};

export const dimensionOf = (u: Unit) => UNIT_INFO[u].dimension;

/**
 * Converts between units of the SAME dimension (l ↔ ml, kg ↔ g). Mass and
 * volume are never converted implicitly (spec §6.1): that needs a
 * documented density, which this system does not assume.
 */
export function convert(quantity: DecimalInput, from: Unit, to: Unit): Dec {
  if (from === to) return dec(quantity);
  const a = UNIT_INFO[from];
  const b = UNIT_INFO[to];
  if (a.dimension !== b.dimension) {
    throw new ValidationError(`Cannot convert ${from} to ${to} (${a.dimension} vs ${b.dimension})`);
  }
  return dec(quantity).times(a.toBase).div(b.toBase);
}
