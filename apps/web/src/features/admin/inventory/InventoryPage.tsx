import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { MATERIAL_TYPES, UNITS, type MaterialType, type Unit } from '@khas/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/features/auth/useAuth';
import { ApiClientError } from '@/lib/api';
import { formatDate, formatMoney } from '@/lib/format';
import { AdminPageHeader } from '../AdminLayout';
import {
  useAdjustStock,
  useCreateItem,
  useInventory,
  useRecordPurchase,
  useSuppliers,
  type InventoryItem,
} from './api';
import { localDay, localDaysAgo } from '@/lib/dates';

const QTY = /^-?\d{1,10}(\.\d{1,4})?$/;
const label = (s: string) => s.replace(/_/g, ' ');
const today = () => localDay();
const errorText = (e: unknown) =>
  e instanceof ApiClientError ? e.message : 'Something went wrong.';

type Panel =
  | { kind: 'new' }
  | { kind: 'purchase'; item: InventoryItem }
  | { kind: 'adjust'; item: InventoryItem }
  | null;

/** Expiry label: red when expired, amber within 30 days (local calendar dates). */
function ExpiryNote({ date }: { date: string | null }) {
  if (!date) return null;
  const today = localDay();
  const soon = localDaysAgo(-30);
  if (date < today)
    return <span className="ml-2 font-medium text-red-800">Expired {formatDate(date)}</span>;
  if (date <= soon) return <span className="ml-2 text-amber-800">Expires {formatDate(date)}</span>;
  return <span className="ml-2">Expires {formatDate(date)}</span>;
}

function NewItemForm({ onDone }: { onDone: () => void }) {
  const create = useCreateItem();
  const [v, setV] = useState({
    sku: '',
    name: '',
    materialType: 'fragrance_oil' as MaterialType,
    unit: 'ml' as Unit,
    minStockThreshold: '0',
    expiryDate: '',
  });
  return (
    <form
      className="grid gap-3 sm:grid-cols-6"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate({ ...v, expiryDate: v.expiryDate || null }, { onSuccess: onDone });
      }}
    >
      <Field label="SKU" required>
        <Input value={v.sku} onChange={(e) => setV({ ...v, sku: e.target.value })} />
      </Field>
      <Field label="Name" required>
        <Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
      </Field>
      <Field label="Type">
        <Select
          value={v.materialType}
          onChange={(e) => setV({ ...v, materialType: e.target.value as MaterialType })}
        >
          {MATERIAL_TYPES.map((t) => (
            <option key={t} value={t}>
              {label(t)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Unit" hint="Cannot change later">
        <Select value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value as Unit })}>
          {UNITS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Low-stock threshold">
        <Input
          inputMode="decimal"
          value={v.minStockThreshold}
          onChange={(e) => setV({ ...v, minStockThreshold: e.target.value })}
        />
      </Field>
      <Field label="Expiry date" hint="Optional">
        <Input
          type="date"
          value={v.expiryDate}
          onChange={(e) => setV({ ...v, expiryDate: e.target.value })}
        />
      </Field>
      {create.isError && (
        <Alert tone="error" className="sm:col-span-6">
          {errorText(create.error)}
        </Alert>
      )}
      <div className="flex gap-2 sm:col-span-6">
        <Button type="submit" loading={create.isPending}>
          Add material
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Close
        </Button>
      </div>
      <p className="text-xs text-charcoal-700 sm:col-span-5">
        New materials start at zero. Add stock by recording a purchase.
      </p>
    </form>
  );
}

