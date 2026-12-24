# Khas Scents

> **For every developer and AI agent:** before making changes, read this
> README, [`docs/PROJECT_SPECIFICATION.md`](docs/PROJECT_SPECIFICATION.md)
> and [`docs/AI_HANDOVER.md`](docs/AI_HANDOVER.md). Inspect the actual
> repository and current Git state. Continue from the next documented task
> instead of rebuilding completed features.

Khas Scents is the online store and back-office for a perfume-making
business. Customers browse perfumes, pick a bottle size and order. The owner
manages the catalogue, raw-chemical inventory, versioned perfume formulas,
production and finances.

## Business model

- Make-to-order perfumes produced from the business's own fragrance oils and
  raw materials. This is not a marketplace.
- Anyone can browse. Customers sign in (email/password or Google) to check out.
- Payment: Cash on Delivery and Bank Transfer (online gateways later).
- Confirming an order **reserves** materials. Starting production **issues**
  them. Inventory can never go negative or be deducted twice.

## Technology

| Layer   | Stack                                                                                                    |
| ------- | -------------------------------------------------------------------------------------------------------- |
| Web     | React 19, Vite, TypeScript, Tailwind CSS v4, React Router, TanStack Query, Zustand, React Hook Form, Zod |
| API     | Node.js 24, Express 5, TypeScript, Drizzle ORM, Pino, Helmet                                             |
| Data    | PostgreSQL (Supabase in production, Docker locally)                                                      |
| Auth    | Supabase Auth (email + Google OAuth), verified by the API                                                |
| Tests   | Vitest, Supertest, React Testing Library, Playwright                                                     |
| Tooling | pnpm workspaces, ESLint, Prettier, GitHub Actions                                                        |

## Repository layout

```text
apps/api        Express API (business rules, database access)
apps/web        React storefront + admin dashboard
packages/shared Zod schemas, enums and API types used by both apps
docs/           specification, architecture, decisions, handover
scripts/        database init and maintenance scripts
```

## Prerequisites

- Node.js 24 (`nvm use`)
- pnpm via Corepack (`corepack enable`)
- Docker (local PostgreSQL)

## Setup

```bash
pnpm install
cp apps/api/.env.example apps/api/.env          # development
cp apps/api/.env.example apps/api/.env.test     # then set NODE_ENV=test and DATABASE_URL=…/khas_test
cp apps/web/.env.example apps/web/.env
docker compose up -d db                          # Postgres on localhost:5433 (dev + test DBs)
pnpm --filter @khas/api db:migrate
pnpm --filter @khas/api db:migrate:test
```

## Commands

| Task                | Command                               |
| ------------------- | ------------------------------------- |
| Run API + web (dev) | `pnpm dev`                            |
| All tests           | `pnpm test`                           |
| API unit tests only | `pnpm test:unit`                      |
| Lint / format       | `pnpm lint` · `pnpm format`           |
| Type check          | `pnpm typecheck`                      |
| Build               | `pnpm build`                          |
| Generate migration  | `pnpm --filter @khas/api db:generate` |
| Apply migrations    | `pnpm --filter @khas/api db:migrate`  |

The API runs at `http://localhost:4000/api/v1`, the web app at
`http://localhost:5173`.

## Deployment

Web → Cloudflare Pages, API → Render/Railway, database/auth/storage →
Supabase. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Documentation

| Document                                               | Purpose                              |
| ------------------------------------------------------ | ------------------------------------ |
| [PROJECT_SPECIFICATION](docs/PROJECT_SPECIFICATION.md) | Business and functional requirements |
| [ARCHITECTURE](docs/ARCHITECTURE.md)                   | System design and module boundaries  |
| [DATABASE_SCHEMA](docs/DATABASE_SCHEMA.md)             | Tables, constraints, conventions     |
| [API_DOCUMENTATION](docs/API_DOCUMENTATION.md)         | Endpoints and response shapes        |
| [IMPLEMENTATION_PLAN](docs/IMPLEMENTATION_PLAN.md)     | Phases and progress                  |
| [TESTING](docs/TESTING.md)                             | Test strategy and commands           |
| [SECURITY](docs/SECURITY.md)                           | Security controls                    |
| [DEPLOYMENT](docs/DEPLOYMENT.md)                       | Environments and release steps       |
| [CONFIGURATION_GUIDE](docs/CONFIGURATION_GUIDE.md)     | Managing business data in the admin  |
| [DECISIONS](docs/DECISIONS.md)                         | Decision log and open assumptions    |
| [CHANGELOG](docs/CHANGELOG.md)                         | Changes by session                   |
| [AI_HANDOVER](docs/AI_HANDOVER.md)                     | Current state and next task          |

## AI-agent workflow

1. Read README → specification → AI handover → implementation plan.
2. Check `git status`, recent commits and migrations in `apps/api/drizzle/`.
3. Take the next incomplete task. Make a focused change with tests.
4. Run `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.
5. Update docs, the changelog and `docs/AI_HANDOVER.md`. Commit in small,
   descriptive commits.
6. Never claim a test, build or deployment succeeded unless it actually ran.
