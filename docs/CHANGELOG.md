# Changelog

## 2026-12-25 — Admin UI, back-office extras and hardening

- **Admin web UI:** dashboard, orders (filters, CSV export, transitions,
  payment, notes, printable invoice), production batches (finish, QC,
  close-out after cancellation), inventory and ledger, products (details,
  sizes, images by URL or upload, formula versions, packaging, capacity),
  categories and size presets, promotions (coupons, delivery, reviews),
  expenses, customers and team roles, store settings incl. bank details.
  Admin area is lazy-loaded.
- **Features:** customer "Order again"; homepage sections (featured, new,
  best sellers, categories, reviews, WhatsApp); operating expenses with an
  estimated operating profit; testimonials API; cancelled batch close-out
  (returns to stock, rest as wastage); best sellers ranked by delivered
  units; disabled-by-default signed payment webhook boundary.
- **Database:** `0004_production_indexes`.
- **API changes:** `GET /orders/:id/reorder`, `GET /admin/orders/export.csv`,
  `POST /admin/production-batches/:id/close-cancelled`, `/admin/expenses`,
  `/testimonials`, `/admin/testimonials`, `POST /webhooks/payments`;
  analytics `finance.expenses` and `finance.estimatedOperatingProfit`.
- **Fixes:** CORS now exposes `Idempotent-Replayed`, `X-Export-Truncated`
  and `Content-Disposition` to the web origin; CSV material cost uses the
  same issued-quantity fallback as analytics; admin tables scroll on
  phones and label their action columns; customer payment-proof links
  show their domain with a verification warning.
- **Later the same night:** Pakistan business-day date filters (D-026)
  and dashboard period presets; low-stock admin email alerts; WCAG AA
  contrast fixes; vendor chunk splitting; field description fix;
  optional material expiry dates with expired/expiring warnings.
- **Tests executed:** shared 39, api 187, web 72 — all passing; lint,
  typecheck, format and `pnpm build` clean.
- **Known limitations:** Supabase, Google OAuth, storage and email need
  owner credentials; no online gateway yet; Playwright E2E and deployment
  pending.

## 2026-12-25 — Phases 2–12: commerce, inventory, formulas, production

- **Features:** Supabase JWT auth with roles/permissions and owner-only
  role management; public catalogue and storefront; admin catalogue;
  server cart, pricing, coupons, delivery rules; idempotent checkout with
  immutable order snapshots, COD limit and bank-transfer proof; customer
  order history/cancel; admin order management with guarded transitions;
  chemical inventory with immutable ledger, weighted-average purchases and
  adjustments; versioned formulas with scaling, packaging BOM and
  capacity; reservation on confirmation, idempotent issue at production
  start, reconciliation and QC; analytics summary; email outbox.
- **Web:** auth pages, account, shop, product, cart, checkout, order
  history and detail.
- **Database:** `0003_notification_attempts`.
- **API changes:** see `API_DOCUMENTATION.md` (cart, orders, admin orders,
  inventory, formulas, production, marketing, analytics).
- **Fixes found by tests:** re-finishing a batch after failed QC no longer
  resets earlier reconciliation; deleting a coupon used on any order now
  returns 409 instead of 500; unavailable cart lines are reported before
  "cart empty".
- **Tests executed:** shared 35, api 163, web 45 — all passing; lint,
  typecheck and format clean.
- **Known limitations (at the time):** admin web UI not built yet;
  post-production cancellation needed a manual stock adjustment; credentials-dependent
  features (Supabase, Google OAuth, storage, email) untested end-to-end.

## 2026-12-25 — Phase 1: monorepo and database foundation

- **Features:** pnpm monorepo (`apps/api`, `apps/web`, `packages/shared`);
  Express 5 API with env validation, Helmet, strict CORS, 100 kB body
  limit, Pino request logging with request ids, central error handler,
  rate-limit middleware, `GET /api/v1/health`; React 19 + Vite + Tailwind v4
  web skeleton with brand tokens, layout, typed API client.
- **Database:** migrations `0000_extensions`, `0001_initial_schema`
  (38 tables), `0002_security_rls_and_ledger` (deny-all RLS on every table,
  append-only triggers on `inventory_transactions`, `admin_activity_logs`,
  `order_items`).
- **API changes:** `GET /api/v1/health`.
- **Tests executed:** `pnpm test` → shared 8/8, web 8/8, api 18/18 passing;
  `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm build` clean.
- **Known limitations:** CI workflow not yet run on GitHub; auth (Phase 2)
  not implemented.

## 2026-12-25 — Phase 0: planning and documentation

- **Features:** none (planning only).
- **Docs:** decision log, architecture, database schema, implementation
  plan, testing, security, deployment, configuration guide, API
  conventions, AI handover, README.
- **Repository:** previous unrelated project replaced (D-001); old history
  kept locally on `vendrly-archive`.
- **Database:** none yet.
- **Tests:** none yet.
- **Known limitations:** business assumptions D-014 … D-020 await client
  confirmation.
