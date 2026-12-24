import { Link } from 'react-router';
import { formatMl } from '@/lib/format';
import { PriceTag } from './PriceTag';
import { ProductImage } from './ProductImage';
import type { PerfumeSummary } from './types';

export function ProductCard({ perfume }: { perfume: PerfumeSummary }) {
  const sizes = perfume.variants.map((v) => formatMl(v.volumeMl));
  return (
    <article className="group">
      <Link to={`/perfumes/${perfume.slug}`} className="block">
        <div className="relative aspect-[4/5] overflow-hidden bg-cream-200">
          <ProductImage
            image={perfume.image}
            name={perfume.name}
            className="transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute left-3 top-3 flex flex-col gap-1">
            {perfume.isNewArrival && (
              <span className="bg-cream-50/90 px-2 py-0.5 text-[10px] uppercase tracking-[0.2em]">
                New
              </span>
            )}
            {perfume.hasDiscount && (
              <span className="bg-charcoal-900 px-2 py-0.5 text-[10px] uppercase tracking-[0.2em] text-cream-50">
                Offer
              </span>
            )}
          </div>
        </div>
        <div className="mt-4 space-y-1">
          {perfume.fragranceFamily && (
            <p className="text-[11px] uppercase tracking-[0.2em] text-gold-700">
              {perfume.fragranceFamily}
            </p>
          )}
          <h3 className="text-xl leading-tight group-hover:text-gold-700">{perfume.name}</h3>
          <PriceTag from={perfume.priceFrom} />
          <p className="text-xs text-charcoal-700/70">{sizes.join(' · ')}</p>
        </div>
      </Link>
    </article>
  );
}
