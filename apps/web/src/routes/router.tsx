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
import { AdminLayout } from '@/features/admin/AdminLayout';
import { DashboardPage } from '@/features/admin/dashboard/DashboardPage';
import { InventoryPage } from '@/features/admin/inventory/InventoryPage';
import { LedgerPage } from '@/features/admin/inventory/LedgerPage';
import { AdminOrderDetailPage } from '@/features/admin/orders/AdminOrderDetailPage';
import { AdminOrdersPage } from '@/features/admin/orders/AdminOrdersPage';
import { BatchDetailPage } from '@/features/admin/production/BatchDetailPage';
import { BatchesPage } from '@/features/admin/production/BatchesPage';
import { ProductEditPage } from '@/features/admin/products/ProductEditPage';
import { ProductsPage } from '@/features/admin/products/ProductsPage';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage } from '@/pages/NotFoundPage';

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
    path: 'admin',
    element: <AdminLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'orders', element: <AdminOrdersPage /> },
      { path: 'orders/:id', element: <AdminOrderDetailPage /> },
      { path: 'production', element: <BatchesPage /> },
      { path: 'production/:id', element: <BatchDetailPage /> },
      { path: 'inventory', element: <InventoryPage /> },
      { path: 'inventory/ledger', element: <LedgerPage /> },
      { path: 'products', element: <ProductsPage /> },
      { path: 'products/:id', element: <ProductEditPage /> },
    ],
  },
];

export const router = createBrowserRouter(routes);
