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

- [ ] Public catalogue API: list (filters, sort, pagination), detail, categories, search
- [ ] Homepage (hero, featured, new arrivals, best sellers, categories, testimonials, WhatsApp)
- [ ] Catalogue page with filters; product detail with size selector and gallery
- [ ] Floating WhatsApp button, product inquiry link
- **Acceptance:** only active, non-archived products/variants returned;
  DB-side pagination verified by tests.

## Phase 4 — Product, category and variant management

- [ ] Admin CRUD perfumes (archive/restore, flags, optimistic locking)
- [ ] Admin CRUD categories, size presets
- [ ] Variants: custom ml sizes, price/discount, order limits
- [ ] Image upload to Supabase Storage (type/size validation)
- [ ] Admin UI screens
- **Acceptance:** custom 40 ml variant can be created and bought;
  archiving keeps order history intact.

## Phase 5 — Cart and checkout

- [ ] Guest cart (Zustand + localStorage), server cart API, merge on login
- [ ] Pricing service (discounts, coupons), delivery rules
- [ ] Idempotent `POST /orders` with snapshots; phone required
- [ ] COD + bank transfer (reference / proof), COD pending limit
- [ ] Checkout UI and confirmation page
- **Acceptance:** browser-sent prices ignored; retry with same key returns
  same order; historical totals unaffected by price change.

## Phase 6 — Order management

- [ ] Status machine + history; customer-visible timeline
- [ ] Admin order list/detail/filters; courier/tracking; invoice (printable)
- [ ] Customer order history, detail, cancel (pending only), reorder
- **Acceptance:** invalid transitions rejected (tests for every edge).

## Phase 7 — Chemical and raw-material inventory

- [ ] Inventory items, suppliers, purchases (weighted average cost)
- [ ] Ledger service `applyMovement`, manual adjustments with reason
- [ ] Low-stock alerts; transaction history UI
- **Acceptance:** ledger is append-only; negative stock impossible
  (DB + service tests).

## Phase 8 — Formula engine and versioning

- [ ] Formula CRUD with versions, duplicate, activate/deactivate
- [ ] Scaling engine (per-bottle and per-batch) with unit validation
- [ ] Packaging BOM per variant
- [ ] Capacity estimate
- **Acceptance:** spec tests A, B, E pass.

## Phase 9 — Reservations and production consumption

- [ ] Confirm order → reserve atomically (pinned formula)
- [ ] Cancel before production → release
- [ ] Start production → issue + release reservation, idempotent
- **Acceptance:** spec tests C, D, F, G pass.

## Phase 10 — Production management

- [ ] Batches per order item, QC records, packaging status
- [ ] Completion with actual usage, wastage, returns reconciliation
- [ ] Post-start cancellation reconciliation workflow
- **Acceptance:** spec test H passes.

## Phase 11 — Sales and financial analytics

- [ ] Dashboard metrics, charts (Recharts), date filters
- [ ] Cost of goods from issue snapshots; expenses; estimated gross profit
- [ ] CSV export
- **Acceptance:** figures match seeded fixtures; revenue ≠ profit labels.

## Phase 12 — Notifications and integrations

- [ ] Email provider abstraction (order confirmation, status, admin alert)
- [ ] WhatsApp click-to-chat; Business API boundary (disabled)
- [ ] Payment provider boundary + webhook signature verification skeleton
- **Acceptance:** notifications recorded; failures do not break orders.

## Phase 13 — Security, performance and accessibility hardening

- [ ] Rate limit tuning, Redis store option, trusted proxy
- [ ] Dependency audit, headers review, upload validation review
- [ ] Accessibility pass (keyboard, focus, contrast, labels)
- [ ] Query/index review

## Phase 14 — Full testing and deployment

- [ ] Playwright E2E flow (spec §19.4)
- [ ] Deploy API (Render/Railway), web (Cloudflare Pages), Supabase prod
- [ ] Production smoke tests; final acceptance checklist (spec §23)
