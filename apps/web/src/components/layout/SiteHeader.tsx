import { Link, NavLink } from 'react-router';
import { cn } from '@/lib/cn';
import { AccountMenu } from './AccountMenu';
import { CartLink } from './CartLink';

const nav = [
  { to: '/shop', label: 'Shop' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export function SiteHeader() {
  return (
    <header className="border-b border-beige-300/60 bg-cream-100/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="font-display text-2xl tracking-wide text-charcoal-900">
          Khas <span className="text-gold-600">Scents</span>
        </Link>
        <nav aria-label="Main">
          <ul className="flex gap-6 text-sm uppercase tracking-[0.15em]">
            {nav.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    cn('transition-colors hover:text-gold-600', isActive && 'text-gold-600')
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-5">
          <AccountMenu />
          <CartLink />
        </div>
      </div>
    </header>
  );
}
