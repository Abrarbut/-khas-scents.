# Khas Scents — Testing

## Layers

| Layer           | Tool                           | Location                        |
| --------------- | ------------------------------ | ------------------------------- |
| Unit            | Vitest                         | `**/*.test.ts` next to the code |
| API integration | Vitest + Supertest + Postgres  | `apps/api/tests/**/*.test.ts`   |
| Components      | Vitest + React Testing Library | `apps/web/src/**/*.test.tsx`    |
| End-to-end      | Playwright                     | `apps/web/e2e/`                 |

## Test database

Integration tests run against a real PostgreSQL database so that
transactions, row locks and CHECK constraints are exercised.

```bash
docker compose up -d db          # Postgres on localhost:5433
pnpm --filter @khas/api db:migrate:test
pnpm --filter @khas/api test
```

`TEST_DATABASE_URL` defaults to
`postgres://khas:khas@localhost:5433/khas_test`. Each test file truncates
the tables it uses in `beforeEach`.

Auth in tests: tokens are signed with `SUPABASE_JWT_SECRET` from the test
env, using the helper `tests/helpers/auth.ts`.

## Commands

```bash
pnpm test             # all workspaces
pnpm test:unit        # API unit tests only (no database)
pnpm lint
pnpm typecheck
pnpm build
pnpm --filter @khas/web e2e   # Playwright (needs API + web running)
```

## Critical inventory scenarios (spec §19.3)

| ID  | Scenario                          | Test file                                                      | Status  |
| --- | --------------------------------- | -------------------------------------------------------------- | ------- |
| A   | Single chemical                   | `modules/formulas/scaling.test.ts`, `tests/production.test.ts` | pending |
| B   | Multiple chemicals                | same                                                           | pending |
| C   | Insufficient stock                | `tests/reservations.test.ts`                                   | pending |
| D   | Duplicate production request      | `tests/production.test.ts`                                     | pending |
| E   | Formula versioning                | `tests/formulas.test.ts`                                       | pending |
| F   | Concurrent production             | `tests/concurrency.test.ts`                                    | pending |
| G   | Cancellation before production    | `tests/reservations.test.ts`                                   | pending |
| H   | Actual usage differs from planned | `tests/production.test.ts`                                     | pending |

Update the status column only after running the test.
