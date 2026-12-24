import { useState } from 'react';
import { UNITS, type Unit } from '@khas/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { useInventory, type InventoryItem } from '@/features/admin/inventory/api';
import { ApiClientError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatMl } from '@/lib/format';
import {
  useCapacity,
  useFormula,
  useFormulaAction,
  useFormulas,
  usePackaging,
  useSaveFormula,
  useSavePackaging,
  type AdminPerfume,
  type FormulaDetail,
} from './api';

const QTY = /^\d{1,10}(\.\d{1,4})?$/;
const errorText = (e: unknown) =>
  e instanceof ApiClientError ? e.message : 'Something went wrong.';
const dimension = (u: Unit) =>
  u === 'ml' || u === 'l' ? 'volume' : u === 'g' || u === 'kg' ? 'mass' : 'count';

interface Row {
  itemId: string;
  quantity: string;
  unit: Unit;
}

function useMaterials() {
  // Formulas are small; one large page of active materials is enough for the picker.
  return useInventory({ page: 1 });
}

function FormulaEditor({
  perfumeId,
  formula,
  materials,
  onDone,
}: {
  perfumeId: string;
  formula: FormulaDetail | null;
  materials: InventoryItem[];
  onDone: (id?: string) => void;
}) {
  const save = useSaveFormula(perfumeId);
  const [name, setName] = useState(formula?.name ?? 'New version');
  const [mode, setMode] = useState<'per_bottle' | 'per_batch'>(formula?.mode ?? 'per_bottle');
  const [refQty, setRefQty] = useState(
    formula ? String(Number(formula.referenceOutputQty)) : '100',
  );
  const [refUnit, setRefUnit] = useState<'ml' | 'l'>(formula?.referenceOutputUnit ?? 'ml');
  const [rows, setRows] = useState<Row[]>(
    formula?.ingredients.map((i) => ({
      itemId: i.itemId,
      quantity: String(Number(i.quantity)),
      unit: i.unit,
    })) ?? [{ itemId: '', quantity: '', unit: 'ml' }],
  );
  const byId = new Map(materials.map((m) => [m.id, m]));
  const ids = rows.map((r) => r.itemId).filter(Boolean);
  const valid =
    name.trim().length >= 2 &&
    QTY.test(refQty) &&
    Number(refQty) > 0 &&
    rows.length > 0 &&
    rows.every((r) => r.itemId && QTY.test(r.quantity) && Number(r.quantity) > 0) &&
    new Set(ids).size === ids.length;
  const setRow = (i: number, patch: Partial<Row>) =>
    setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(
          {
            id: formula?.id,
            version: formula?.version,
            name: name.trim(),
            mode,
            referenceOutputQty: refQty,
            referenceOutputUnit: refUnit,
            ingredients: rows,
          },
          { onSuccess: (f) => onDone((f as FormulaDetail).id) },
        );
      }}
    >
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Version name" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Written for">
          <Select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
            <option value="per_bottle">One bottle</option>
            <option value="per_batch">A batch</option>
          </Select>
        </Field>
        <Field label="Output quantity" hint="Ingredient amounts below produce this much" required>
          <Input inputMode="decimal" value={refQty} onChange={(e) => setRefQty(e.target.value)} />
        </Field>
        <Field label="Output unit">
          <Select value={refUnit} onChange={(e) => setRefUnit(e.target.value as 'ml' | 'l')}>
            <option value="ml">ml</option>
            <option value="l">l</option>
          </Select>
        </Field>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-charcoal-700">
            <tr>
              <th className="py-1">Material</th>
              <th className="py-1">Quantity</th>
              <th className="py-1">Unit</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const item = byId.get(r.itemId);
              const units = item
                ? UNITS.filter((u) => dimension(u) === dimension(item.unit))
                : UNITS;
              return (
                <tr key={i} className="border-t border-beige-200">
                  <td className="py-1.5 pr-2">
                    <Select
                      aria-label={`Ingredient ${i + 1}`}
                      value={r.itemId}
                      onChange={(e) => {
                        const m = byId.get(e.target.value);
                        setRow(i, { itemId: e.target.value, unit: m ? m.unit : r.unit });
                      }}
                    >
                      <option value="">Choose material…</option>
                      {materials.map((m) => (
                        <option
                          key={m.id}
                          value={m.id}
                          disabled={ids.includes(m.id) && m.id !== r.itemId}
                        >
                          {m.name} ({m.sku})
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td className="py-1.5 pr-2">
                    <Input
                      aria-label={`Ingredient ${i + 1} quantity`}
                      inputMode="decimal"
                      value={r.quantity}
                      onChange={(e) => setRow(i, { quantity: e.target.value })}
                      className="w-28"
                    />
                  </td>
                  <td className="py-1.5 pr-2">
                    <Select
                      aria-label={`Ingredient ${i + 1} unit`}
                      value={r.unit}
                      onChange={(e) => setRow(i, { unit: e.target.value as Unit })}
                      className="w-24"
                    >
                      {units.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td className="py-1.5 text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setRows(rows.filter((_, j) => j !== i))}
                      disabled={rows.length === 1}
                    >
                      Remove
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => setRows([...rows, { itemId: '', quantity: '', unit: 'ml' }])}
      >
        Add ingredient
      </Button>
      {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" loading={save.isPending} disabled={!valid}>
          Save draft
        </Button>
        <Button type="button" variant="ghost" onClick={() => onDone()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function FormulaView({ formula }: { formula: FormulaDetail }) {
  return (
    <div className="space-y-2 text-sm">
      <p className="text-charcoal-700">
        Per {Number(formula.referenceOutputQty)} {formula.referenceOutputUnit} (
        {formula.mode === 'per_bottle' ? 'one bottle' : 'batch'})
      </p>
      <ul className="divide-y divide-beige-200">
        {formula.ingredients.map((i) => (
          <li key={i.id} className="flex justify-between py-1">
            <span>
              {i.itemName} <span className="text-xs text-charcoal-700">{i.sku}</span>
            </span>
            <span>
              {Number(i.quantity)} {i.unit}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PackagingEditor({
  variantId,
  materials,
}: {
  variantId: string;
  materials: InventoryItem[];
}) {
  const current = usePackaging(variantId);
  const save = useSavePackaging();
  const [rows, setRows] = useState<{ itemId: string; quantityPerUnit: string }[] | null>(null);
  const shown =
    rows ??
    current.data?.map((p) => ({
      itemId: p.itemId,
      quantityPerUnit: String(Number(p.quantityPerUnit)),
    })) ??
    [];
  const packagingMaterials = materials.filter(
    (m) => !['fragrance_oil', 'base', 'alcohol', 'fixative', 'additive'].includes(m.materialType),
  );
  if (current.isLoading) return <Spinner label="Loading packaging" />;
  const valid = shown.every(
    (r) => r.itemId && QTY.test(r.quantityPerUnit) && Number(r.quantityPerUnit) > 0,
  );

  return (
    <div className="space-y-2">
      {shown.map((r, i) => (
        <div key={i} className="flex gap-2">
          <Select
            aria-label={`Packaging item ${i + 1}`}
            value={r.itemId}
            onChange={(e) =>
              setRows(shown.map((x, j) => (j === i ? { ...x, itemId: e.target.value } : x)))
            }
          >
            <option value="">Choose…</option>
            {packagingMaterials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
          <Input
            aria-label={`Packaging item ${i + 1} per bottle`}
            inputMode="decimal"
            className="w-24"
            value={r.quantityPerUnit}
            onChange={(e) =>
              setRows(
                shown.map((x, j) => (j === i ? { ...x, quantityPerUnit: e.target.value } : x)),
              )
            }
          />
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setRows(shown.filter((_, j) => j !== i))}
          >
            Remove
          </Button>
        </div>
      ))}
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setRows([...shown, { itemId: '', quantityPerUnit: '1' }])}
        >
          Add packaging item
        </Button>
        {rows && (
          <Button
            size="sm"
            loading={save.isPending}
            disabled={!valid}
            onClick={() =>
              save.mutate({ variantId, items: shown }, { onSuccess: () => setRows(null) })
            }
          >
            Save packaging
          </Button>
        )}
      </div>
      {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
    </div>
  );
}

export function FormulaSection({
  perfume,
  canWrite,
}: {
  perfume: AdminPerfume;
  canWrite: boolean;
}) {
  const formulas = useFormulas(perfume.id);
  const capacity = useCapacity(perfume.id);
  const materials = useMaterials();
  const action = useFormulaAction();
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<'new' | string | null>(null);
  const active = formulas.data?.find((f) => f.status === 'active');
  const selectedId = selected ?? active?.id ?? formulas.data?.[0]?.id ?? null;
  const detail = useFormula(selectedId);
  const editingDetail = editing && editing !== 'new' ? detail.data : null;
  const materialList = materials.data?.data ?? [];

  return (
    <section
      aria-labelledby="formula-heading"
      className="space-y-6 border border-beige-300 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="formula-heading" className="text-xl">
          Formula <span className="text-xs text-charcoal-700">(confidential)</span>
        </h2>
        {canWrite && !editing && (
          <Button size="sm" variant="outline" onClick={() => setEditing('new')}>
            New version
          </Button>
        )}
      </div>

      {!active && (
        <Alert tone="warning">
          No active formula: orders for this perfume cannot be confirmed until one is activated.
        </Alert>
      )}

      {formulas.data && formulas.data.length > 0 && (
        <div role="tablist" aria-label="Formula versions" className="flex flex-wrap gap-2">
          {formulas.data.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={selectedId === f.id}
              onClick={() => {
                setSelected(f.id);
                setEditing(null);
              }}
              className={cn(
                'border px-3 py-1 text-xs',
                selectedId === f.id
                  ? 'border-charcoal-900 bg-charcoal-900 text-cream-50'
                  : 'border-beige-400',
              )}
            >
              v{f.versionNumber} · {f.status}
            </button>
          ))}
        </div>
      )}

      {editing ? (
        materials.isLoading ? (
          <Spinner label="Loading materials" />
        ) : (
          <FormulaEditor
            key={editing}
            perfumeId={perfume.id}
            formula={editingDetail ?? null}
            materials={materialList}
            onDone={(id) => {
              setEditing(null);
              if (id) setSelected(id);
            }}
          />
        )
      ) : (
        detail.data && (
          <div className="space-y-3">
            <FormulaView formula={detail.data} />
            {canWrite && (
              <div className="flex flex-wrap gap-2">
                {detail.data.status === 'draft' && (
                  <Button size="sm" variant="outline" onClick={() => setEditing(detail.data!.id)}>
                    Edit draft
                  </Button>
                )}
                {detail.data.status !== 'active' && detail.data.status !== 'archived' && (
                  <Button
                    size="sm"
                    loading={action.isPending}
                    onClick={() => action.mutate({ id: detail.data!.id, action: 'activate' })}
                  >
                    Make active
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    action.mutate(
                      { id: detail.data!.id, action: 'duplicate' },
                      { onSuccess: (f) => setSelected(f.id) },
                    )
                  }
                >
                  Duplicate
                </Button>
                {detail.data.status !== 'active' && detail.data.status !== 'archived' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => action.mutate({ id: detail.data!.id, action: 'archive' })}
                  >
                    Archive
                  </Button>
                )}
              </div>
            )}
            {action.isError && <Alert tone="error">{errorText(action.error)}</Alert>}
            {detail.data.status !== 'draft' && (
              <p className="text-xs text-charcoal-700">
                Active and past versions cannot be edited because confirmed orders depend on them.
                Duplicate to change.
              </p>
            )}
          </div>
        )
      )}

      {capacity.data && capacity.data.variants.length > 0 && (
        <div>
          <h3 className="mb-2 text-lg">Can be made from current stock</h3>
          <ul className="space-y-1 text-sm">
            {capacity.data.variants.map((v) => (
              <li key={v.variantId} className="flex justify-between">
                <span>
                  {formatMl(v.volumeMl)} · {v.label}
                </span>
                <span>
                  {v.units} bottle{v.units === 1 ? '' : 's'}
                  {v.limitingItem && (
                    <span className="text-xs text-charcoal-700">
                      {' '}
                      · limited by {v.limitingItem.name}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {canWrite && perfume.variants.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg">Packaging per bottle</h3>
          {perfume.variants.map((v) => (
            <div key={v.id} className="space-y-2">
              <p className="text-sm font-medium">
                {formatMl(v.volumeMl)} · {v.label}
              </p>
              <PackagingEditor variantId={v.id} materials={materialList} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
