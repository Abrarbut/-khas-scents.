import { and, asc, desc, eq, inArray, max, ne, sql } from 'drizzle-orm';
import type { Request } from 'express';
import type { FormulaInput, FormulaUpdate, PackagingInput, Unit } from '@khas/shared';
import { db, type Executor } from '../../database/client.js';
import {
  formulaItems,
  inventoryItems,
  perfumeFormulas,
  perfumes,
  perfumeVariants,
  variantPackagingItems,
} from '../../database/schema/index.js';
import { dec, qty } from '../../lib/decimal.js';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { assertUpdated } from '../../lib/optimistic.js';
import { audit } from '../audit/audit.service.js';
import { availableQty } from '../inventory/ledger.service.js';
import { dimensionOf } from '../inventory/units.js';
import {
  bottleRequirements,
  productionCapacity,
  type FormulaSpec,
  type PackagingSpec,
} from './formula-math.js';


async function assertPerfume(ex: Executor, perfumeId: string) {
  const [p] = await ex.select({ id: perfumes.id }).from(perfumes).where(eq(perfumes.id, perfumeId));
  if (!p) throw new NotFoundError('Perfume');
}

/** Every material must exist and be measured in a compatible dimension. */
async function validateMaterials(ex: Executor, lines: { itemId: string; unit?: Unit }[]) {
  const ids = [...new Set(lines.map((l) => l.itemId))];
  if (!ids.length) return new Map<string, typeof inventoryItems.$inferSelect>();
  const rows = await ex.select().from(inventoryItems).where(inArray(inventoryItems.id, ids));
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const l of lines) {
    const item = byId.get(l.itemId);
    if (!item)
      throw new ValidationError('A selected material does not exist', { itemId: l.itemId });
    if (l.unit && dimensionOf(l.unit) !== dimensionOf(item.unit)) {
      throw new ValidationError(
        `${item.name} is measured in ${item.unit}; ${l.unit} cannot be converted`,
        {
          itemId: l.itemId,
        },
      );
    }
  }
  return byId;
}

export async function listFormulas(perfumeId: string) {
  await assertPerfume(db(), perfumeId);
  return db()
    .select()
    .from(perfumeFormulas)
    .where(eq(perfumeFormulas.perfumeId, perfumeId))
    .orderBy(desc(perfumeFormulas.versionNumber));
}

export async function getFormula(ex: Executor, formulaId: string) {
  const [f] = await ex.select().from(perfumeFormulas).where(eq(perfumeFormulas.id, formulaId));
  if (!f) throw new NotFoundError('Formula');
  const ingredients = await ex
    .select({
      id: formulaItems.id,
      itemId: formulaItems.itemId,
      quantity: formulaItems.quantity,
      unit: formulaItems.unit,
      notes: formulaItems.notes,
      itemName: inventoryItems.name,
      sku: inventoryItems.sku,
      itemUnit: inventoryItems.unit,
    })
    .from(formulaItems)
    .innerJoin(inventoryItems, eq(inventoryItems.id, formulaItems.itemId))
    .where(eq(formulaItems.formulaId, formulaId))
    .orderBy(asc(inventoryItems.name));
  return { ...f, ingredients };
}

export type FormulaDetail = Awaited<ReturnType<typeof getFormula>>;

export const toSpec = (f: FormulaDetail): FormulaSpec => ({
  referenceOutputQty: f.referenceOutputQty,
  referenceOutputUnit: f.referenceOutputUnit,
  ingredients: f.ingredients.map((i) => ({
    itemId: i.itemId,
    quantity: i.quantity,
    unit: i.unit,
    itemUnit: i.itemUnit,
  })),
});

export async function activeFormula(ex: Executor, perfumeId: string) {
  const [f] = await ex
    .select({ id: perfumeFormulas.id })
    .from(perfumeFormulas)
    .where(and(eq(perfumeFormulas.perfumeId, perfumeId), eq(perfumeFormulas.status, 'active')));
  return f ? getFormula(ex, f.id) : null;
}

async function writeIngredients(ex: Executor, formulaId: string, input: FormulaInput) {
  await ex.delete(formulaItems).where(eq(formulaItems.formulaId, formulaId));
  await ex
    .insert(formulaItems)
    .values(
      input.ingredients.map((i) => ({
        formulaId,
        itemId: i.itemId,
        quantity: i.quantity,
        unit: i.unit,
        notes: i.notes ?? null,
      })),
    );
}

