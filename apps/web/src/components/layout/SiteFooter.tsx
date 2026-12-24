export function SiteFooter() {
  return (
    <footer className="mt-24 bg-charcoal-900 text-cream-200">
      <div className="mx-auto max-w-6xl px-4 py-12 text-sm">
        <p className="font-display text-xl text-cream-50">Khas Scents</p>
        <p className="mt-2 text-cream-200/70">Handcrafted perfumes, made to order.</p>
        <p className="mt-8 text-xs text-cream-200/50">
          © {new Date().getFullYear()} Khas Scents. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
