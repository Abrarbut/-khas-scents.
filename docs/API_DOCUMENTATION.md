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