export async function createFormula(req: Request, perfumeId: string, input: FormulaInput) {
  return db().transaction(async (tx) => {
    // Serialise version numbering per perfume.
    const [p] = await tx
      .select({ id: perfumes.id })
      .from(perfumes)
      .where(eq(perfumes.id, perfumeId))
      .for('update');
    if (!p) throw new NotFoundError('Perfume');
    await validateMaterials(tx, input.ingredients);
    const [{ n }] = (await tx
      .select({ n: max(perfumeFormulas.versionNumber) })
      .from(perfumeFormulas)
      .where(eq(perfumeFormulas.perfumeId, perfumeId))) as [{ n: number | null }];
    const { ingredients: _ingredients, ...fields } = input;
    const [row] = await tx
      .insert(perfumeFormulas)
      .values({
        ...fields,
        perfumeId,
        versionNumber: (n ?? 0) + 1,
        status: 'draft',
        createdBy: req.user!.id,
        updatedBy: req.user!.id,
      })
      .returning();
    await writeIngredients(tx, row!.id, input);
    const detail = await getFormula(tx, row!.id);
    await audit(tx, req, {
      action: 'formula.create',
      entityType: 'formula',
      entityId: row!.id,
      after: detail,
    });
    return detail;
  });
}

/** Only drafts may change: active and past versions are historical records orders depend on. */
export async function updateFormula(req: Request, formulaId: string, input: FormulaUpdate) {
  return db().transaction(async (tx) => {
    const before = await getFormula(tx, formulaId);
    if (before.status !== 'draft') {
      throw new ConflictError(
        'Only draft formulas can be edited. Duplicate this version to make changes.',
        {
          reason: 'FORMULA_LOCKED',
        },
      );
    }
    await validateMaterials(tx, input.ingredients);
    const { ingredients: _ingredients, version, ...fields } = input;
    const rows = await tx
      .update(perfumeFormulas)
      .set({ ...fields, updatedBy: req.user!.id, version: sql`${perfumeFormulas.version} + 1` })
      .where(and(eq(perfumeFormulas.id, formulaId), eq(perfumeFormulas.version, version)))
      .returning();
    assertUpdated(rows, 'Formula');
    await writeIngredients(tx, formulaId, input);
    const after = await getFormula(tx, formulaId);
    await audit(tx, req, {
      action: 'formula.update',
      entityType: 'formula',
      entityId: formulaId,
      before,
      after,
    });
    return after;
  });
}

export async function duplicateFormula(req: Request, formulaId: string) {
  const src = await getFormula(db(), formulaId);
  return createFormula(req, src.perfumeId, {
    name: `${src.name} (copy)`.slice(0, 120),
    mode: src.mode,
    referenceOutputQty: src.referenceOutputQty,
    referenceOutputUnit: src.referenceOutputUnit as 'ml' | 'l',
    effectiveFrom: null,
    notes: src.notes,
    ingredients: src.ingredients.map((i) => ({
      itemId: i.itemId,
      quantity: i.quantity,
      unit: i.unit,
      notes: i.notes,
    })),
  });
}

/** Makes a version the active formula; the previous active version becomes inactive (kept for history). */
export async function activateFormula(req: Request, formulaId: string) {
  return db().transaction(async (tx) => {
    const [f] = await tx
      .select()
      .from(perfumeFormulas)
      .where(eq(perfumeFormulas.id, formulaId))
      .for('update');
    if (!f) throw new NotFoundError('Formula');
    if (f.status === 'active') return getFormula(tx, formulaId);
    if (f.status === 'archived') throw new ConflictError('Archived formulas cannot be activated');
    const [{ count }] = (await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(formulaItems)
      .where(eq(formulaItems.formulaId, formulaId))) as [{ count: number }];
    if (!count) throw new ValidationError('A formula needs at least one ingredient');
    await tx
      .update(perfumeFormulas)
      .set({ status: 'inactive', updatedBy: req.user!.id })
      .where(
        and(
          eq(perfumeFormulas.perfumeId, f.perfumeId),
          eq(perfumeFormulas.status, 'active'),
          ne(perfumeFormulas.id, formulaId),
        ),
      );
    await tx
      .update(perfumeFormulas)
      .set({
        status: 'active',
        updatedBy: req.user!.id,
        version: sql`${perfumeFormulas.version} + 1`,
      })
      .where(eq(perfumeFormulas.id, formulaId));
    const after = await getFormula(tx, formulaId);
    await audit(tx, req, {
      action: 'formula.activate',
      entityType: 'formula',
      entityId: formulaId,
      before: f,
      after,
    });
    return after;
  });
}

export async function archiveFormula(req: Request, formulaId: string) {
  return db().transaction(async (tx) => {
    const [f] = await tx
      .select()
      .from(perfumeFormulas)
      .where(eq(perfumeFormulas.id, formulaId))
      .for('update');
    if (!f) throw new NotFoundError('Formula');
    if (f.status === 'active')
      throw new ConflictError('Activate another version before archiving the active formula');
    const [row] = await tx
      .update(perfumeFormulas)
      .set({ status: 'archived', updatedBy: req.user!.id })
      .where(eq(perfumeFormulas.id, formulaId))
      .returning();
    await audit(tx, req, {
      action: 'formula.archive',
      entityType: 'formula',
      entityId: formulaId,
      before: f,
      after: row,
    });
    return row!;
  });
}

