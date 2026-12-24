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
