import type { Unit } from '@khas/shared';
import { dec, type Dec, type DecimalInput } from '../../lib/decimal.js';
import { convert } from '../inventory/units.js';

export interface FormulaSpec {
  referenceOutputQty: DecimalInput;
  referenceOutputUnit: Unit;
  ingredients: { itemId: string; quantity: DecimalInput; unit: Unit; itemUnit: Unit }[];
}

export interface PackagingSpec {
  itemId: string;
  quantityPerUnit: DecimalInput;
}

/** Accumulates material requirements keyed by inventory item, in the item's own unit. */
export class Requirements {
  readonly byItem = new Map<string, Dec>();

  add(itemId: string, quantity: DecimalInput) {
    this.byItem.set(itemId, (this.byItem.get(itemId) ?? dec(0)).plus(quantity));
    return this;
  }

  merge(other: Requirements) {
    for (const [id, q] of other.byItem) this.add(id, q);
    return this;
  }

  entries() {
    return [...this.byItem.entries()].sort(([a], [b]) => a.localeCompare(b));
  }
}

/**
 * Scales a formula linearly to a finished output volume (spec §7.3):
 * required = ingredient qty × output / reference output, converted into the
 * inventory item's unit. Quantities are kept at full precision; rounding to
 * the ledger's 4 decimals happens once, when stock moves.
 */
export function scaleFormula(
  f: FormulaSpec,
  outputQty: DecimalInput,
  outputUnit: Unit = 'ml',
): Requirements {
  const output = convert(outputQty, outputUnit, f.referenceOutputUnit);
  const factor = output.div(f.referenceOutputQty);
  const req = new Requirements();
  for (const i of f.ingredients)
    req.add(i.itemId, convert(dec(i.quantity).times(factor), i.unit, i.itemUnit));
  return req;
}

/** Materials for `units` finished bottles of a size: liquid from the formula plus per-bottle packaging. */
export function bottleRequirements(
  f: FormulaSpec,
  volumeMl: DecimalInput,
  units: number,
  packaging: PackagingSpec[],
): Requirements {
  const req = scaleFormula(f, dec(volumeMl).times(units), 'ml');
  for (const p of packaging) req.add(p.itemId, dec(p.quantityPerUnit).times(units));
  return req;
}

/**
 * How many units can be produced from the given available stock (spec §7.5):
 * the minimum over every required material of floor(available / per-unit).
 * Returns the limiting material so the admin can see what to reorder.
 */
export function productionCapacity(perUnit: Requirements, available: Map<string, DecimalInput>) {
  let capacity: Dec | null = null;
  let limitingItemId: string | null = null;
  for (const [itemId, need] of perUnit.entries()) {
    if (need.lte(0)) continue;
    const units = dec(available.get(itemId) ?? 0)
      .div(need)
      .floor();
    if (capacity === null || units.lt(capacity)) {
      capacity = units;
      limitingItemId = itemId;
    }
  }
  return { units: capacity === null ? 0 : capacity.toNumber(), limitingItemId };
}
