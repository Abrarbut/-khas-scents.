# Khas Scents — Implementation Plan

Checkboxes are ticked **only** when the phase's acceptance criteria pass
with evidence (tests run, build green). See `AI_HANDOVER.md` for the live
state.

---

## Phase 0 — Repository inspection and planning

- **Scope:** inspect repo, refine spec, write documentation set.
- **Tasks:**
  - [x] Inspect repository and git state (old unrelated project found; replaced per D-001)
  - [x] Write DECISIONS, ARCHITECTURE, DATABASE_SCHEMA
  - [x] Write IMPLEMENTATION_PLAN, TESTING, SECURITY, DEPLOYMENT,
        CONFIGURATION_GUIDE, API_DOCUMENTATION, CHANGELOG, AI_HANDOVER, README
- **Acceptance:** all Section 18 documents exist and reflect decisions.

## Phase 1 — Monorepo, tooling and database foundation

- **Depends on:** Phase 0
- **Tasks:**
  - [x] pnpm workspace, root scripts, TypeScript base config (strict)
  - [x] ESLint (flat config) + Prettier
  - [x] `packages/shared` with enums and Zod schemas
  - [x] `apps/api`: env validation, Express app, Helmet, CORS, body limits,
        Pino logging with request ids, error handler, `/api/v1/health`
  - [x] Drizzle setup, docker-compose Postgres (:5433), first migrations
  - [x] RLS deny-all migration, append-only ledger trigger
  - [x] Vitest + Supertest harness with a test database
  - [x] `apps/web`: Vite + React + Tailwind v4 skeleton
  - [ ] GitHub Actions CI: install, lint, typecheck, test, build (workflow written; first remote run pending)
- **Acceptance:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
  pass locally and in CI; health endpoint test passes; migrations apply
  to an empty database.

## Phase 2 — Authentication and authorization

- [x] JWT verification (JWKS / HS256) middleware
- [x] Profile bootstrap on first authenticated request
- [x] Roles, permission map, `authorize()` middleware
- [x] `GET/PATCH /me`, address CRUD
- [x] Owner-only role management endpoint; self-elevation impossible
- [x] Web: Supabase client, sign-in/up, Google OAuth, reset password, guards
- **Acceptance:** customers cannot reach admin APIs (tests); expired /
  forged tokens rejected; role grant restricted to owner.

## Phase 3 — Customer storefront

- [x] Public catalogue API: list (filters, sort, pagination), detail, categories, search
- [x] Homepage (hero, promises, featured, new arrivals, best sellers by delivered units, categories, WhatsApp), testimonials (staff-entered real reviews, `/testimonials`; hidden when none)
- [x] Catalogue page with filters; product detail with size selector and gallery
- [x] Floating WhatsApp button, product inquiry link
- **Acceptance:** only active, non-archived products/variants returned;
  DB-side pagination verified by tests.

## Phase 4 — Product, category and variant management

- [x] Admin CRUD perfumes (archive/restore, flags, optimistic locking)
- [x] Admin CRUD categories, size presets
- [x] Variants: custom ml sizes, price/discount, order limits
- [x] Image upload to Supabase Storage (type/size validation) — needs bucket + service key to run
- [x] Admin UI screens: products (details, sizes, images by URL), formula versions, packaging, capacity, coupons, delivery rules, store settings , categories and size presets, customers and team roles , image file upload (works once the Supabase Storage bucket and service key are set; otherwise explains and URL entry still works)
- **Acceptance:** custom 40 ml variant can be created and bought;
  archiving keeps order history intact.

## Phase 5 — Cart and checkout

- [x] Guest cart (Zustand + localStorage), server cart API; browser cart is mirrored to the server at checkout (`PUT /cart`) instead of merging on login
- [x] Pricing service (discounts, coupons), delivery rules (+ admin CRUD)
- [x] Idempotent `POST /orders` with snapshots; phone required
- [x] COD + bank transfer (reference / proof), COD pending limit
- [x] Checkout UI and confirmation page
- **Acceptance:** browser-sent prices ignored; retry with same key returns
  same order; historical totals unaffected by price change.

