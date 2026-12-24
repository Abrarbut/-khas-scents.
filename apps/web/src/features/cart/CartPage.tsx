import { Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { QuantityInput } from '@/components/ui/QuantityInput';
import { ProductImage } from '@/features/catalog/ProductImage';
import { formatMl, formatMoney } from '@/lib/format';
import { useCartStore } from '@/stores/cart';

export function CartPage() {
  const { lines, setQuantity, remove } = useCartStore();
  const navigate = useNavigate();
  // Display estimate only; the server computes the payable total at checkout.
  const estimate = lines.reduce((sum, l) => sum + Number(l.unitPrice) * l.quantity, 0);

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-4xl">Your cart is empty</h1>
        <p className="mt-4 text-charcoal-700">Discover a scent that feels like yours.</p>
        <Link
          to="/shop"
          className="mt-8 inline-block underline underline-offset-4 hover:text-gold-700"
        >
          Browse perfumes
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="mb-8 text-4xl">Your cart</h1>
      <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
        <ul className="divide-y divide-beige-300 border-y border-beige-300">
          {lines.map((l) => (
            <li key={l.variantId} className="flex gap-4 py-5">
              {/* Duplicate of the name link below: hidden from keyboard and screen readers. */}
              <Link
                to={`/perfumes/${l.perfumeSlug}`}
                className="w-20 shrink-0"
                tabIndex={-1}
                aria-hidden
              >
                <div className="aspect-[4/5] overflow-hidden bg-cream-200">
                  <ProductImage
                    image={
                      l.imageUrl
                        ? { id: l.variantId, url: l.imageUrl, altText: null, isPrimary: true }
                        : null
                    }
                    name={l.perfumeName}
                  />
                </div>
              </Link>
              <div className="flex flex-1 flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <Link
                    to={`/perfumes/${l.perfumeSlug}`}
                    className="font-display text-xl hover:text-gold-700"
                  >
                    {l.perfumeName}
                  </Link>
                  <p className="text-sm text-charcoal-700">
                    {formatMl(l.volumeMl)} · {l.variantLabel} · {formatMoney(l.unitPrice)}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <QuantityInput
                    value={l.quantity}
                    min={l.minOrderQty}
                    max={l.maxOrderQty}
                    onChange={(q) => setQuantity(l.variantId, q)}
                    label={`Quantity for ${l.perfumeName}`}
                  />
                  <span className="w-24 text-right font-medium">
                    {formatMoney(Number(l.unitPrice) * l.quantity)}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${l.perfumeName} ${formatMl(l.volumeMl)}`}
                    className="text-charcoal-700 hover:text-red-700"
                    onClick={() => remove(l.variantId)}
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <aside className="h-fit space-y-4 border border-beige-300 bg-cream-50 p-6">
          <h2 className="text-2xl">Summary</h2>
          <div className="flex justify-between text-sm">
            <span>Subtotal (estimate)</span>
            <span className="font-medium">{formatMoney(estimate)}</span>
          </div>
          <p className="text-xs text-charcoal-700">
            Delivery, coupons and the final total are confirmed at checkout.
          </p>
          <Button size="lg" className="w-full" onClick={() => navigate('/checkout')}>
            Proceed to checkout
          </Button>
          <Link to="/shop" className="block text-center text-sm underline underline-offset-4">
            Continue shopping
          </Link>
        </aside>
      </div>
    </div>
  );
}
