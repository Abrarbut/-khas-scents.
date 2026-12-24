import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input, Textarea } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/features/auth/useAuth';
import { ApiClientError } from '@/lib/api';
import { formatDate, formatMl, formatMoney } from '@/lib/format';
import { AdminPageHeader } from '../AdminLayout';
import {
  useBatch,
  useCloseCancelled,
  useFinishBatch,
  useQualityCheck,
  type BatchDetail,
} from './api';
import { BATCH_LABELS } from './BatchesPage';

const QTY = /^\d{1,10}(\.\d{1,4})?$/;

function FinishForm({ batch }: { batch: BatchDetail }) {
  const finish = useFinishBatch(batch.id);
  // Pre-filled with what has been taken from stock so far; edit only what differs.
  const [actuals, setActuals] = useState(() =>
    Object.fromEntries(
      batch.materials.map((m) => [m.itemId, Number(m.actualQty ?? m.issuedQty).toString()]),
    ),
  );
  const [wastage, setWastage] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const invalid =
    Object.values(actuals).some((v) => !QTY.test(v)) ||
    Object.values(wastage).some((v) => v !== '' && !QTY.test(v));

  const submit = () =>
    finish.mutate({
      actuals: batch.materials
        .filter((m) => Number(actuals[m.itemId]) !== Number(m.actualQty ?? m.issuedQty))
        .map((m) => ({ itemId: m.itemId, actualQty: actuals[m.itemId]! })),
      wastage: Object.entries(wastage)
        .filter(([, q]) => Number(q) > 0)
        .map(([itemId, quantity]) => ({ itemId, quantity })),
      notes: notes.trim() || null,
    });

  return (
    <section
      aria-labelledby="finish-heading"
      className="space-y-4 border border-beige-300 bg-white p-4"
    >
      <h2 id="finish-heading" className="text-xl">
        Finish production
      </h2>
      <p className="text-sm text-charcoal-700">
        Record what was actually used. Leftovers go back to stock; anything above what was issued is
        taken from stock.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-charcoal-700">
            <tr>
              <th className="py-1">Material</th>
              <th className="py-1">Issued</th>
              <th className="py-1">Actually used</th>
              <th className="py-1">Of which wasted</th>
            </tr>
          </thead>
          <tbody>
            {batch.materials.map((m) => (
              <tr key={m.itemId} className="border-t border-beige-200">
                <td className="py-2">{m.itemName}</td>
                <td className="py-2">
                  {Number(m.issuedQty)} {m.unit}
                </td>
                <td className="py-2 pr-2">
                  <Input
                    aria-label={`${m.itemName} actually used (${m.unit})`}
                    inputMode="decimal"
                    value={actuals[m.itemId] ?? ''}
                    onChange={(e) => setActuals((a) => ({ ...a, [m.itemId]: e.target.value }))}
                  />
                </td>
                <td className="py-2">
                  <Input
                    aria-label={`${m.itemName} wasted (${m.unit})`}
                    inputMode="decimal"
                    placeholder="0"
                    value={wastage[m.itemId] ?? ''}
                    onChange={(e) => setWastage((w) => ({ ...w, [m.itemId]: e.target.value }))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Field label="Notes (optional)">
        <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      {finish.isError && (
        <Alert tone="error">
          {finish.error instanceof ApiClientError && finish.error.code === 'INSUFFICIENT_STOCK'
            ? 'Not enough stock to cover the extra material used. Record a purchase or adjustment first.'
            : finish.error.message}
        </Alert>
      )}
      <Button loading={finish.isPending} disabled={invalid} onClick={submit}>
        Send to quality check
      </Button>
    </section>
  );
}

function CloseCancelledForm({ batch }: { batch: BatchDetail }) {
  const close = useCloseCancelled(batch.id);
  const [returns, setReturns] = useState<Record<string, string>>({});
  const invalid = batch.materials.some((m) => {
    const v = returns[m.itemId];
    return (
      v !== undefined &&
      v !== '' &&
      (!QTY.test(v) || Number(v) > Number(m.actualQty ?? m.issuedQty))
    );
  });
  return (
    <section
      aria-labelledby="close-heading"
      className="space-y-4 border border-red-300 bg-white p-4"
    >
      <h2 id="close-heading" className="text-xl">
        Close cancelled batch
      </h2>
      <p className="text-sm text-charcoal-700">
        The order was cancelled after materials were issued. Enter what can go back to stock; the
        rest is recorded as wastage.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-charcoal-700">
            <tr>
              <th className="py-1">Material</th>
              <th className="py-1">Taken from stock</th>
              <th className="py-1">Return to stock</th>
            </tr>
          </thead>
          <tbody>
            {batch.materials.map((m) => (
              <tr key={m.itemId} className="border-t border-beige-200">
                <td className="py-2">{m.itemName}</td>
                <td className="py-2">
                  {Number(m.actualQty ?? m.issuedQty)} {m.unit}
                </td>
                <td className="py-2">
                  <Input
                    aria-label={`${m.itemName} returned (${m.unit})`}
                    inputMode="decimal"
                    placeholder="0"
                    value={returns[m.itemId] ?? ''}
                    onChange={(e) => setReturns((r) => ({ ...r, [m.itemId]: e.target.value }))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {close.isError && <Alert tone="error">{close.error.message}</Alert>}
      <Button
        loading={close.isPending}
        disabled={invalid}
        onClick={() =>
          close.mutate({
            returns: Object.entries(returns)
              .filter(([, q]) => Number(q) > 0)
              .map(([itemId, quantity]) => ({ itemId, quantity })),
          })
        }
      >
        Close batch
      </Button>
    </section>
  );
}

function QualityForm({ batch }: { batch: BatchDetail }) {
  const qc = useQualityCheck(batch.id);
  const [notes, setNotes] = useState('');
  return (
    <section
      aria-labelledby="qc-heading"
      className="space-y-4 border border-beige-300 bg-white p-4"
    >
      <h2 id="qc-heading" className="text-xl">
        Quality check
      </h2>
      <Field label="Notes" hint="Required when the batch fails">
        <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      {qc.isError && <Alert tone="error">{qc.error.message}</Alert>}
      <div className="flex gap-2">
        <Button
          loading={qc.isPending}
          onClick={() => qc.mutate({ result: 'pass', notes: notes.trim() || null })}
        >
          Pass
        </Button>
        <Button
          variant="danger"
          disabled={notes.trim().length < 3}
          loading={qc.isPending}
          onClick={() => qc.mutate({ result: 'fail', notes: notes.trim() })}
        >
          Fail — back to production
        </Button>
      </div>
    </section>
  );
}

export function BatchDetailPage() {
  const { id = '' } = useParams();
  const { can } = useAuth();
  const { data: batch, isLoading, isError } = useBatch(id);
  if (isLoading) return <Spinner label="Loading batch" />;
  if (isError || !batch) return <Alert tone="error">Batch not found.</Alert>;
  const canWrite = can('production:write');

  return (
    <div className="space-y-6">
      <Link to="/admin/production" className="text-sm underline underline-offset-4">
        ← All batches
      </Link>
      <AdminPageHeader title={`Batch ${batch.batchNumber}`}>
        <span className="text-sm uppercase tracking-wider">{BATCH_LABELS[batch.status]}</span>
      </AdminPageHeader>
      <p className="-mt-4 text-sm text-charcoal-700">
        {batch.bottleCount} × {formatMl(batch.bottleVolumeMl)} ({formatMl(batch.finishedQtyMl)}{' '}
        total)
        {batch.formulaSnapshot ? ` · formula version ${batch.formulaSnapshot.versionNumber}` : ''}
        {' · '}
        <Link to={`/admin/orders/${batch.orderId}`} className="underline">
          view order
        </Link>
      </p>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {canWrite && batch.status === 'in_production' && (
            <FinishForm key={batch.qualityChecks.length} batch={batch} />
          )}
          {canWrite && batch.status === 'quality_check' && <QualityForm batch={batch} />}
          {canWrite && batch.status === 'cancelled' && !batch.completedAt && (
            <CloseCancelledForm batch={batch} />
          )}

          <section aria-labelledby="mat-heading" className="border border-beige-300 bg-white p-4">
            <h2 id="mat-heading" className="mb-3 text-xl">
              Materials
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-charcoal-700">
                  <tr>
                    <th className="py-1">Material</th>
                    <th className="py-1 text-right">Planned</th>
                    <th className="py-1 text-right">Issued</th>
                    <th className="py-1 text-right">Actual</th>
                    {batch.materialCost !== undefined && <th className="py-1 text-right">Cost</th>}
                  </tr>
                </thead>
                <tbody>
                  {batch.materials.map((m) => (
                    <tr key={m.id} className="border-t border-beige-200">
                      <td className="py-1">
                        {m.itemName} <span className="text-xs text-charcoal-700">{m.sku}</span>
                      </td>
                      <td className="py-1 text-right">{Number(m.plannedQty)}</td>
                      <td className="py-1 text-right">{Number(m.issuedQty)}</td>
                      <td className="py-1 text-right">
                        {m.actualQty ? Number(m.actualQty) : '—'} {m.unit}
                      </td>
                      {m.cost !== undefined && (
                        <td className="py-1 text-right">{formatMoney(m.cost)}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {batch.materialCost !== undefined && (
              <p className="mt-3 text-right text-sm">
                Material cost:{' '}
                <span className="font-medium">{formatMoney(batch.materialCost)}</span>
              </p>
            )}
          </section>
        </div>

        <div className="space-y-6">
          {batch.formulaSnapshot && (
            <section
              aria-labelledby="formula-heading"
              className="border border-beige-300 bg-white p-4 text-sm"
            >
              <h2 id="formula-heading" className="mb-2 text-xl">
                Formula used
              </h2>
              <p className="mb-2 text-xs text-charcoal-700">
                Per {Number(batch.formulaSnapshot.referenceOutputQty)}{' '}
                {batch.formulaSnapshot.referenceOutputUnit} (frozen at start)
              </p>
              <ul className="space-y-1">
                {batch.formulaSnapshot.lines.map((l) => (
                  <li key={l.itemId} className="flex justify-between">
                    <span>{l.itemName}</span>
                    <span>
                      {Number(l.quantity)} {l.unit}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section
            aria-labelledby="qc-hist-heading"
            className="border border-beige-300 bg-white p-4 text-sm"
          >
            <h2 id="qc-hist-heading" className="mb-2 text-xl">
              Quality checks
            </h2>
            {batch.qualityChecks.length === 0 ? (
              <p className="text-charcoal-700">None yet.</p>
            ) : (
              <ol className="space-y-2">
                {batch.qualityChecks.map((q) => (
                  <li key={q.id}>
                    <span className={q.result === 'pass' ? 'text-emerald-800' : 'text-red-800'}>
                      {q.result.toUpperCase()}
                    </span>{' '}
                    <span className="text-xs text-charcoal-700">
                      {formatDate(q.checkedAt, true)}
                      {q.checkedByEmail ? ` · ${q.checkedByEmail}` : ''}
                    </span>
                    {q.notes && <p className="text-charcoal-700">{q.notes}</p>}
                  </li>
                ))}
              </ol>
            )}
          </section>
          {batch.wastage.length > 0 && (
            <section
              aria-labelledby="waste-heading"
              className="border border-beige-300 bg-white p-4 text-sm"
            >
              <h2 id="waste-heading" className="mb-2 text-xl">
                Wastage
              </h2>
              <ul className="space-y-1">
                {batch.wastage.map((w) => (
                  <li key={w.id}>
                    {batch.materials.find((m) => m.itemId === w.itemId)?.itemName}:{' '}
                    {Number(w.quantity)}
                    {w.reason ? ` — ${w.reason}` : ''}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
