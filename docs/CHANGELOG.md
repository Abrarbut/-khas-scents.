# Changelog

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
- **Known limitations:** admin web UI not built yet; post-production
  cancellation needs a manual stock adjustment; credentials-dependent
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
