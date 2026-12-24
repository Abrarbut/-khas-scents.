import { ORDER_STATUS_LABELS, type OrderStatus } from '@khas/shared';
import { cn } from '@/lib/cn';

const tones: Record<OrderStatus, string> = {
  pending: 'bg-amber-50 text-amber-900 border-amber-300',
  confirmed: 'bg-cream-100 text-charcoal-900 border-beige-400',
  in_production: 'bg-cream-100 text-charcoal-900 border-gold-500',
  quality_check: 'bg-cream-100 text-charcoal-900 border-gold-500',
  packaging: 'bg-cream-100 text-charcoal-900 border-gold-500',
  ready_for_dispatch: 'bg-cream-100 text-charcoal-900 border-gold-600',
  shipped: 'bg-sky-50 text-sky-900 border-sky-300',
  delivered: 'bg-emerald-50 text-emerald-900 border-emerald-300',
  cancelled: 'bg-red-50 text-red-900 border-red-300',
};

export function OrderStatusBadge({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center border px-2 py-0.5 text-xs font-medium uppercase tracking-wider',
        tones[status],
        className,
      )}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
