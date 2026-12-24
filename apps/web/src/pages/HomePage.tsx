import { Link } from 'react-router';

/** Placeholder homepage; the full editorial homepage is built in Phase 3. */
export function HomePage() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-24 text-center">
      <p className="text-xs uppercase tracking-[0.3em] text-gold-600">Handcrafted in Pakistan</p>
      <h1 className="mt-4 text-5xl text-charcoal-900 md:text-7xl">The art of a signature scent</h1>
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
  );
}
