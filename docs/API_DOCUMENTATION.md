# Khas Scents — API Documentation

Base URL: `/api/v1`. JSON only. Authenticated requests send
`Authorization: Bearer <supabase access token>`.

## Response shape

```jsonc
// success
{ "data": { ... } }
// paginated
{ "data": [ ... ], "meta": { "page": 1, "pageSize": 20, "total": 134 } }
// error
{ "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [...], "requestId": "…" } }
```

Money and quantities are strings (e.g. `"1250.00"`).

## Error codes

| HTTP | code                 | Meaning                                               |
| ---- | -------------------- | ----------------------------------------------------- |
| 400  | `VALIDATION_ERROR`   | input failed validation                               |
| 401  | `UNAUTHENTICATED`    | missing/invalid token                                 |
| 403  | `FORBIDDEN`          | authenticated but lacks permission                    |
| 404  | `NOT_FOUND`          | resource does not exist (or is hidden)                |
| 409  | `CONFLICT`           | version mismatch, invalid state transition, duplicate |
| 422  | `INSUFFICIENT_STOCK` | materials unavailable (details per item)              |
| 429  | `RATE_LIMITED`       | slow down; see `Retry-After`                          |
| 500  | `INTERNAL_ERROR`     | unexpected; quote `requestId`                         |

## Endpoints

Endpoints are documented here as they are implemented.

### Health

`GET /api/v1/health` → `200 { "data": { "status": "ok", "db": "ok" } }`

### Authentication

Send the Supabase access token: `Authorization: Bearer <token>`. On the
first authenticated request the API creates the profile and assigns the
`customer` role. Roles in the token's `user_metadata` are ignored.

### Account (customer, authenticated)

| Method | Path                | Body / notes                                                                                             |
| ------ | ------------------- | -------------------------------------------------------------------------------------------------------- |
| GET    | `/me`               | Profile + `roles` + `permissions`                                                                        |
| PATCH  | `/me`               | `{ fullName?, phone? }`                                                                                  |
| GET    | `/me/addresses`     | Default address first                                                                                    |
| POST   | `/me/addresses`     | `{ recipientName, phone, line1, line2?, city, postalCode?, instructions?, label?, isDefault? }` — max 10 |
| PATCH  | `/me/addresses/:id` | Partial address                                                                                          |
| DELETE | `/me/addresses/:id` | `204`; promotes another address to default                                                               |

### Admin — users and roles

All `/admin/*` routes require authentication and `admin:access`.

| Method | Path                               | Permission            | Notes                                                      |
| ------ | ---------------------------------- | --------------------- | ---------------------------------------------------------- |
| GET    | `/admin/users?search=&role=&page=` | `customers:read`      | Paginated                                                  |
| POST   | `/admin/users/:id/roles`           | `roles:write` (owner) | `{ role }`; cannot target yourself                         |
| DELETE | `/admin/users/:id/roles/:role`     | `roles:write` (owner) | Last owner cannot be removed; `customer` cannot be removed |

### Public catalogue and settings

| Method | Path                      | Notes                                                                                                                                    |
| ------ | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/perfumes`               | `q, category, gender, featured, newArrival, sizeMl, minPrice, maxPrice, sort (newest·price_asc·price_desc·popular·name), page, pageSize` |
| GET    | `/perfumes/:slug`         | Active perfume with active sizes and images                                                                                              |
| GET    | `/perfumes/:slug/related` | Same category / family                                                                                                                   |
| GET    | `/search?q=`              | Same filters as `/perfumes`, `q` required                                                                                                |
| GET    | `/categories`, `/sizes`   | Active categories; sizes in use                                                                                                          |
| GET    | `/settings`               | Public settings only (contact, social, enabled payment methods, bank transfer details)                                                   |

### Cart and checkout (authenticated)

| Method | Path                        | Body / notes                                                                                                                                                                                                                          |
| ------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/cart`                     | Lines with live prices and `issue` (`unavailable`, `below_minimum`, `above_maximum`)                                                                                                                                                  |
| PUT    | `/cart`                     | `{ items: [{ variantId, quantity }] }` — replaces the cart (used to mirror the browser cart at checkout)                                                                                                                              |
| POST   | `/cart/items`               | `{ variantId, quantity }` — adds to an existing line                                                                                                                                                                                  |
| PATCH  | `/cart/items/:id`           | `{ quantity }`                                                                                                                                                                                                                        |
| DELETE | `/cart/items/:id`           |                                                                                                                                                                                                                                       |
| POST   | `/cart/merge`               | `{ items }` — adds guest items, clamped to size limits; invalid sizes skipped                                                                                                                                                         |
| POST   | `/cart/quote`               | `{ couponCode?, city? }` → subtotal, discount, delivery, grand total, `couponError`                                                                                                                                                   |
| POST   | `/orders`                   | Header `Idempotency-Key` (16–100 chars) required. `{ addressId \| address, saveAddress?, paymentMethod, couponCode?, customerNotes? }`. `201` new, `200` + `Idempotent-Replayed: true` on retry. Prices from the browser are ignored. |
| GET    | `/orders`                   | Own orders, paginated                                                                                                                                                                                                                 |
| GET    | `/orders/:id`               | Customer-safe view: items, totals, shipping, customer-visible timeline, payment. Other users' orders → `404`                                                                                                                          |
| GET    | `/orders/:id/reorder`       | Items at today's prices with `available` and clamped `quantity`                                                                                                                                                                       |
| POST   | `/orders/:id/cancel`        | `{ reason? }` — only while `pending`                                                                                                                                                                                                  |
| POST   | `/orders/:id/payment-proof` | `{ reference, proofUrl? }` — bank transfer only; sets payment to `pending_verification`                                                                                                                                               |

