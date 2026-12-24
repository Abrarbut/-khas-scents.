import { ShoppingBag } from 'lucide-react';
import { Link } from 'react-router';
import { cartCount, useCartStore } from '@/stores/cart';

export function CartLink() {
  const count = useCartStore((s) => cartCount(s.lines));
  return (
    <Link
      to="/cart"
      className="relative flex items-center hover:text-gold-600"
      aria-label={`Cart, ${count} items`}
    >
      <ShoppingBag aria-hidden className="size-5" />
      {count > 0 && (
        <span className="absolute -right-2 -top-2 flex size-4 items-center justify-center rounded-full bg-gold-600 text-[10px] text-cream-50">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </Link>
  );
}
