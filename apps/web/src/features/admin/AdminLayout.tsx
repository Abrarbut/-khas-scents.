import {
  Boxes,
  FlaskConical,
  Gauge,
  LogOut,
  Package,
  Receipt,
  Shapes,
  Settings,
  ShoppingBag,
  Store,
  Tag,
  Users,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { RequireStaff } from '@/features/auth/guards';
import { useAuth } from '@/features/auth/useAuth';
import { cn } from '@/lib/cn';

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  permission: string;
}

/** Navigation is filtered by permission for clarity only; the API enforces access. */
const NAV: NavItem[] = [
  { to: '/admin', label: 'Dashboard', icon: Gauge, permission: 'admin:access' },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag, permission: 'orders:read' },
  {
    to: '/admin/production',
    label: 'Production',
    icon: FlaskConical,
    permission: 'production:read',
  },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes, permission: 'inventory:read' },
  { to: '/admin/products', label: 'Products', icon: Package, permission: 'catalog:write' },
  {
    to: '/admin/promotions',
    label: 'Coupons & delivery',
    icon: Tag,
    permission: 'marketing:write',
  },
  { to: '/admin/catalog', label: 'Categories & sizes', icon: Shapes, permission: 'catalog:write' },
  { to: '/admin/users', label: 'Customers & team', icon: Users, permission: 'customers:read' },
  { to: '/admin/expenses', label: 'Expenses', icon: Receipt, permission: 'finance:read' },
  { to: '/admin/settings', label: 'Settings', icon: Settings, permission: 'settings:write' },
];

export function AdminLayout() {
  return (
    <RequireStaff>
      <AdminShell />
    </RequireStaff>
  );
}

function AdminShell() {
  const { me, can, signOut } = useAuth();
  return (
    <div className="flex min-h-dvh bg-cream-50 text-charcoal-900">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-beige-300 bg-cream-100 md:flex">
        <Link to="/admin" className="px-5 py-6 font-display text-xl tracking-[0.2em] text-gold-700">
          KHAS ADMIN
        </Link>
        <nav aria-label="Admin" className="flex-1 space-y-1 px-2">
          {NAV.filter((n) => can(n.permission)).map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/admin'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2 text-sm hover:bg-cream-200',
                  isActive && 'bg-charcoal-900 text-cream-50 hover:bg-charcoal-900',
                )
              }
            >
              <n.icon className="size-4" aria-hidden />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-2 border-t border-beige-300 p-4 text-xs">
          <p className="truncate text-charcoal-700">{me?.email}</p>
          <Link to="/" className="flex items-center gap-2 hover:text-gold-700">
            <Store className="size-3.5" aria-hidden /> View store
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex items-center gap-2 hover:text-gold-700"
          >
            <LogOut className="size-3.5" aria-hidden /> Sign out
          </button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <nav
          aria-label="Admin mobile"
          className="flex gap-1 overflow-x-auto border-b border-beige-300 bg-cream-100 p-2 md:hidden"
        >
          {NAV.filter((n) => can(n.permission)).map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/admin'}
              className={({ isActive }) =>
                cn(
                  'whitespace-nowrap px-3 py-1.5 text-sm',
                  isActive && 'bg-charcoal-900 text-cream-50',
                )
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
        <main id="main" className="flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function AdminPageHeader({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-3xl">{title}</h1>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
