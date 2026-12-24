const pkr = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2, minimumFractionDigits: 0 });

/** "Rs. 1,250" — amounts arrive from the API as decimal strings. */
export function formatMoney(amount: string | number | null | undefined, currency = 'PKR'): string {
  if (amount == null || amount === '') return '—';
  const n = Number(amount);
  if (!Number.isFinite(n)) return '—';
  const prefix = currency === 'PKR' ? 'Rs.' : currency;
  return `${prefix} ${pkr.format(n)}`;
}

/** "50ml", "15.5ml" — strips trailing zeros from "50.00". */
export function formatMl(volume: string | number): string {
  return `${Number(volume)}ml`;
}

export function formatDate(iso: string | Date, withTime = false): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return d.toLocaleString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}
