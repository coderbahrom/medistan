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

## Accounts

Off unless `NEXT_PUBLIC_ACCOUNTS_ENABLED=true` at build time; while off, every
account route answers 404. `.env.example` turns it on for local development.
`BETTER_AUTH_URL` must be the exact origin the site is opened on — locally,
the URL `npm run dev` prints.

A dentist registers at `/<lang>/register` with their clinic details and a
declaration that they are a licensed dental professional. There is no manual
review: the account is usable straight away. Details can be edited at
`/<lang>/account`.

## Prices and cart

A signed-in buyer who has saved their clinic details sees prices in the buy
box on each product page and can add sizes to a cart (`/<lang>/cart`). Product
pages stay static: the buy box fetches prices per visitor from
`/api/store/variants`. The cart is stored in the database, so it follows the
account. A price is never read from a request — only the size and quantity.

## Orders

From the cart a buyer goes to `/<lang>/checkout`, gives a delivery address and
places the order. No payment is taken: the order starts as `pending`, and
Medistan confirms it, sets the shipping cost and sends a payment link by hand.

An order is a snapshot — product names, sizes, prices and the address are
copied in when it is placed. Prices come from the database at that moment,
never from the request. Buyers see their orders, and any tracking number with
a link to the courier, under `/<lang>/account/orders`.

## Admin

`/admin` — English only, no locale prefix, admins only (a 404 for any other
signed-in account).

- **Orders** — every order, with the status, shipping cost, courier and
  tracking number to fill in as it moves along. The sidebar shows how many are
  still pending.
- **Prices** — the dentist price of every product size, in USD, and whether
  the size is on sale. An empty price means "price on request".
- **Customers** — every registered account with its clinic details.

There is no admin sign-up. Register the account normally, then promote it:

```bash
npm run admin:grant -- someone@example.com
```

## Where things live

| Path | What |
|---|---|
| `data/products.ts` | Product content and the language-neutral facets filters run on |
| `dictionaries/*.json` | All copy, per locale (en, ar, fr, de, ru) |
| `db/schema.ts` | Database tables; `db/migrations/` is generated from it |
| `lib/` | SEO helpers, catalogue localisation, filtering, WhatsApp links |
| `lib/auth.ts` | Auth configuration (Better Auth); `components/auth/` holds the forms |

After changing `db/schema.ts`, run `npm run db:generate` and commit the new
migration file with the change.

## Production (single VPS)

`docker-compose.prod.yml` runs Caddy (automatic TLS), the app and Postgres.
Only Caddy is exposed; the database has no public port.

```bash
# on the server, with SITE_DOMAIN, POSTGRES_PASSWORD, BETTER_AUTH_SECRET and
# NEXT_PUBLIC_ACCOUNTS_ENABLED=true in .env.production
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm migrate
```

To make an account an admin on the server:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm migrate npx tsx db/grant-admin.ts someone@example.com
```
