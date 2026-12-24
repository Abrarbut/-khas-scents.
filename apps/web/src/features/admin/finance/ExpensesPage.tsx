import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { EXPENSE_CATEGORIES } from '@khas/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/features/auth/useAuth';
import { ApiClientError } from '@/lib/api';
import { formatDate, formatMoney } from '@/lib/format';
import { AdminPageHeader } from '../AdminLayout';
import { useDeleteExpense, useExpenses, useSaveExpense } from './api';
import { localDay } from '@/lib/dates';

const MONEY = /^\d{1,10}(\.\d{1,2})?$/;
const today = () => localDay();
const blank = () => ({ category: '', amount: '', incurredOn: today(), description: '' });

function ExpenseForm() {
  const save = useSaveExpense();
  const [v, setV] = useState(blank);
  const valid =
    v.category.trim().length >= 2 && MONEY.test(v.amount) && Number(v.amount) > 0 && v.incurredOn;
  return (
    <form
      className="grid items-end gap-3 border border-beige-300 bg-white p-4 sm:grid-cols-5"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(
          {
            category: v.category.trim(),
            amount: v.amount,
            incurredOn: v.incurredOn,
            description: v.description.trim() || null,
          },
          { onSuccess: () => setV(blank()) },
        );
      }}
    >
      <Field label="Category">
        <Input
          list="expense-categories"
          value={v.category}
          onChange={(e) => setV({ ...v, category: e.target.value })}
        />
      </Field>
      <datalist id="expense-categories">
        {EXPENSE_CATEGORIES.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <Field label="Amount (Rs.)">
        <Input
          inputMode="decimal"
          value={v.amount}
          onChange={(e) => setV({ ...v, amount: e.target.value })}
        />
      </Field>
      <Field label="Date">
        <Input
          type="date"
          value={v.incurredOn}
          onChange={(e) => setV({ ...v, incurredOn: e.target.value })}
        />
      </Field>
      <Field label="Note">
        <Input
          value={v.description}
          onChange={(e) => setV({ ...v, description: e.target.value })}
        />
      </Field>
      <Button type="submit" disabled={!valid} loading={save.isPending}>
        Add expense
      </Button>
      {save.isError && (
        <Alert tone="error" className="sm:col-span-5">
          {save.error instanceof ApiClientError
            ? save.error.message
            : 'Could not save the expense.'}
        </Alert>
      )}
    </form>
  );
}

export function ExpensesPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const filters = {
    page: Math.max(1, Number(params.get('page')) || 1),
    from: params.get('from') ?? undefined,
    to: params.get('to') ?? undefined,
  };
  const { data, isLoading, isError } = useExpenses(filters);
  const remove = useDeleteExpense();
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next);
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader title="Expenses" />
      <p className="text-sm text-charcoal-700">
        Running costs such as rent, salaries and marketing. They are subtracted from gross margin
        for the dashboard&apos;s estimated operating profit. Material purchases are tracked in
        inventory, not here.
      </p>
      {can('finance:write') && <ExpenseForm />}
      <div className="flex flex-wrap items-end gap-3">
        <Field label="From">
          <Input
            type="date"
            value={filters.from ?? ''}
            onChange={(e) => set('from', e.target.value)}
          />
        </Field>
        <Field label="To">
          <Input type="date" value={filters.to ?? ''} onChange={(e) => set('to', e.target.value)} />
        </Field>
      </div>
      {isLoading && <Spinner label="Loading expenses" />}
      {isError && <Alert tone="error">Could not load expenses.</Alert>}
      {data && (
        <>
          <section aria-label="Expense totals" className="flex flex-wrap gap-4 text-sm">
            <p>
              <span className="text-charcoal-700">Total</span>{' '}
              <span className="text-lg font-medium">{formatMoney(data.summary.total)}</span>
            </p>
            {data.summary.byCategory.map((c) => (
              <p key={c.category} className="border-l border-beige-300 pl-4">
                <span className="text-charcoal-700">{c.category}</span> {formatMoney(c.total)}
              </p>
            ))}
          </section>
          {data.data.length === 0 ? (
            <p className="text-sm text-charcoal-700">No expenses recorded for this period.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full bg-white text-left text-sm">
                <thead className="text-xs uppercase text-charcoal-700">
                  <tr>
                    <th className="p-2">Date</th>
                    <th className="p-2">Category</th>
                    <th className="p-2">Note</th>
                    <th className="p-2 text-right">Amount</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((x) => (
                    <tr key={x.id} className="border-t border-beige-200">
                      <td className="p-2">{formatDate(x.incurredOn)}</td>
                      <td className="p-2">{x.category}</td>
                      <td className="p-2">{x.description}</td>
                      <td className="p-2 text-right">{formatMoney(x.amount)}</td>
                      <td className="p-2 text-right">
                        {can('finance:write') && (
                          <Button size="sm" variant="ghost" onClick={() => remove.mutate(x.id)}>
                            Delete
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination
            page={filters.page}
            pageSize={data.meta.pageSize}
            total={data.meta.total}
            onChange={(p) => set('page', String(p))}
          />
        </>
      )}
    </div>
  );
}
