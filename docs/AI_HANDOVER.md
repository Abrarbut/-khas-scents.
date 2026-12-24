# Khas Scents — AI Agent Handover

## Last Updated

2026-12-25 03:57 PKT (overnight autonomous session)

## Current Project Status

The backend is functionally complete for the core business flow:
catalogue → cart → idempotent checkout → admin confirmation (material
reservation with pinned formula) → production (issue, reconciliation,
QC) → dispatch → delivery, plus inventory, formulas, coupons, delivery
rules, analytics and email notifications (outbox). The customer
storefront covers browsing, auth, account, cart, checkout and order
tracking. The admin web UI now covers every back-office flow (see below).
What remains is owner configuration (credentials, real business data),
Playwright E2E and deployment.

## Current Phase

Phase 13 hardening / Phase 14 deployment preparation.

## Completed Features

- Phases 0–2: tooling, schema, RLS, auth (Supabase JWT), roles/permissions.
- Phase 3: public catalogue API + storefront (shop, product, filters, WhatsApp).
- Phase 4: admin catalogue API (perfumes, variants, images, categories, size presets).
- Phase 5: server cart (`PUT /cart` mirror), pricing, coupons, delivery
  rules (+ admin CRUD), idempotent `POST /orders`, COD limit, bank transfer
  proof; web checkout + confirmation.
- Phase 6: status machine with history, admin order list/detail/transition/
  notes/payment; customer order history, detail, cancel.
- Phase 7: inventory items, suppliers, purchases (weighted average cost),
  adjustments, ledger (`applyMovements`: row locks in id order, all-or-
  nothing, shortfall report, idempotency keys).
- Phase 8: formulas (versions, draft-only edits, activate, duplicate,
  archive), scaling engine, packaging BOM, requirements, capacity.
- Phase 9: reserve on confirm, release on cancel, idempotent issue on start.
- Phase 10: batches with frozen formula snapshot, finish with actual usage
  and wastage (returns/extra issue per rework round), QC pass/fail loop.
- Phase 11: `GET /admin/analytics/summary` (finance figures gated).
- Phase 12: email templates, log/Resend providers, transactional outbox
  with `SKIP LOCKED` dispatcher and retries.
- Admin web UI (lazy-loaded at `/admin`, nav filtered by permission):
  dashboard (incl. expenses and estimated operating profit), orders
  (filters, CSV export, detail with transitions/shortfalls, payment, notes,
  printable invoice), production batches (finish, QC, close-out of
  cancelled batches), inventory (items, purchases, adjustments, ledger),
  products (details, sizes/prices, images by URL or upload, formula
  versions editor, packaging, capacity), categories and size presets,
  promotions (coupons, delivery rules, customer reviews), expenses,
  customers and team roles, store settings (contact, payments, bank).
- Customer: "Order again" (`GET /orders/:id/reorder`), real homepage
  (featured, new arrivals, best sellers by delivered units, categories,
  reviews, WhatsApp) where each section hides when empty.
- Hardening: CSV formula-injection guard, CORS exposed headers, payment
  webhook signature boundary (disabled), production indexes (0004),
  dependency audit, WCAG AA contrast fixes, field descriptions, admin
  table accessibility, vendor chunk splitting.
- Dates are Pakistan business days everywhere (D-026); dashboard period
  presets and date range.
- Optional material expiry dates (set on create; red when expired, amber within 30 days).
- Low-stock email to `ADMIN_NOTIFICATION_EMAIL` when an item crosses its
  threshold (once per crossing, via the outbox).

## Work In Progress

None mid-edit.

## Next Recommended Task

1. With the owner: create the Supabase project and fill `.env` files
   (see "Needs the Owner"), then run through the whole flow once by hand.
2. Playwright E2E for the spec §19.4 flow (browsers need downloading).
3. Deploy (API on Render/Railway, web on Cloudflare Pages, Supabase prod),
   set `TRUST_PROXY`, `CORS_ORIGINS`, `FRONTEND_URL`, run migrations.
4. Nice to have: sales charts, per-perfume/category analytics filters, Redis rate-limit
   store if scaled out.

## Pending Tasks

See `docs/IMPLEMENTATION_PLAN.md` (unchecked items): GitHub CI first run,
WhatsApp Business API boundary, accessibility pass on the storefront,
vendor chunks, Redis store, Playwright E2E, deployment, smoke tests.

## Needs the Owner (skipped — require credentials or decisions)

