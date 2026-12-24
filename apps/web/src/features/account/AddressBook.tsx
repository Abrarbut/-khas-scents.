import { useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { AddressForm } from './AddressForm';
import { useAddresses, useDeleteAddress, useSaveAddress, type Address } from './api';

export function AddressBook() {
  const { data, isLoading, isError } = useAddresses();
  const save = useSaveAddress();
  const remove = useDeleteAddress();
  const [editing, setEditing] = useState<Address | 'new' | null>(null);

  if (isLoading) return <Spinner label="Loading addresses" />;
  if (isError) return <Alert tone="error">Could not load your addresses.</Alert>;

  if (editing) {
    return (
      <AddressForm
        initial={editing === 'new' ? undefined : editing}
        pending={save.isPending}
        error={save.error?.message}
        onCancel={() => setEditing(null)}
        onSubmit={(values) =>
          save.mutate(
            { ...values, id: editing === 'new' ? undefined : editing.id },
            { onSuccess: () => setEditing(null) },
          )
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {data?.length === 0 && <p className="text-sm text-charcoal-700">No saved addresses yet.</p>}
      <ul className="grid gap-4 sm:grid-cols-2">
        {data?.map((a) => (
          <li key={a.id} className="border border-beige-300 bg-cream-50 p-4 text-sm">
            <p className="font-medium">
              {a.label ?? a.recipientName}
              {a.isDefault && (
                <span className="ml-2 bg-gold-500/20 px-2 py-0.5 text-xs uppercase tracking-wider text-gold-700">
                  Default
                </span>
              )}
            </p>
            <p className="mt-2 text-charcoal-700">
              {a.recipientName} · {a.phone}
              <br />
              {a.line1}
              {a.line2 && <>, {a.line2}</>}
              <br />
              {a.city} {a.postalCode}
            </p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setEditing(a)}>
                Edit
              </Button>
              <Button
                size="sm"
                variant="ghost"
                loading={remove.isPending && remove.variables === a.id}
                onClick={() => {
                  if (window.confirm('Delete this address?')) remove.mutate(a.id);
                }}
              >
                Delete
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <Button variant="outline" onClick={() => setEditing('new')}>
        Add address
      </Button>
    </div>
  );
}