Checkout errors: `409 CART_ISSUES` (with lines), `409 COD_LIMIT`, `400` invalid coupon or empty cart.

### Admin — catalogue, marketing, settings

| Method                | Path                                                                                                              | Permission        |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------- |
| GET/POST/PATCH        | `/admin/perfumes`, `/admin/perfumes/:id`                                                                          | `catalog:write`   |
| POST                  | `/admin/perfumes/:id/archive`, `/restore`                                                                         | `catalog:write`   |
| POST/PATCH            | `/admin/perfumes/:id/variants`, `/admin/variants/:id`                                                             | `catalog:write`   |
| POST, PATCH/DELETE    | `/admin/perfumes/:id/images`, `/admin/perfumes/:id/images/upload` (raw JPEG/PNG/WebP ≤ 5 MB), `/admin/images/:id` | `catalog:write`   |
| GET/POST/PATCH/DELETE | `/admin/categories`, `/admin/size-presets`                                                                        | `catalog:write`   |
| GET/POST/PUT/DELETE   | `/admin/coupons`                                                                                                  | `marketing:write` |
| GET/POST/PUT/DELETE   | `/admin/delivery-rules`                                                                                           | `settings:write`  |
| GET/PATCH             | `/admin/settings`                                                                                                 | `settings:write`  |

Updates that carry `version` return `409` with `details.reason = "VERSION_MISMATCH"` when stale. Coupons used on any order cannot be deleted or renamed.

### Admin — orders

| Method | Path                           | Permission                       | Notes                                                                               |
| ------ | ------------------------------ | -------------------------------- | ----------------------------------------------------------------------------------- |
| GET    | `/admin/orders`                | `orders:read`                    | `status, paymentStatus, paymentMethod, q (number/name/phone/email), from, to, sort` |
| GET    | `/admin/orders/:id`            | `orders:read`                    | Includes admin notes, full history, reservations, batches, `allowedTransitions`     |
| POST   | `/admin/orders/:id/transition` | `orders:write`                   | `{ to, note?, customerVisible?, courierName?, trackingNumber? }`                    |
| PATCH  | `/admin/orders/:id`            | `orders:write`                   | `{ adminNotes?, courierName?, trackingNumber? }`                                    |
| POST   | `/admin/orders/:id/payment`    | `orders:write` + `finance:write` | `{ status: paid·failed·refunded·unpaid, reference?, note? }`                        |

### Expenses (`finance:read` / `finance:write`)

`GET /admin/expenses?from&to&category&page&pageSize` — newest first; `meta.summary` = `{ total, byCategory: [{ category, total }] }` for the whole filter.
`POST /admin/expenses`, `PUT /admin/expenses/:id` — `{ category, amount, incurredOn (YYYY-MM-DD), description? }`. `DELETE /admin/expenses/:id` → 204. All audited.

The dashboard `finance` block also returns `expenses` (dated in the period) and `estimatedOperatingProfit` = completed-production gross margin − expenses.

`GET /admin/orders/export.csv` — same filters as the list (no paging), newest 10,000 orders as UTF-8 CSV; `Material cost` column only with `finance:read`; `X-Export-Truncated: true` when capped. Text cells starting with `= + - @` are prefixed with `'`.

Transition side effects (one transaction): `confirmed` reserves materials with the active formula (all-or-nothing, `422 INSUFFICIENT_STOCK` lists every shortfall; `409 NO_ACTIVE_FORMULA`); `in_production` creates one batch per line and issues the reserved materials; `quality_check` needs every batch finished; `packaging` needs every batch QC-passed; `shipped` needs courier and tracking; `cancelled` needs a reason, releases reservations, cancels open batches and returns coupon usage. Key statuses email the customer.

