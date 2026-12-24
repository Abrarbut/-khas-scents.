import { formatMoney } from '@/lib/format';
import type { PublicVariant } from './types';

export function PriceTag({ variant, from }: { variant?: PublicVariant; from?: string | null }) {
  if (!variant) {
    return from ? (
      <span className="text-sm">
        <span className="text-charcoal-700/70">From </span>
        {formatMoney(from)}
      </span>
    ) : null;
  }
  const discounted = variant.discountPrice != null && variant.discountPercent != null;
  return (
    <span className="flex items-baseline gap-2">
      <span className="text-lg font-medium">{formatMoney(variant.effectivePrice)}</span>
      {discounted && (
        <>
          <s className="text-sm text-charcoal-700/75">
            <span className="sr-only">Was </span>
            {formatMoney(variant.price)}
          </s>
          <span className="text-xs uppercase tracking-wider text-gold-700">
            -{variant.discountPercent}%
          </span>
        </>
      )}
    </span>
  );
}