// ---------------------------------------------------------------- packaging (D-010)

export async function getPackaging(ex: Executor, variantId: string) {
  return ex
    .select({
      itemId: variantPackagingItems.itemId,
      quantityPerUnit: variantPackagingItems.quantityPerUnit,
      itemName: inventoryItems.name,
      sku: inventoryItems.sku,
      unit: inventoryItems.unit,
    })
    .from(variantPackagingItems)
    .innerJoin(inventoryItems, eq(inventoryItems.id, variantPackagingItems.itemId))
    .where(eq(variantPackagingItems.variantId, variantId))
    .orderBy(asc(inventoryItems.name));
}

export async function setPackaging(req: Request, variantId: string, input: PackagingInput) {
  return db().transaction(async (tx) => {
    const [v] = await tx
      .select({ id: perfumeVariants.id })
      .from(perfumeVariants)
      .where(eq(perfumeVariants.id, variantId));
    if (!v) throw new NotFoundError('Variant');
    await validateMaterials(tx, input.items);
    const before = await getPackaging(tx, variantId);
    await tx.delete(variantPackagingItems).where(eq(variantPackagingItems.variantId, variantId));
    if (input.items.length) {
      await tx.insert(variantPackagingItems).values(input.items.map((i) => ({ variantId, ...i })));
    }
    const after = await getPackaging(tx, variantId);
    await audit(tx, req, {
      action: 'variant.packaging',
      entityType: 'variant',
      entityId: variantId,
      before,
      after,
    });
    return after;
  });
}

// ---------------------------------------------------------------- requirements & capacity

async function availability(ex: Executor, itemIds: string[]) {
  if (!itemIds.length) return new Map<string, typeof inventoryItems.$inferSelect>();
  const rows = await ex.select().from(inventoryItems).where(inArray(inventoryItems.id, itemIds));
  return new Map(rows.map((r) => [r.id, r]));
}

/** Material requirements for producing `units` of a size, against current available stock (spec §7.4). */
export async function variantRequirements(variantId: string, units: number) {
  const [v] = await db().select().from(perfumeVariants).where(eq(perfumeVariants.id, variantId));
  if (!v) throw new NotFoundError('Variant');
  const formula = await activeFormula(db(), v.perfumeId);
  if (!formula)
    throw new ConflictError('This perfume has no active formula', { reason: 'NO_ACTIVE_FORMULA' });
  const packaging = await getPackaging(db(), variantId);
  const req = bottleRequirements(toSpec(formula), v.volumeMl, units, packaging as PackagingSpec[]);
  const stock = await availability(db(), [...req.byItem.keys()]);
  const lines = req.entries().map(([itemId, need]) => {
    const item = stock.get(itemId)!;
    const available = dec(availableQty(item));
    return {
      itemId,
      itemName: item.name,
      sku: item.sku,
      unit: item.unit,
      required: qty(need),
      available: qty(available),
      shortfall: qty(need.gt(available) ? need.minus(available) : 0),
    };
  });
  return {
    formulaId: formula.id,
    formulaVersion: formula.versionNumber,
    units,
    lines,
    canProduce: lines.every((l) => dec(l.shortfall).isZero()),
  };
}

/** Units of each active size that could be produced from available stock right now (spec §7.5). */
export async function perfumeCapacity(perfumeId: string) {
  await assertPerfume(db(), perfumeId);
  const formula = await activeFormula(db(), perfumeId);
  const variants = await db()
    .select()
    .from(perfumeVariants)
    .where(and(eq(perfumeVariants.perfumeId, perfumeId), eq(perfumeVariants.isActive, true)))
    .orderBy(asc(perfumeVariants.volumeMl));
  if (!formula)
    return {
      formulaId: null,
      variants: variants.map((v) => ({
        variantId: v.id,
        label: v.label,
        volumeMl: v.volumeMl,
        units: 0,
        limitingItem: null,
      })),
    };

  const perVariant = await Promise.all(
    variants.map(async (v) => ({
      v,
      req: bottleRequirements(
        toSpec(formula),
        v.volumeMl,
        1,
        (await getPackaging(db(), v.id)) as PackagingSpec[],
      ),
    })),
  );
  const stock = await availability(db(), [
    ...new Set(perVariant.flatMap((p) => [...p.req.byItem.keys()])),
  ]);
  const available = new Map([...stock].map(([id, i]) => [id, availableQty(i)]));
  return {
    formulaId: formula.id,
    variants: perVariant.map(({ v, req }) => {
      const cap = productionCapacity(req, available);
      const limiting = cap.limitingItemId ? stock.get(cap.limitingItemId) : null;
      return {
        variantId: v.id,
        label: v.label,
        volumeMl: v.volumeMl,
        units: cap.units,
        limitingItem: limiting ? { id: limiting.id, name: limiting.name } : null,
      };
    }),
  };
}