function PurchaseForm({ item, onDone }: { item: InventoryItem; onDone: () => void }) {
  const record = useRecordPurchase();
  const suppliers = useSuppliers();
  const [supplierId, setSupplierId] = useState('');
  const [reference, setReference] = useState('');
  const [date, setDate] = useState(today());
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState<Unit>(item.unit);
  const [unitCost, setUnitCost] = useState('');
  const sameDimension = UNITS.filter((u) => dimension(u) === dimension(item.unit));
  const valid =
    QTY.test(quantity) && Number(quantity) > 0 && QTY.test(unitCost) && Number(unitCost) >= 0;

  return (
    <form
      className="grid gap-3 sm:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        record.mutate(
          {
            supplierId: supplierId || null,
            reference: reference.trim() || null,
            purchaseDate: date,
            items: [{ itemId: item.id, quantity, unit, unitCost }],
          },
          { onSuccess: onDone },
        );
      }}
    >
      <p className="font-medium sm:col-span-3">Record purchase — {item.name}</p>
      <Field label="Quantity" required>
        <Input inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
      </Field>
      <Field label="Unit">
        <Select value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
          {sameDimension.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={`Cost per ${unit} (Rs.)`} required>
        <Input inputMode="decimal" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />
      </Field>
      <Field label="Supplier">
        <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
          <option value="">—</option>
          {suppliers.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Invoice / reference">
        <Input value={reference} onChange={(e) => setReference(e.target.value)} />
      </Field>
      <Field label="Purchase date" required>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      {valid && (
        <p className="text-sm sm:col-span-3">
          Total: {formatMoney(Number(quantity) * Number(unitCost))}
        </p>
      )}
      {record.isError && (
        <Alert tone="error" className="sm:col-span-3">
          {errorText(record.error)}
        </Alert>
      )}
      <div className="flex gap-2 sm:col-span-3">
        <Button type="submit" loading={record.isPending} disabled={!valid}>
          Save purchase
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function AdjustForm({ item, onDone }: { item: InventoryItem; onDone: () => void }) {
  const adjust = useAdjustStock();
  const [type, setType] = useState<'adjustment' | 'correction' | 'wastage'>('adjustment');
  const [change, setChange] = useState('');
  const [reason, setReason] = useState('');
  const valid =
    QTY.test(change) &&
    Number(change) !== 0 &&
    reason.trim().length >= 5 &&
    (type !== 'wastage' || Number(change) < 0);
  return (
    <form
      className="grid gap-3 sm:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        adjust.mutate(
          { itemId: item.id, type, quantityChange: change, reason: reason.trim() },
          { onSuccess: onDone },
        );
      }}
    >
      <p className="font-medium sm:col-span-3">
        Adjust stock — {item.name} (now {Number(item.physicalQty)} {item.unit})
      </p>
      <Field label="Type">
        <Select value={type} onChange={(e) => setType(e.target.value as typeof type)}>
          <option value="adjustment">Adjustment</option>
          <option value="correction">Correction</option>
          <option value="wastage">Wastage</option>
        </Select>
      </Field>
      <Field label={`Change (${item.unit})`} hint="Negative to reduce, e.g. -12.5" required>
        <Input inputMode="decimal" value={change} onChange={(e) => setChange(e.target.value)} />
      </Field>
      <Field label="Reason" hint="Required for every manual change" required>
        <Input value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      {adjust.isError && (
        <Alert tone="error" className="sm:col-span-3">
          {errorText(adjust.error)}
        </Alert>
      )}
      <div className="flex gap-2 sm:col-span-3">
        <Button type="submit" loading={adjust.isPending} disabled={!valid}>
          Save adjustment
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function dimension(u: Unit) {
  return u === 'ml' || u === 'l' ? 'volume' : u === 'g' || u === 'kg' ? 'mass' : 'count';
}

export function InventoryPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const [panel, setPanel] = useState<Panel>(null);
  const q = {
    page: 1,
    search: params.get('search') ?? undefined,
    lowStock: params.get('lowStock') === 'true',
    materialType: params.get('materialType') ?? undefined,
  };
  const { data, isLoading, isError } = useInventory(q);
  const canWrite = can('inventory:write');
  const showCost = can('finance:read');

  return (
    <div className="space-y-6">
      <AdminPageHeader title="Inventory">
        <Link
          to="/admin/inventory/ledger"
          className="inline-flex h-10 items-center border border-charcoal-900 px-4 text-sm"
        >
          Stock history
        </Link>
        {canWrite && <Button onClick={() => setPanel({ kind: 'new' })}>Add material</Button>}
      </AdminPageHeader>

      {panel && (
        <div className="border border-gold-500 bg-white p-4">
          {panel.kind === 'new' && <NewItemForm onDone={() => setPanel(null)} />}
          {panel.kind === 'purchase' && (
            <PurchaseForm item={panel.item} onDone={() => setPanel(null)} />
          )}
          {panel.kind === 'adjust' && (
            <AdjustForm item={panel.item} onDone={() => setPanel(null)} />
          )}
        </div>
      )}

      <form
        role="search"
        className="flex flex-wrap gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const next = new URLSearchParams(params);
          if (search.trim()) next.set('search', search.trim());
          else next.delete('search');
          setParams(next);
        }}
      >
        <Input
          aria-label="Search materials"
          placeholder="Name or SKU"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <Select
          aria-label="Material type"
          className="max-w-48"
          value={q.materialType ?? ''}
          onChange={(e) => {
            const next = new URLSearchParams(params);
            if (e.target.value) next.set('materialType', e.target.value);
            else next.delete('materialType');
            setParams(next);
          }}
        >
          <option value="">All types</option>
          {MATERIAL_TYPES.map((t) => (
            <option key={t} value={t}>
              {label(t)}
            </option>
          ))}
        </Select>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={q.lowStock}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              if (e.target.checked) next.set('lowStock', 'true');
              else next.delete('lowStock');
              setParams(next);
            }}
            className="accent-gold-600"
          />
          Low stock only
        </label>
      </form>

      {isLoading && <Spinner label="Loading inventory" />}
      {isError && <Alert tone="error">Could not load inventory.</Alert>}
      {data && (
        <div className="overflow-x-auto border border-beige-300 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-cream-100 text-xs uppercase tracking-wider text-charcoal-700">
              <tr>
                <th className="p-3">Material</th>
                <th className="p-3 text-right">Physical</th>
                <th className="p-3 text-right">Reserved</th>
                <th className="p-3 text-right">Available</th>
                {showCost && <th className="p-3 text-right">Avg cost</th>}
                {canWrite && <th className="p-3" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-beige-200">
              {data.data.map((i) => (
                <tr key={i.id} className={i.isLowStock ? 'bg-red-50/50' : undefined}>
                  <td className="p-3">
                    <Link
                      to={`/admin/inventory/ledger?itemId=${i.id}`}
                      className="font-medium hover:text-gold-700"
                    >
                      {i.name}
                    </Link>
                    <p className="text-xs text-charcoal-700">
                      {i.sku} · {label(i.materialType)}
                      {i.isLowStock && <span className="ml-2 text-red-800">Low stock</span>}
                      <ExpiryNote date={i.expiryDate} />
                    </p>
                  </td>
                  <td className="p-3 text-right">
                    {Number(i.physicalQty)} {i.unit}
                  </td>
                  <td className="p-3 text-right">{Number(i.reservedQty)}</td>
                  <td className="p-3 text-right font-medium">{Number(i.availableQty)}</td>
                  {showCost && (
                    <td className="p-3 text-right">
                      {i.avgUnitCost ? `Rs. ${Number(i.avgUnitCost)}/${i.unit}` : '—'}
                    </td>
                  )}
                  {canWrite && (
                    <td className="space-x-2 whitespace-nowrap p-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setPanel({ kind: 'purchase', item: i })}
                      >
                        Purchase
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setPanel({ kind: 'adjust', item: i })}
                      >
                        Adjust
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
              {data.data.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-charcoal-700">
                    No materials found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
