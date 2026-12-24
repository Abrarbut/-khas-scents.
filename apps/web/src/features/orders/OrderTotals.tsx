import { formatMoney } from '@/lib/format';

interface Props {
  subtotal: string;
  discountTotal: string;
  deliveryCharge: string;
  grandTotal: string;
  couponCode?: string | null;
  /** Shown while the delivery city is not known yet. */
  deliveryPending?: boolean;
}

export function OrderTotals({
  subtotal,
  discountTotal,
  deliveryCharge,
  grandTotal,
  couponCode,
  deliveryPending,
}: Props) {
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between">
        <dt>Subtotal</dt>
        <dd>{formatMoney(subtotal)}</dd>
      </div>
      {Number(discountTotal) > 0 && (
        <div className="flex justify-between text-emerald-800">
          <dt>Discount{couponCode ? ` (${couponCode})` : ''}</dt>
          <dd>− {formatMoney(discountTotal)}</dd>
        </div>
      )}
      <div className="flex justify-between">
        <dt>Delivery</dt>
        <dd>
          {deliveryPending
            ? 'Calculated at checkout'
            : Number(deliveryCharge) > 0
              ? formatMoney(deliveryCharge)
              : 'Free'}
        </dd>
      </div>
      <div className="flex justify-between border-t border-beige-300 pt-3 font-display text-xl">
        <dt>Total</dt>
        <dd>{formatMoney(grandTotal)}</dd>
      </div>
    </dl>
  );
}
