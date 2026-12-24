import { cn } from '@/lib/cn';

interface Props {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}

export function Pagination({ page, pageSize, total, onChange }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const window = [...new Set([1, page - 1, page, page + 1, pages])].filter(
    (p) => p >= 1 && p <= pages,
  );
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-1 text-sm">
      <button
        type="button"
        className="px-3 py-2 disabled:opacity-40"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </button>
      {window.map((p, i) => (
        <span key={p} className="flex items-center">
          {i > 0 && window[i - 1]! < p - 1 && <span className="px-1">…</span>}
          <button
            type="button"
            aria-current={p === page ? 'page' : undefined}
            className={cn(
              'min-w-9 px-3 py-2',
              p === page ? 'bg-charcoal-900 text-cream-50' : 'hover:bg-cream-200',
            )}
            onClick={() => onChange(p)}
          >
            {p}
          </button>
        </span>
      ))}
      <button
        type="button"
        className="px-3 py-2 disabled:opacity-40"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}
