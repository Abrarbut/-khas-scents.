# Khas Scents — AI Agent Handover

## Last Updated

2026-12-25 (overnight autonomous session)

## Current Project Status

The backend is functionally complete for the core business flow:
catalogue → cart → idempotent checkout → admin confirmation (material
reservation with pinned formula) → production (issue, reconciliation,
QC) → dispatch → delivery, plus inventory, formulas, coupons, delivery
rules, analytics and email notifications (outbox). The customer
storefront covers browsing, auth, account, cart, checkout and order
tracking. **The admin web UI is the main missing piece.**

## Current Phase

Admin dashboard web UI (spans Phases 4, 6, 7, 8, 10, 11 UI items).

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

## Work In Progress

None mid-edit. Next is the admin UI.

## Next Recommended Task

1. `apps/web/src/features/admin/AdminLayout.tsx` (sidebar by permission,
   `RequireStaff`), route `/admin`.
2. Dashboard page from `/admin/analytics/summary`.
3. Orders list + detail with transition buttons from `allowedTransitions`,
   showing `INSUFFICIENT_STOCK` shortfalls clearly.
4. Production batches (finish form, QC), inventory (list, purchase,
   adjustment, ledger), formulas editor, products CRUD, coupons, settings.

## Pending Tasks

See `docs/IMPLEMENTATION_PLAN.md` (unchecked items), notably: admin UI,
printable invoice, reorder, expenses, CSV export, post-start cancellation
workflow, homepage sections review, Playwright E2E, deployment.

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
- Real bank account details, contact numbers, prices and formulas must be
  entered by the client in admin settings — none were invented.

## Known Bugs and Risks

- Cancelling an order **after** production started cancels open batches
  but does not return issued materials automatically; use an inventory
  adjustment (`return_to_stock` via adjustment) until a workflow exists.
- The notification dispatcher runs in-process (every 15 s). With several
  API instances it is safe (`SKIP LOCKED`) but each instance polls.
- Rate limiting uses the in-memory store unless Redis is configured.
- Every new table needs RLS; `tests/database-security.test.ts` guards it.

## Architecture Decisions

See `docs/DECISIONS.md` (D-001 … D-022). Notable implementation choices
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

## Tests Executed (2026-12-25, ~03:00 PKT)

`pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`.

## Tests Passing

shared 35 · api 163 (unit + integration against Postgres, incl. spec
scenarios A–H for reservation, shortfall, concurrency, cancellation,
pinned formula, idempotent issue, reconciliation/QC, invalid transitions)
· web 45.

## Tests Failing

None.

## Build Status

`pnpm build` last verified in Phase 1–2; run again before deploying.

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
