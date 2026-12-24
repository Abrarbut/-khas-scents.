import type { MaterialType, Unit } from '@khas/shared';
import { db } from '../../src/database/client.js';
import { inventoryItems, inventoryTransactions } from '../../src/database/schema/index.js';

let seq = 0;

/** Creates an inventory item with opening stock written through a ledger row (as a real purchase would). */
export async function makeItem(
  name: string,
  unit: Unit,
  physicalQty = '0',
  opts: { materialType?: MaterialType; avgUnitCost?: string } = {},
) {
  seq += 1;
  const [item] = await db()
    .insert(inventoryItems)
    .values({
      sku: `T-${seq}-${name.replace(/\W+/g, '').slice(0, 10).toUpperCase()}`,
      name,
      unit,
      materialType: opts.materialType ?? 'fragrance_oil',
      physicalQty,
      avgUnitCost: opts.avgUnitCost ?? '1',
    })
    .returning();
  if (Number(physicalQty) > 0) {
    await db()
      .insert(inventoryTransactions)
      .values({
        itemId: item!.id,
        type: 'adjustment',
        reason: 'Test opening stock',
        qtyBefore: '0',
        qtyChange: physicalQty,
        qtyAfter: physicalQty,
        reservedBefore: '0',
        reservedChange: '0',
        reservedAfter: '0',
        unit,
        unitCost: opts.avgUnitCost ?? '1',
      });
  }
  return item!;
}