- **Supabase project**: URL, anon key, JWT secret / JWKS, service-role key
  (server only) and a `product-images` storage bucket. Without them sign-in
  and image upload cannot run outside tests.
- **Google OAuth** client for Supabase.
- **Email**: `EMAIL_PROVIDER=resend`, `EMAIL_API_KEY`, verified `EMAIL_FROM`,
  `ADMIN_NOTIFICATION_EMAIL`. Default `log` provider only logs.
- **GitHub CI**: confirm the first remote run is green (no `gh` CLI or API
  access was available). Local CI simulation in a fresh clone passed.
- **Repository name** looks like a typo: `Abrarbut/-khas-scents.` (leading
  dash, trailing dot). Rename on GitHub, then update the remote.
- **Business assumptions to confirm** (DECISIONS.md D-014 … D-020): bank
  transfer needs proof; everything made to order; delivery by city +
  default + free threshold; weighted-average costing; cannot confirm when
  stock is short; role list; admin-managed testimonials.
- Real bank account details, contact numbers, prices, formulas and
  customer reviews must be entered by the client in admin — none were
  invented. Expense categories are suggestions only (free text allowed).
- **Payment gateway** choice (JazzCash / Easypaisa / card): needed before
  `PAYMENT_WEBHOOK_SECRET` and an adapter (D-024).

## Known Bugs and Risks

- Cancelling an order **after** production started cancels open batches;
  staff then close each batch (`close-cancelled`) to return reusable
  materials. Until they do, issued materials stay out of stock.
- The notification dispatcher runs in-process (every 15 s). With several
  API instances it is safe (`SKIP LOCKED`) but each instance polls.
- Rate limiting uses the in-memory store (D-023); fine for one instance.
- `pnpm audit`: production deps clean; one moderate dev-only advisory
  (esbuild ≤0.24 via drizzle-kit → @esbuild-kit). It affects esbuild's
  dev server, which this project does not use. Re-check when drizzle-kit
  updates.
- Orders CSV is capped at 10,000 rows (`X-Export-Truncated`).
- Every new table needs RLS; `tests/database-security.test.ts` guards it.

## Architecture Decisions

See `docs/DECISIONS.md` (D-001 … D-026). Notable implementation choices
this session:

- Requirements are rounded **up** to 4 decimals when reserving (`qtyCeil`)
  so stock is never under-reserved.
- Reconciliation after a failed QC compares against the previous round's
  actual usage (keys `batch:<id>:reconcile:<round>:<item>`).
- Coupons referenced by any order cannot be deleted or renamed.
- Bank transfer account details are a public setting (customers need them).

## Database Migration Status

| Migration                    | Applied (local dev/test) |
| ---------------------------- | ------------------------ |
| 0000_extensions              | yes                      |
| 0001_initial_schema          | yes                      |
| 0002_security_rls_and_ledger | yes                      |
| 0003_notification_attempts   | yes                      |
| 0004_production_indexes      | yes                      |

## Tests Executed (2026-12-25, ~03:57 PKT)

`pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (each
package), `pnpm build`, `vite preview` smoke of the built web app.

## Tests Passing

shared 39 · api 187 in 30 files (unit + integration against Postgres,
incl. spec scenarios A–H for reservation, shortfall, concurrency,
cancellation, pinned formula, idempotent issue, reconciliation/QC,
invalid transitions) · web 72 in 18 files.

## Tests Failing

None.

## Build Status

`pnpm build` passes (2026-12-25 03:57). Web: app chunk 24 kB gzip plus
vendor chunks react 99 kB, supabase 57 kB, vendor 63 kB (gzip); admin
pages are separate lazy chunks. Built output served and checked with
`vite preview`.

## Deployment Status

Not deployed.

## Important Warnings

- Postgres for this project is on port **5433** (`khas_dev`, `khas_test`);
  5432 belongs to another local project.
- Node 24; TypeScript pinned to 6.0.x (typescript-eslint support).
- `apps/api/.env` / `.env.test` are local only (gitignored).
- Express 5: `req.query` is read-only — use `req.valid` from `validate()`.
- When editing files with scripted find/replace, assert the match: a
  silent no-op caused one bug this session (caught by tests).

## Instructions for Next Agent

Read README → PROJECT_SPECIFICATION → this file → IMPLEMENTATION_PLAN →
API_DOCUMENTATION, inspect `git log`, then continue from "Next Recommended
Task". Run prettier, lint, typecheck and tests before every push.
