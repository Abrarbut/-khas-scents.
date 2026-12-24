import { z } from 'zod';
import { FORMULA_MODES } from '../enums/production.js';
import { UNITS } from '../enums/inventory.js';
import { positiveQtySchema } from './inventory.js';

export const formulaIngredientSchema = z.object({
  itemId: z.uuid(),
  quantity: positiveQtySchema,
  unit: z.enum(UNITS),
  notes: z.string().trim().max(300).nullish(),
});

export const formulaInputSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    mode: z.enum(FORMULA_MODES),
    referenceOutputQty: positiveQtySchema,
    referenceOutputUnit: z.enum(['ml', 'l']).default('ml'),
    effectiveFrom: z.iso.date().nullish(),
    notes: z.string().trim().max(2000).nullish(),
    ingredients: z.array(formulaIngredientSchema).min(1).max(60),
  })
  .refine((v) => new Set(v.ingredients.map((i) => i.itemId)).size === v.ingredients.length, {
    path: ['ingredients'],
    message: 'Each material may appear only once',
  });
export type FormulaInput = z.infer<typeof formulaInputSchema>;

export const formulaUpdateSchema = formulaInputSchema.and(
  z.object({ version: z.number().int().positive() }),
);
export type FormulaUpdate = z.infer<typeof formulaUpdateSchema>;

export const packagingInputSchema = z.object({
  items: z
    .array(z.object({ itemId: z.uuid(), quantityPerUnit: positiveQtySchema }))
    .max(30)
    .refine((v) => new Set(v.map((i) => i.itemId)).size === v.length, {
      message: 'Each material may appear only once',
    }),
});
export type PackagingInput = z.infer<typeof packagingInputSchema>;
