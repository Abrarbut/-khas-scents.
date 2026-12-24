# Khas Scents — AI Agent Handover

## Last Updated

2026-12-25

## Current Project Status

Phase 1 foundation complete locally (all checks green). No business
features yet.

## Current Phase

Phase 1 → Phase 2 (authentication and authorization) next.

## Completed Features

- Monorepo tooling (pnpm, TS strict, ESLint, Prettier, Vitest).
- API skeleton: env validation, security middleware, logging, errors,
  rate limiters (not yet mounted on routes), health endpoint.
- Full database schema for all domains + RLS/append-only migration.
- Web skeleton: layout, placeholder homepage, API client, query client.

## Work In Progress

None.

## Next Recommended Task

Phase 2, first task: `apps/api/src/modules/auth/verify-token.ts` (jose,
HS256 secret or JWKS from `SUPABASE_URL`), then `authenticate` /
`authorize(permission)` middleware, profile bootstrap, `GET/PATCH /me`.

## Pending Tasks

See `docs/IMPLEMENTATION_PLAN.md`.

## Known Bugs and Risks

- Business assumptions D-014 … D-020 in `DECISIONS.md` are unconfirmed.
- Every **new** table added by a future migration must have RLS enabled;
  `tests/database-security.test.ts` fails if one is missed.

## Architecture Decisions

See `docs/DECISIONS.md` (D-001 … D-022).

## Database Migration Status

| Migration                        | Applied (local dev/test) |
| -------------------------------- | ------------------------ |
| 0000_extensions                  | yes                      |
| 0001_initial_schema              | yes                      |
| 0002_security_rls_and_ledger     | yes                      |

## Tests Executed

`pnpm test` (2026-12-25).

## Tests Passing

shared 8, web 8, api 18 (unit + integration against Postgres).

## Tests Failing

None.

## Build Status

`pnpm build` succeeds (api via tsup, web via vite).

## Files Created

Root tooling, `apps/api/**`, `apps/web/**`, `packages/shared/**`,
`docker-compose.yml`, `scripts/db-init/`, `.github/workflows/ci.yml`, docs.

## Files Modified

Documentation set.

## Commands Executed

`pnpm install`, `docker compose up -d db`, `pnpm --filter @khas/api db:generate|db:migrate|db:migrate:test`,
`pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build`.

## Deployment Status

Not deployed.

## Important Warnings

- Port 5432 is used by another local project; Khas Scents Postgres is on
  **5433** (`khas_dev`, `khas_test`).
- Use Node 24. TypeScript is pinned to 6.0.x (D-003).
- `apps/api/.env` and `.env.test` are local only (gitignored); copy from
  `.env.example`.
- Express 5: `req.query` is read-only — use `req.valid` from `validate()`.

## Instructions for Next Agent

Read README → PROJECT_SPECIFICATION → this file → IMPLEMENTATION_PLAN,
inspect `git log`, then continue from "Next Recommended Task".