## Phase 6 — Order management

- [x] Status machine + history; customer-visible timeline
- [x] Admin order list/detail/filters; courier/tracking (API) — [ ] printable invoice, [ ] admin UI
- [x] Customer order history, detail, cancel (pending only) — [ ] reorder
- **Acceptance:** invalid transitions rejected (tests for every edge).

## Phase 7 — Chemical and raw-material inventory

- [x] Inventory items, suppliers, purchases (weighted average cost)
- [x] Ledger service `applyMovements`, manual adjustments with reason
- [x] Low-stock filter + dashboard list (API) — [ ] transaction history UI
- **Acceptance:** ledger is append-only; negative stock impossible
  (DB + service tests).

## Phase 8 — Formula engine and versioning

- [x] Formula CRUD with versions, duplicate, activate/archive (draft-only edits)
- [x] Scaling engine (per-bottle and per-batch) with unit validation
- [x] Packaging BOM per variant
- [x] Capacity estimate (with limiting material)
- **Acceptance:** spec tests A, B, E pass.

## Phase 9 — Reservations and production consumption

- [x] Confirm order → reserve atomically (pinned formula)
- [x] Cancel before production → release
- [x] Start production → issue + release reservation, idempotent
- **Acceptance:** spec tests C, D, F, G pass.

## Phase 10 — Production management

- [x] Batches per order item, QC records (pass/fail rework loop)
- [x] Completion with actual usage, wastage, returns reconciliation
- [x] Post-start cancellation reconciliation workflow (`POST /admin/production-batches/:id/close-cancelled`: reusable materials return to stock, the rest is wastage)
- **Acceptance:** spec test H passes.

## Phase 11 — Sales and financial analytics

- [x] Dashboard metrics API with date filters, period presets/date range UI and daily bar chart
- [x] Cost of goods from issue snapshots; estimated gross profit — [x] expenses (`/admin/expenses`, subtracted into an estimated operating profit)
- [x] CSV export (orders, filter-aware, costs only with `finance:read`, spreadsheet-formula safe)
- [x] Printable invoice / packing slip (admin) and customer "Order again"
- **Acceptance:** figures match seeded fixtures; revenue ≠ profit labels.

## Phase 12 — Notifications and integrations

- [x] Email provider abstraction + transactional outbox (order confirmation, status, admin alert)
- [ ] WhatsApp click-to-chat; Business API boundary (disabled)
- [x] Payment provider boundary + webhook signature verification skeleton (`POST /webhooks/payments`, 404 until `PAYMENT_WEBHOOK_SECRET`; records events only)
- **Acceptance:** notifications recorded; failures do not break orders.

## Phase 13 — Security, performance and accessibility hardening

- [x] Rate limit review (D-023: in-memory for one instance; user-keyed checkout/admin; `TRUST_PROXY` to set at deploy) — [ ] Redis store when scaling out
- [x] Dependency audit (prod: clean; dev: 1 moderate esbuild via drizzle-kit, dev-server only), CORS exposed-headers fix — [ ] upload validation review
- [x] Accessibility pass (contrast measured against tokens: faded text ≥75%, small gold text gold-700; field descriptions; labelled action columns; duplicate links out of tab order) — [ ] screen-reader run on a real device
- [x] Query/index review (migration 0004: wastage/QC by batch, batches by status+completed_at; others already covered)
- [x] Split vendor chunks (app 24 kB gzip + react 99 / supabase 57 / vendor 63 kB, cached across deploys; admin lazy-loaded)

## Phase 14 — Full testing and deployment

- [ ] Playwright E2E flow (spec §19.4)
- [ ] Deploy API (Render/Railway), web (Cloudflare Pages), Supabase prod
- [ ] Production smoke tests; final acceptance checklist (spec §23)
