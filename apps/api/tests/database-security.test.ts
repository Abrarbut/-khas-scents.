import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '../src/database/client.js';
import { inventoryItems, inventoryTransactions } from '../src/database/schema/index.js';
import { resetDatabase } from './helpers/db.js';

beforeAll(resetDatabase);

describe('database security invariants', () => {
  it('has row level security enabled on every public table (D-005)', async () => {
    const { rows } = await db().execute<{ tablename: string }>(
      sql`select tablename from pg_tables where schemaname = 'public' and not rowsecurity`,
    );
    expect(rows.map((r) => r.tablename)).toEqual([]);
  });

  it('rejects negative physical stock via CHECK constraint (D-008)', async () => {
    await expect(
      db().insert(inventoryItems).values({
        sku: 'NEG-1',
        name: 'Negative',
        materialType: 'fragrance_oil',
        unit: 'ml',
        physicalQty: '-1',
      }),
    ).rejects.toMatchObject({ cause: { code: '23514' } });
  });

  it('rejects reserved stock above physical stock', async () => {
    await expect(
      db().insert(inventoryItems).values({
        sku: 'OVR-1',
        name: 'Over reserved',
        materialType: 'base',
        unit: 'ml',
        physicalQty: '5',
        reservedQty: '6',
      }),
    ).rejects.toMatchObject({ cause: { code: '23514' } });
  });

  it('makes the inventory ledger append-only', async () => {
    const [item] = await db()
      .insert(inventoryItems)
      .values({ sku: 'LED-1', name: 'Ledger test', materialType: 'base', unit: 'ml' })
      .returning();
    const [txn] = await db()
      .insert(inventoryTransactions)
      .values({
        itemId: item!.id,
        type: 'adjustment',
        qtyBefore: '0',
        qtyChange: '1',
        qtyAfter: '1',
        reservedBefore: '0',
        reservedChange: '0',
        reservedAfter: '0',
        unit: 'ml',
        reason: 'test',
      })
      .returning();

    await expect(
      db().execute(
        sql`update inventory_transactions set reason = 'tampered' where id = ${txn!.id}`,
      ),
    ).rejects.toMatchObject({ cause: { message: expect.stringMatching(/append-only/) } });
    await expect(
      db().execute(sql`delete from inventory_transactions where id = ${txn!.id}`),
    ).rejects.toMatchObject({ cause: { message: expect.stringMatching(/append-only/) } });
  });
});
