# Khas Scents — Security

## Threat model (summary)

| Asset                    | Threat                            | Control                                                                 |
| ------------------------ | --------------------------------- | ----------------------------------------------------------------------- |
| Formulas, supplier costs | Leak via API or Supabase Data API | RLS deny-all (D-005); admin permissions; response DTOs whitelist fields |
| Inventory integrity      | Double deduction, negative stock  | Transactions, row locks, CHECK constraints, idempotency keys            |
| Prices / totals          | Client tampering                  | Server-side pricing only; snapshots                                     |
| Admin functions          | Privilege escalation              | Roles in DB, owner-only grants, `authorize()` on every admin route      |
| Customer accounts        | Credential stuffing, enumeration  | Supabase Auth; rate limits; generic auth errors                         |
| Checkout                 | Duplicate/fake orders             | Idempotency key, COD pending limit, admin confirmation                  |
| Uploads                  | Malicious files                   | MIME sniffing, size limit, image-only types, random names               |
| Secrets                  | Exposure in browser/repo          | Service-role key backend-only; `.env` ignored; env validation           |

## Controls

- **Authentication:** Supabase JWTs verified on every protected request
  (issuer, audience, expiry, signature). No trust in `user_metadata`.
- **Authorization:** permission strings per route; customers have no admin
  permissions; only `owner` can grant/revoke roles; a user can never
  modify their own roles.
- **Transport/headers:** HTTPS in production, Helmet defaults, strict
  CORS allowlist from `CORS_ORIGINS`.
- **Input:** Zod validation for body/query/params; JSON body limit 100 kB;
  ORM parameterized queries only.
- **Errors:** generic messages for 5xx, request id returned, stack traces
  only in logs.
- **Rate limits:** per route group (see table), standard `RateLimit-*`
  headers, `429` with `Retry-After`; configurable via env; Redis store
  when `REDIS_URL` is set; `TRUST_PROXY` configurable.
- **Audit:** admin actions affecting inventory, orders, prices or finance
  write `admin_activity_logs`; inventory ledger is append-only (trigger).
- **Dependencies:** `pnpm audit` in CI (non-blocking initially).

## Rate limits (initial defaults)

| Group            | Limit             | Env var               |
| ---------------- | ----------------- | --------------------- |
| Public catalogue | 120 / min / IP    | `RATE_LIMIT_PUBLIC`   |
| Search           | 40 / min / IP     | `RATE_LIMIT_SEARCH`   |
| Checkout         | 5 / 15 min / user | `RATE_LIMIT_CHECKOUT` |
| Admin            | 120 / min / user  | `RATE_LIMIT_ADMIN`    |

Login, registration and password-reset limits are enforced by Supabase
Auth (configure in the Supabase dashboard: Auth → Rate Limits).

## Reporting

Security issues: contact the repository owner privately; do not open a
public issue.
