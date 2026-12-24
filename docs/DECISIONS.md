# Khas Scents — Decision Log

Each entry records a technical or business decision, why it was made and
its status. **Assumption** entries were made without client confirmation
and must be confirmed with the business owner; they are designed to be
easy to change.

| Status     | Meaning                                              |
| ---------- | ---------------------------------------------------- |
| Accepted   | Decided and implemented / to be implemented          |
| Assumption | Reasonable default pending client confirmation       |
| Superseded | Replaced by a later decision (link kept for history) |

---

## D-001 — Reuse the existing GitHub repository

- **Status:** Accepted (2026-12-25)
- The repository previously hosted an unrelated prototype ("Vendrly").
  The owner approved replacing it with Khas Scents. The old history was
  preserved locally on branch `vendrly-archive` (not pushed).
- The GitHub repository may later be renamed to `khas-scents`; GitHub
  redirects the old URL automatically.

## D-002 — Runtime: Node.js 24 LTS

- **Status:** Accepted
- Node 20 reached end-of-life in April 2026, and current Vitest and React
  Router releases require Node ≥ 22. Node 24 is the active LTS line.
  Pinned in `.nvmrc` and `engines`.

## D-003 — TypeScript 6.0.x (not 7.x)

- **Status:** Accepted
- TypeScript 7 (native compiler) is released, but `typescript-eslint`
  currently supports `<6.1`. Pin TypeScript 6.0.x until the lint toolchain
  supports 7; revisit in Phase 13.

## D-004 — Drizzle is the single source of truth for schema

- **Status:** Accepted
- The spec mentions both `supabase/migrations` and Drizzle. Two migration
  systems would drift. The schema is defined in Drizzle TypeScript under
  `apps/api/src/database/schema/`, migrations are generated with
  `drizzle-kit generate` into `apps/api/drizzle/` and applied with the
  Drizzle migrator against any PostgreSQL (local Docker or Supabase).
- The Supabase CLI is not used for migrations.

## D-005 — Express owns all data access; Supabase Data API is locked down

- **Status:** Accepted
- Supabase exposes the `public` schema through PostgREST to anyone with the
  anon key. Every application table has Row Level Security **enabled with
  no policies** (deny-all for `anon`/`authenticated`). Express connects with
  the database owner role, which bypasses RLS. This prevents formulas,
  supplier costs and customer data leaking through the Data API.

## D-006 — Authentication: Supabase Auth, verified by the API

- **Status:** Accepted
- The browser signs in with Supabase Auth (email/password, Google OAuth)
  and sends the access token as `Authorization: Bearer <jwt>`.
- The API verifies tokens with `jose`: against the project's JWKS endpoint
  (asymmetric signing keys) or, if configured, the legacy HS256 JWT secret.
  Tests sign tokens with a local secret.
- Bearer tokens (not cookies) are used, so CSRF protection is not required
  for the API; this must be revisited if cookies are introduced.
- Roles are stored in the application database (`user_roles`), never in
  user-editable Supabase metadata.

## D-007 — Money and quantity precision

- **Status:** Accepted
- Money: PostgreSQL `numeric(12,2)`; quantities: `numeric(14,4)`.
- All arithmetic in the API uses `decimal.js`. Values cross the API as
  strings (e.g. `"1250.00"`) to avoid floating-point loss.
- Currency is a business setting (initially `PKR`).

## D-008 — Inventory balances stored on the item, updated with the ledger

- **Status:** Accepted
- `inventory_items.physical_qty` and `reserved_qty` are stored for fast
  reads and updated **in the same transaction** as each
  `inventory_transactions` ledger row. Available = physical − reserved is
  computed, not stored.
- DB CHECK constraints enforce `physical_qty >= 0`, `reserved_qty >= 0`
  and `reserved_qty <= physical_qty`, so negative stock is impossible even
  if application code is wrong.
- Rows are locked with `SELECT … FOR UPDATE` in ascending id order to
  avoid deadlocks between concurrent operations.
- A reconciliation script can recompute balances from the ledger.

## D-009 — Formula version is pinned at reservation time

- **Status:** Accepted (deviation from spec §6.2 "revalidate and adjust")
- When an order is confirmed, the currently active formula version for
  each perfume is recorded on the reservation and used again at production
  start. Later formula edits do not silently change reservations for
  confirmed orders.
- To apply a new formula to a confirmed order the admin explicitly
  re-plans it (release + re-reserve), which is auditable.
- Rationale: deterministic, testable, avoids hidden recalculation.

## D-010 — Packaging bill of materials per variant

- **Status:** Accepted (refines spec `formula_size_rules`)
- Formulas scale liquid ingredients by finished volume. Bottles, caps,
  sprayers, labels and boxes are per-unit and depend on bottle size, so
  each variant can define `variant_packaging_items` (inventory item +
  quantity per unit). These are reserved and issued alongside formula
  ingredients.

## D-011 — Issue-at-start, reconcile-at-completion accounting model