### Admin — inventory, formulas, production

| Method         | Path                                                                                                                              | Permission                         |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| GET            | `/admin/inventory-items?search=&materialType=&lowStock=`                                                                          | `inventory:read`                   |
| POST/PATCH     | `/admin/inventory-items`, `/:id` (stock and unit are not editable)                                                                | `inventory:write`                  |
| GET/POST/PATCH | `/admin/suppliers`                                                                                                                | `inventory:read` / `write`         |
| GET            | `/admin/purchases`, `/:id`                                                                                                        | `inventory:write` + `finance:read` |
| POST           | `/admin/purchases` — `{ supplierId?, reference?, purchaseDate, items: [{ itemId, quantity, unit, unitCost }] }`                   | `inventory:write`                  |
| POST           | `/admin/inventory/adjustments` — `{ itemId, type: adjustment·correction·wastage, quantityChange, reason }`                        | `inventory:write`                  |
| GET            | `/admin/inventory/transactions?itemId=&type=&orderId=&batchId=&from=&to=`                                                         | `inventory:read`                   |
| GET/POST       | `/admin/perfumes/:id/formulas`                                                                                                    | `formulas:read` / `write`          |
| GET/PUT        | `/admin/formulas/:id` (PUT drafts only, with `version`)                                                                           | `formulas:read` / `write`          |
| POST           | `/admin/formulas/:id/duplicate`, `/activate`, `/archive`                                                                          | `formulas:write`                   |
| GET/PUT        | `/admin/variants/:id/packaging`                                                                                                   | `formulas:read` / `write`          |
| GET            | `/admin/variants/:id/requirements?units=`                                                                                         | `formulas:read`                    |
| GET            | `/admin/perfumes/:id/capacity`                                                                                                    | `formulas:read`                    |
| GET            | `/admin/production-batches?status=&orderId=`, `/:id`                                                                              | `production:read`                  |
| POST           | `/admin/production-batches/:id/finish` — `{ actuals: [{ itemId, actualQty }], wastage: [{ itemId, quantity, reason? }], notes? }` | `production:write`                 |
| POST           | `/admin/production-batches/:id/quality-check` — `{ result: pass·fail, notes? }`                                                   | `production:write`                 |

`POST /admin/production-batches/:id/close-cancelled` — `{ returns: [{ itemId, quantity }], notes? }` (`production:write`): for batches of orders cancelled during production; returned quantities go back to stock, the rest is recorded as wastage. Once per batch.

Unit costs (`avgUnitCost`, `unitCost`, batch `materialCost`) are only returned to users with `finance:read`. Formulas are never exposed on public routes.

### Admin — analytics

`GET /admin/analytics/summary?from=&to=` (default last 30 days) → order counts by status, top perfumes, daily series, low stock, production queue; `finance` (revenue, paid revenue, discounts, average order value, material cost and gross margin of completed production) is `null` without `finance:read`.

## Testimonials

`GET /testimonials` — up to 12 active reviews `{ id, authorName, quote, rating }`, ordered by `sortOrder`; cached 5 minutes.
`GET|POST /admin/testimonials`, `PUT|DELETE /admin/testimonials/:id` (`marketing:write`) — `{ authorName, quote, rating? (1–5), sortOrder, isActive }`. Audited. Only enter real reviews shared with permission.

## Notifications

Emails are queued in the `notifications` outbox inside the same transaction as the change and sent by the dispatcher. Templates: `order_placed` (customer), `admin_new_order` and `low_stock` (to `ADMIN_NOTIFICATION_EMAIL`, skipped when unset), `order_status` (customer, for confirmed, in production, ready for dispatch, shipped, delivered, cancelled). `low_stock` fires once when an active item's available quantity drops from above to at-or-below its `minStockThreshold` (> 0).

## Dates

All `from`/`to` date filters (analytics, admin orders and CSV, inventory ledger) are whole **Pakistan business days** (UTC+05:00): `to=2026-12-25` includes orders up to 2026-12-25 23:59:59 PKT. Expense `incurredOn` is a plain calendar date. See D-026.

## Webhooks

`POST /webhooks/payments` — disabled (404) until `PAYMENT_WEBHOOK_SECRET` is set. Requires header `Khas-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">`; timestamps older than 5 minutes are rejected (401, `details.reason` = `MISSING | MALFORMED | EXPIRED | MISMATCH`). Verified events return 202 and are written to the audit log only — no order or payment changes until a real gateway adapter is built.
