import { ORDER_STATUS_LABELS, type OrderStatus } from '@khas/shared';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';

/** The customer-facing journey (spec §4.9). */
const JOURNEY: OrderStatus[] = [
  'pending',
  'confirmed',
  'in_production',
  'quality_check',
  'packaging',
  'ready_for_dispatch',
  'shipped',
  'delivered',
];

export function OrderTimeline({
  status,
  timeline,
}: {
  status: OrderStatus;
  timeline: { status: OrderStatus; at: string }[];
}) {
  if (status === 'cancelled') {
    const at = timeline.find((t) => t.status === 'cancelled')?.at;
    return (
      <p className="border border-red-300 bg-red-50 p-4 text-sm text-red-900">
        This order was cancelled{at ? ` on ${formatDate(at)}` : ''}.
      </p>
    );
  }
  const reached = JOURNEY.indexOf(status);
  return (
    <ol className="space-y-0" aria-label="Order progress">
      {JOURNEY.map((s, i) => {
        const done = i <= reached;
        const at = [...timeline].reverse().find((t) => t.status === s)?.at;
        return (
          <li key={s} className="flex gap-3" aria-current={i === reached ? 'step' : undefined}>
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full border text-xs',
                  done
                    ? 'border-gold-600 bg-gold-500 text-charcoal-900'
                    : 'border-beige-400 bg-cream-50 text-charcoal-700/50',
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : i + 1}
              </span>
              {i < JOURNEY.length - 1 && (
                <span
                  className={cn('w-px flex-1 min-h-5', done ? 'bg-gold-500' : 'bg-beige-300')}
                />
              )}
            </div>
            <div className="pb-4">
              <p className={cn('text-sm', done ? 'font-medium' : 'text-charcoal-700/60')}>
                {ORDER_STATUS_LABELS[s]}
              </p>
              {done && at && <p className="text-xs text-charcoal-700">{formatDate(at, true)}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
