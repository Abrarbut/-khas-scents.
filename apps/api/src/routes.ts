import { Router } from 'express';
import { authenticate, authorize } from './middleware/authenticate.js';
import { rateLimits } from './middleware/rate-limit.js';
import { cartRouter } from './modules/cart/cart.routes.js';
import { customerOrdersRouter } from './modules/orders/customer-orders.routes.js';
import { accountRouter } from './modules/account/account.routes.js';
import { adminCatalogRouter } from './modules/catalog/catalog.admin.routes.js';
import { publicCatalogRouter } from './modules/catalog/catalog.public.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { adminOrdersRouter } from './modules/orders/admin-orders.routes.js';
import { productionRouter } from './modules/production/production.routes.js';
import { marketingRouter } from './modules/marketing/marketing.routes.js';
import { analyticsRouter } from './modules/analytics/analytics.routes.js';
import { expensesRouter } from './modules/finance/expenses.routes.js';
import { paymentWebhooksRouter } from './modules/payments/payments.webhooks.js';
import {
  adminTestimonialsRouter,
  publicTestimonialsRouter,
} from './modules/marketing/testimonials.js';
import { formulasRouter } from './modules/formulas/formulas.routes.js';
import { inventoryRouter } from './modules/inventory/inventory.routes.js';
import { adminSettingsRouter, publicSettingsRouter } from './modules/settings/settings.routes.js';
import { adminUsersRouter } from './modules/users/users.routes.js';

/** Mounts all `/api/v1` routes. Route groups get their own rate limits. */
export function apiRouter(): Router {
  const v1 = Router();
  v1.use('/health', healthRouter);

  // Public catalogue (no authentication)
  v1.use(publicCatalogRouter);
  v1.use('/settings', publicSettingsRouter);
  v1.use('/testimonials', rateLimits.public(), publicTestimonialsRouter);

  // Signed gateway callbacks (disabled until configured)
  v1.use('/webhooks', rateLimits.public(), paymentWebhooksRouter);

  // Customer routes
  v1.use('/me', rateLimits.public(), accountRouter);
  v1.use('/cart', rateLimits.public(), cartRouter);
  v1.use('/orders', rateLimits.public(), customerOrdersRouter);

  // Admin routes: authentication + staff access on the whole group.
  const admin = Router();
  admin.use(authenticate(), rateLimits.admin(), authorize('admin:access'));
  admin.use('/users', adminUsersRouter);
  admin.use(adminCatalogRouter);
  admin.use('/settings', adminSettingsRouter);
  admin.use(inventoryRouter);
  admin.use(formulasRouter);
  admin.use(marketingRouter);
  admin.use('/analytics', analyticsRouter);
  admin.use('/expenses', expensesRouter);
  admin.use('/testimonials', adminTestimonialsRouter);
  admin.use('/orders', adminOrdersRouter);
  admin.use('/production-batches', productionRouter);
  v1.use('/admin', admin);

  return v1;
}
