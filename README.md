# Medistan

Site for Medistan (medistan.co.kr) — dental bone grafts and barrier membranes.
Next.js 16 (App Router) in five locales, with PostgreSQL behind it for prices
and, later, accounts and orders.

## Local development

Needs Node 20.9+ and Docker.

```bash
cp .env.example .env
npm install
npm run db:up        # Postgres in Docker, on localhost:54329
npm run db:migrate   # apply migrations
npm run db:seed      # one variant per product size (safe to re-run)
npm run dev
```

`GET /api/health` returns `{"status":"ok","db":"ok"}` when the app can reach
the database, and 503 when it cannot.

## Where things live

| Path | What |
|---|---|
| `data/products.ts` | Product content and the language-neutral facets filters run on |
| `dictionaries/*.json` | All copy, per locale (en, ar, fr, de, ru) |
| `db/schema.ts` | Database tables; `db/migrations/` is generated from it |
| `lib/` | SEO helpers, catalogue localisation, filtering, WhatsApp links |

After changing `db/schema.ts`, run `npm run db:generate` and commit the new
migration file with the change.

## Production (single VPS)

`docker-compose.prod.yml` runs Caddy (automatic TLS), the app and Postgres.
Only Caddy is exposed; the database has no public port.

```bash
# on the server, with SITE_DOMAIN and POSTGRES_PASSWORD in .env.production
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm migrate
```
