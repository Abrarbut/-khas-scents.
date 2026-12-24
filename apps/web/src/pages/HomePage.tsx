import { Link } from 'react-router';
import { FlaskConical, PackageCheck, Sparkles } from 'lucide-react';
import { usePerfumes, useCategories } from '@/features/catalog/api';
import { ProductGrid, ProductGridSkeleton } from '@/features/catalog/ProductGrid';
import type { CatalogFilters } from '@/features/catalog/api';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { usePublicSettings } from '@/features/settings/useSettings';
import { whatsappLink } from '@/lib/whatsapp';

function Shelf({
  title,
  filters,
  viewAll,
}: {
  title: string;
  filters: CatalogFilters;
  viewAll: string;
}) {
  const { data, isLoading } = usePerfumes({ pageSize: 4, ...filters });
  // Hide a shelf rather than show an empty one (e.g. nothing featured yet).
  if (!isLoading && !data?.data.length) return null;
  const id = title.toLowerCase().replace(/\W+/g, '-');
  return (
    <section aria-labelledby={id} className="mx-auto max-w-6xl px-4 py-16">
      <div className="mb-8 flex items-end justify-between gap-4">
        <h2 id={id} className="text-3xl md:text-4xl">
          {title}
        </h2>
        <Link
          to={viewAll}
          className="text-sm uppercase tracking-[0.15em] underline-offset-4 hover:underline"
        >
          View all
        </Link>
      </div>
      {isLoading ? <ProductGridSkeleton count={4} /> : <ProductGrid perfumes={data!.data} />}
    </section>
  );
}

function Categories() {
  const { data } = useCategories();
  if (!data?.length) return null;
  return (
    <section aria-labelledby="categories-heading" className="bg-cream-100 py-16">
      <div className="mx-auto max-w-6xl px-4">
        <h2 id="categories-heading" className="mb-8 text-3xl md:text-4xl">
          Shop by category
        </h2>
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {data.map((c) => (
            <li key={c.id}>
              <Link
                to={`/shop?category=${c.slug}`}
                className="flex h-28 items-center justify-center border border-beige-300 bg-white px-4 text-center font-display text-xl transition-colors hover:border-gold-600 hover:text-gold-700"
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const PROMISES = [
  {
    icon: FlaskConical,
    title: 'Blended to order',
    text: 'Each bottle is made after you order, from selected oils.',
  },
  {
    icon: Sparkles,
    title: 'Any size you like',
    text: 'Choose the bottle size that suits you, not just one.',
  },
  {
    icon: PackageCheck,
    title: 'Checked before it ships',
    text: 'Every batch passes a quality check before packing.',
  },
];

function Promises() {
  return (
    <section aria-label="Why Khas Scents" className="border-y border-beige-300">
      <ul className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-3">
        {PROMISES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-4">
            <Icon aria-hidden className="size-6 shrink-0 text-gold-600" />
            <div>
              <h3 className="text-lg">{title}</h3>
              <p className="text-sm text-charcoal-700">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface Testimonial {
  id: string;
  authorName: string;
  quote: string;
  rating: number | null;
}

function Testimonials() {
  const { data } = useQuery({
    queryKey: ['testimonials'],
    queryFn: () => api.get<Testimonial[]>('/testimonials'),
    staleTime: 5 * 60_000,
  });
  if (!data?.length) return null;
  return (
    <section aria-labelledby="testimonials-heading" className="mx-auto max-w-6xl px-4 py-16">
      <h2 id="testimonials-heading" className="mb-8 text-center text-3xl md:text-4xl">
        What our customers say
      </h2>
      <ul className="grid gap-6 md:grid-cols-3">
        {data.slice(0, 6).map((t) => (
          <li key={t.id}>
            <figure className="h-full border border-beige-300 bg-white p-6">
              {t.rating && (
                <p className="mb-3 text-gold-600" aria-label={`${t.rating} out of 5 stars`}>
                  {'★'.repeat(t.rating)}
                  <span className="text-beige-300">{'★'.repeat(5 - t.rating)}</span>
                </p>
              )}
              <blockquote className="font-display text-lg leading-relaxed">“{t.quote}”</blockquote>
              <figcaption className="mt-4 text-sm text-charcoal-700">— {t.authorName}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}

function WhatsAppBand() {
  const { data } = usePublicSettings();
  const href = whatsappLink(
    data?.['contact.whatsapp'],
    'Hello Khas Scents! I would like help choosing a perfume.',
  );
  if (!href) return null;
  return (
    <section
      aria-labelledby="whatsapp-heading"
      className="bg-charcoal-900 py-16 text-center text-cream-50"
    >
      <h2 id="whatsapp-heading" className="text-3xl">
        Not sure which scent is yours?
      </h2>
      <p className="mx-auto mt-3 max-w-md text-cream-200">
        Tell us what you like and we will suggest a perfume.
      </p>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-8 inline-block border border-gold-500 px-8 py-3 text-sm uppercase tracking-[0.2em] transition-colors hover:bg-gold-600"
      >
        Ask us on WhatsApp
      </a>
    </section>
  );
}

/**
 * Homepage. Every section hides itself when it has nothing real to show;
 * testimonials come only from reviews staff enter (never invented).
 */
export function HomePage() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 py-24 text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-gold-600">Handcrafted in Pakistan</p>
        <h1 className="mt-4 text-5xl text-charcoal-900 md:text-7xl">
          The art of a signature scent
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-charcoal-700">
          Every Khas Scents perfume is blended to order from carefully selected oils.
        </p>
        <Link
          to="/shop"
          className="mt-10 inline-block bg-charcoal-900 px-8 py-3 text-sm uppercase tracking-[0.2em] text-cream-50 transition-colors hover:bg-gold-700"
        >
          Explore the collection
        </Link>
      </section>
      <Promises />
      <Shelf title="Featured" filters={{ featured: true }} viewAll="/shop?featured=true" />
      <Shelf title="New arrivals" filters={{ newArrival: true }} viewAll="/shop?newArrival=true" />
      <Categories />
      <Shelf title="Best sellers" filters={{ sort: 'popular' }} viewAll="/shop?sort=popular" />
      <Testimonials />
      <WhatsAppBand />
    </>
  );
}
