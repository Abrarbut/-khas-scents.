# Khas Scents — Architecture

## Overview

```text
┌────────────────────┐   HTTPS + Bearer JWT   ┌───────────────────────┐
│  apps/web (React)  │ ─────────────────────▶ │  apps/api (Express)   │
│  Cloudflare Pages  │                        │  Render / Railway     │
│  storefront+admin  │ ◀───── JSON ────────── │  business rules       │
└─────────┬──────────┘                        └──────────┬────────────┘
          │ sign-in / OAuth                              │ SQL (Drizzle)
          ▼                                              ▼
┌────────────────────┐                        ┌───────────────────────┐
│   Supabase Auth    │──── JWKS / JWT ───────▶│ Supabase PostgreSQL   │
└────────────────────┘                        │ (RLS deny-all for     │
                                              │  Data API roles)      │
          Supabase Storage (product images) ◀─┴── signed uploads ─────┘
```

- **The browser never talks to the database directly.** It only uses
  Supabase for authentication (and public product image URLs).
- **The API owns every business rule**: pricing, checkout, order
  transitions, reservations, production, inventory, analytics.
- The admin dashboard is part of the same React app under `/admin`, but
  every admin request is authorized by the API (frontend guards are UX
  only).

## Monorepo layout

```text
apps/
  api/                 Express + TypeScript API
    src/
      app.ts           builds the Express app (no listen) – used by tests
      server.ts        process entry point (listen, graceful shutdown)
      config/          env parsing (Zod), constants
      database/        Drizzle client, schema/, transaction helpers
      middleware/      auth, authorize, validate, rate limits, errors
      modules/<name>/  routes.ts · service.ts · repository.ts · *.test.ts
      lib/             decimal math, errors, pagination, ids
    drizzle/           generated SQL migrations (committed)
    tests/             integration tests (Supertest + real Postgres)
  web/                 React + Vite storefront and admin
    src/
      features/<name>/ api hooks, components, pages per domain
      components/ui/   shadcn-style primitives
      lib/             api client, supabase client, formatting
      stores/          Zustand (cart for guests, UI state)
      routes/          router definition, guards
packages/
  shared/              Zod schemas, enums, API types shared by web + api
docs/                  project documentation (see README index)
scripts/               maintenance scripts (seed, ledger reconciliation)
```

## API module boundaries

Each module exposes a **service** (business logic, transaction scope) and
keeps SQL in a **repository**. Route handlers only parse input, call a
service and shape the response.

| Module          | Responsibility                                             |
| --------------- | ---------------------------------------------------------- |
| `auth`          | token verification, profile bootstrap, roles/permissions   |
| `catalog`       | perfumes, categories, images, variants (public + admin)    |
| `pricing`       | effective price, discount and coupon calculation           |
| `cart`          | server-side cart, guest-cart merge                         |
| `checkout`      | totals, delivery rules, idempotent order placement         |
| `orders`        | status machine, history, cancellation, customer views      |
| `inventory`     | items, suppliers, purchases, ledger, adjustments           |
| `formulas`      | formula versions, scaling, validation, capacity            |
| `reservations`  | material requirement planning, reserve/release             |
| `production`    | batches, start (issue), QC, completion reconciliation      |
| `payments`      | COD, bank transfer verification, provider boundary         |
| `analytics`     | revenue, costs, profit estimates, CSV export               |
| `notifications` | email, WhatsApp link generation, provider boundary         |
| `settings`      | business settings, delivery rules, banners, testimonials   |
| `audit`         | admin activity log                                         |

Dependency direction: routes → services → repositories → database.
Services may call other services (e.g. `orders.confirm` calls
`reservations.reserveForOrder`) but must pass the **same transaction**
handle so that cross-module operations are atomic.

## Request pipeline

1. `pino-http` assigns a request id and logs the request.
2. `helmet`, strict CORS allowlist, JSON body limit (100 kB).
3. Route-group rate limiter (`express-rate-limit`, Redis store optional).
4. `authenticate` (optional or required) → `req.user` with roles.
5. `authorize(permission)` for protected routes.
6. `validate({ body, query, params })` with Zod schemas from `shared`.
7. Handler → service.
8. Central error handler maps `AppError` subclasses to
   `{ error: { code, message, details?, requestId } }` and hides internals.

Successful responses: `{ data }` or `{ data, meta: { page, pageSize, total } }`.

## Consistency rules (inventory and orders)

- Every inventory change goes through `inventory.applyMovement(tx, …)`,
  which locks the item row, checks invariants, writes the ledger row and
  updates balances together.
- Multi-item operations lock rows in ascending id order.
- DB CHECK constraints are the final guard against negative stock.
- Order status changes go through `orders.transition(tx, …)`, which
  validates against an explicit transition table and writes
  `order_status_history`.

## Frontend

- React Router (data routers), TanStack Query for server state, Zustand
  only for the guest cart and small UI state.
- Forms: React Hook Form + Zod resolvers using schemas from `shared`.
- Prices displayed come from the API; the browser never computes the
  payable total authoritatively.
- Tailwind CSS v4 with design tokens (cream, charcoal, muted gold, beige).

## Environments

| Env         | Web                  | API             | DB                       |
| ----------- | -------------------- | --------------- | ------------------------ |
| development | Vite dev server      | `tsx watch`     | Docker Postgres :5433    |
| test        | Vitest / Playwright  | in-process app  | Docker Postgres (test db)|
| production  | Cloudflare Pages     | Render/Railway  | Supabase Postgres        |
