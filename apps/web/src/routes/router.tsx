import type { ComponentType } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { StorefrontLayout } from '@/components/layout/StorefrontLayout';
import { CartPage } from '@/features/cart/CartPage';
import { CheckoutPage } from '@/features/checkout/CheckoutPage';
import { OrderDetailPage } from '@/features/orders/OrderDetailPage';
import { OrdersPage } from '@/features/orders/OrdersPage';
import { ProductPage } from '@/features/catalog/pages/ProductPage';
import { ShopPage } from '@/features/catalog/pages/ShopPage';
import { AccountPage } from '@/features/account/AccountPage';
import { RequireAuth } from '@/features/auth/guards';
import { AuthCallbackPage } from '@/features/auth/pages/AuthCallbackPage';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { SignInPage } from '@/features/auth/pages/SignInPage';
import { SignUpPage } from '@/features/auth/pages/SignUpPage';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage } from '@/pages/NotFoundPage';

/** Lazy route helper: loads a module and uses one of its named exports as the page. */
function page<M extends Record<string, unknown>>(load: () => Promise<M>, name: keyof M) {
  return async () => ({ Component: (await load())[name] as ComponentType });
}

export const routes: RouteObject[] = [
  {
    element: <StorefrontLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'shop', element: <ShopPage /> },
      { path: 'perfumes/:slug', element: <ProductPage /> },
      { path: 'cart', element: <CartPage /> },
      { path: 'sign-in', element: <SignInPage /> },
      { path: 'sign-up', element: <SignUpPage /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'reset-password', element: <ResetPasswordPage /> },
      { path: 'auth/callback', element: <AuthCallbackPage /> },
      {
        path: 'account',
        element: (
          <RequireAuth>
            <AccountPage />
          </RequireAuth>
        ),
      },
      {
        path: 'checkout',
        element: (
          <RequireAuth>
            <CheckoutPage />
          </RequireAuth>
        ),
      },
      {
        path: 'account/orders',
        element: (
          <RequireAuth>
            <OrdersPage />
          </RequireAuth>
        ),
      },
      {
        path: 'account/orders/:id',
        element: (
          <RequireAuth>
            <OrderDetailPage />
          </RequireAuth>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    // The admin area is code-split so customers never download it.
    path: 'admin',
    lazy: async () => ({ Component: (await import('@/features/admin/AdminLayout')).AdminLayout }),
    children: [
      {
        index: true,
        lazy: page(() => import('@/features/admin/dashboard/DashboardPage'), 'DashboardPage'),
      },
      {
        path: 'orders',
        lazy: page(() => import('@/features/admin/orders/AdminOrdersPage'), 'AdminOrdersPage'),
      },
      {
        path: 'orders/:id',
        lazy: page(
          () => import('@/features/admin/orders/AdminOrderDetailPage'),
          'AdminOrderDetailPage',
        ),
      },
      {
        path: 'orders/:id/invoice',
        lazy: page(() => import('@/features/admin/orders/InvoicePage'), 'InvoicePage'),
      },
      {
        path: 'production',
        lazy: page(() => import('@/features/admin/production/BatchesPage'), 'BatchesPage'),
      },
      {
        path: 'production/:id',
        lazy: page(() => import('@/features/admin/production/BatchDetailPage'), 'BatchDetailPage'),
      },
      {
        path: 'inventory',
        lazy: page(() => import('@/features/admin/inventory/InventoryPage'), 'InventoryPage'),
      },
      {
        path: 'inventory/ledger',
        lazy: page(() => import('@/features/admin/inventory/LedgerPage'), 'LedgerPage'),
      },
      {
        path: 'products',
        lazy: page(() => import('@/features/admin/products/ProductsPage'), 'ProductsPage'),
      },
      {
        path: 'products/:id',
        lazy: page(() => import('@/features/admin/products/ProductEditPage'), 'ProductEditPage'),
      },
      {
        path: 'promotions',
        lazy: page(() => import('@/features/admin/settings/PromotionsPage'), 'PromotionsPage'),
      },
      {
        path: 'settings',
        lazy: page(() => import('@/features/admin/settings/SettingsPage'), 'SettingsPage'),
      },
      {
        path: 'expenses',
        lazy: page(() => import('@/features/admin/finance/ExpensesPage'), 'ExpensesPage'),
      },
      {
        path: 'catalog',
        lazy: page(() => import('@/features/admin/catalog/CatalogSetupPage'), 'CatalogSetupPage'),
      },
      { path: 'users', lazy: page(() => import('@/features/admin/users/UsersPage'), 'UsersPage') },
    ],
  },
];

export const router = createBrowserRouter(routes);