- **Status:** Accepted (spec §6.6 recommended approach)
- Production start: in one transaction, release the reservation and issue
  (deduct) the planned quantity from physical stock → `production_issue`.
- Completion: admin enters actual usage. Difference is reconciled:
  extra usage → additional `production_issue`; unused material →
  `return_to_stock`; spillage → `wastage` (wastage is recorded as part of
  actual consumption, not a second deduction).
- Never deduct the planned quantity twice.

## D-012 — Idempotency

- **Status:** Accepted
- Checkout requires an `Idempotency-Key` header; `orders.idempotency_key`
  is unique per customer. A retry returns the original order.
- Production start/complete use deterministic keys
  (`batch:<id>:start`, `batch:<id>:complete`) stored uniquely on ledger
  rows and guarded by a status check under a row lock.

## D-013 — Order status and payment status are separate

- **Status:** Accepted
- Order status: `pending → confirmed → in_production → quality_check →
packaging → ready_for_dispatch → shipped → delivered`, and `cancelled`.
  "Materials reserved" is implied by `confirmed` (confirmation and
  reservation happen atomically).
- Payment status: `unpaid`, `pending_verification`, `paid`, `refunded`,
  `failed`.
- Production batches have their own status (`planned`, `in_production`,
  `quality_check`, `completed`, `cancelled`).

## D-014 — Bank transfer requires proof and admin verification

- **Status:** Assumption
- Customers paying by bank transfer can submit a transaction reference and
  optionally upload a screenshot; the admin marks the payment verified.

## D-015 — Business is make-to-order only

- **Status:** Assumption (needs client confirmation)
- No finished-goods stock is tracked; every order is produced from raw
  materials after confirmation. If the business keeps ready bottles, a
  finished-goods inventory module is needed.

## D-016 — Delivery charges are rule-based and configurable

- **Status:** Assumption
- Default flat delivery charge, optional per-city overrides and optional
  free-delivery threshold, all stored in the database and editable in the
  admin. Covers flat, city-based and threshold models.

## D-017 — Weighted-average costing

- **Status:** Assumption
- Each purchase updates the item's moving weighted-average unit cost. The
  unit cost at issue time is snapshotted on every production issue, so
  later price changes never rewrite historical production cost.

## D-018 — Confirmation is blocked when stock is insufficient

- **Status:** Assumption
- An order can only be confirmed if all materials can be reserved. The
  admin sees the shortfall per material and can leave the order `pending`
  until stock arrives.

## D-019 — Roles and permissions

- **Status:** Assumption
- Roles: `customer`, `owner`, `admin`, `order_staff`, `production_staff`.
  Permissions are fine-grained strings (e.g. `inventory:write`,
  `finance:read`) mapped to roles in backend code. Only `owner`/`admin`
  see costs, supplier prices and profit. Only an `owner` can grant roles.

## D-020 — Testimonials are admin-managed initially

- **Status:** Assumption
- Homepage testimonials are entered by the admin. Verified customer
  product reviews may be added later.

## D-021 — COD abuse controls

- **Status:** Accepted
- Admin confirmation is mandatory for every order. A configurable limit on
  concurrent pending COD orders per customer is enforced at checkout.

## D-022 — Single shared package

- **Status:** Accepted (refines spec §17)
- `packages/validation` and `packages/types` are merged into
  `packages/shared` (Zod schemas + inferred types + enums) to avoid
  packaging overhead. Business rules stay in the API.

## D-023 — In-memory rate limiting for a single API instance

- **Status:** Accepted
- Rate limits use express-rate-limit's in-memory store. That is correct
  while the API runs as one instance (the launch plan). If it is scaled to
  several instances, add a shared store (Redis via `REDIS_URL`) so limits
  apply across instances; until then Redis would add cost without benefit.
- Checkout and admin limits are keyed by user (authentication runs first);
  public limits are keyed by IP, so `TRUST_PROXY` must match the host's
  proxy hops in production.

## D-024 — Online payments: signed webhook boundary, no gateway yet

- **Status:** Accepted
- `POST /webhooks/payments` verifies a timestamped HMAC signature and
  records the event, but changes nothing until a gateway (JazzCash,
  Easypaisa, card) is chosen and an adapter maps its events to payments.
  Orders are never marked paid from a browser redirect.

## D-025 — Best sellers rank by delivered units

- **Status:** Accepted
- `perfumes.popularity_score` increases by the units of each order when it
  is marked delivered, so "Best sellers" reflects completed sales rather
  than views or abandoned orders.

## D-026 — Dates mean Pakistan business days

- **Status:** Accepted
- Date filters (`from`/`to` as YYYY-MM-DD) on analytics, orders and the
  inventory ledger cover whole days in Pakistan time (UTC+05:00, no
  daylight saving): a day runs 19:00 UTC to 19:00 UTC. The browser uses
  its local calendar date for defaults, so an order placed at 02:00 PKT
  counts on that day, not the previous UTC day.
