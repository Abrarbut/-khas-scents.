import { ProductCard } from './ProductCard';
import type { PerfumeSummary } from './types';

export function ProductGrid({ perfumes }: { perfumes: PerfumeSummary[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
      {perfumes.map((p) => (
        <li key={p.id}>
          <ProductCard perfume={p} />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul aria-hidden className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="animate-pulse">
          <div className="aspect-[4/5] bg-cream-200" />
          <div className="mt-4 h-4 w-2/3 bg-cream-200" />
          <div className="mt-2 h-3 w-1/3 bg-cream-200" />
        </li>
      ))}
    </ul>
  );
}
