# Khas Scents — Deployment

## Targets

| Component                | Platform                                               |
| ------------------------ | ------------------------------------------------------ |
| Web (storefront + admin) | Cloudflare Pages                                       |
| API                      | Render or Railway (Node 24)                            |
| Database                 | Supabase PostgreSQL                                    |
| Auth                     | Supabase Auth (email + Google)                         |
| Images                   | Supabase Storage bucket `product-images` (public read) |
| CI                       | GitHub Actions                                         |

Cloudflare Pages does **not** host the Express API; deploy it separately.

## Environments

Use separate Supabase projects for `staging` and `production`. Never point
local development at production.

## Supabase setup

1. Create project; note `SUPABASE_URL`, anon key, service-role key,
   database connection string (use the **session pooler** URL for the API).
2. Auth → Providers: enable Email; enable Google with the OAuth client
   id/secret from Google Cloud Console.
3. Auth → URL configuration: Site URL = web URL; add redirect URLs
   `https://<web>/auth/callback` and `http://localhost:5173/auth/callback`.
4. Storage: create bucket `product-images` (public). Uploads go through the
   API using the service-role key.
5. Run migrations from your machine or CI:
   `DATABASE_URL=<supabase url> pnpm --filter @khas/api db:migrate`.
6. Create the first owner: sign up in the web app, then run
   `pnpm --filter @khas/api grant-owner <email>` with the production
   `DATABASE_URL`.

## API (Render)

- Build: `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @khas/api... build`
- Start: `pnpm --filter @khas/api start`
- Health check path: `/api/v1/health`
- Env vars: see `apps/api/.env.example`. Set `NODE_ENV=production`,
  `TRUST_PROXY=1`, `CORS_ORIGINS=https://<web domain>`.
- Free tiers sleep when idle (≈30 s cold start); use a paid instance for
  production.

## Web (Cloudflare Pages)

- Build command: `pnpm --filter @khas/web... build`
- Output directory: `apps/web/dist`
- Env vars: `VITE_API_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- SPA fallback is provided by `apps/web/public/_redirects`.

## Release checklist

- [ ] CI green on `main`
- [ ] Migrations applied to staging, smoke-tested
- [ ] Migrations applied to production
- [ ] API deployed, `/api/v1/health` returns `ok`
- [ ] Web deployed, sign-in + Google OAuth tested
- [ ] Place a test order, confirm, start production, verify ledger
