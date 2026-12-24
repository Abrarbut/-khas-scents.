import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <section className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-4xl">Page not found</h1>
      <p className="mt-4 text-charcoal-700">The page you are looking for does not exist.</p>
      <Link to="/" className="mt-8 inline-block underline underline-offset-4 hover:text-gold-600">
        Back to home
      </Link>
    </section>
  );
}
