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
npm run db:seed      # copy the catalogue into the database (once; safe to re-run)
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
places the order. No payment is taken: the order starts as `pending`.

An admin then sets the shipping cost and moves the order to `confirmed`. That
emails the buyer the total and the payment instructions from the admin
Settings page, and shows both on the buyer's order page until the order is
marked `paid`. Without PayPal the money arrives however the instructions
say, and an admin marks the order paid by hand. After that it is `shipped`
(with a tracking number) and `delivered`.

### PayPal (optional)

With `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET` set, a confirmed order
shows the buyer a "Pay with PayPal" button for its total. The buyer approves
the payment at PayPal and comes back; the money is taken on the server and
the order is marked `paid` by itself, with an email to the buyer and one to
Medistan. Any payment instructions stay under the button as another way to
pay. `PAYPAL_ENV` is `sandbox` (test money, the default) or `live`, and the
keys must belong to that mode. They come from a REST app at
developer.paypal.com.

- The amount is always the order's total in the database. If the total
  changes while the buyer is at PayPal, nothing is taken and they start again.
- A payment PayPal holds (a review, a slow bank payment) leaves the order
  awaiting payment: the buyer is told not to pay again, Medistan is emailed,
  and the admin order page has "Check with PayPal".
- A payment that does not match the order is never marked paid by itself;
  Medistan is emailed to compare it and decide.
- There is no webhook: a held payment is picked up by "Check with PayPal" or
  by marking the order paid, not by itself.
- Medistan's PayPal account is Korean, and PayPal does not let a buyer in
  South Korea pay a Korean account: those buyers are refused at PayPal and
  need the payment instructions instead. To test in the sandbox, use a
  personal sandbox account made for another country.

An order is a snapshot — product names, sizes, prices and the address are
copied in when it is placed. Prices come from the database at that moment,
never from the request. Buyers see their orders, and any tracking number with
a link to the courier, under `/<lang>/account/orders`.

## Email

Sent through [Resend](https://resend.com) when `RESEND_API_KEY` and
`EMAIL_FROM` are set:

- to the buyer — a message when the order is placed and each time its status
  changes, in the language they ordered in. A confirmed order carries the
  total and how to pay; a shipped order carries its tracking link;
- to Medistan — a notice for every new order, to `ORDER_NOTIFY_EMAIL` or, if
  that is empty, to every admin account;
- password reset — `/<lang>/forgot-password`. A reset signs out every existing
  session of that account.

The sending address is not a mailbox, so replies go elsewhere: a buyer's reply
reaches `EMAIL_REPLY_TO` (the contact address on the site if that is empty),
and a reply to a new-order notice goes to the buyer.

Without the two settings nothing is sent. In development each message is
written to `./.outbox` as JSON instead, which is how to see what would go out.
Email is best effort: an order is never refused because a message failed.

## Admin

`/admin` — English only, no locale prefix, admins only (a 404 for any other
signed-in account).

- **Overview** — new orders, sales, customers, carts not ordered yet, best
  sellers, and a list of what needs attention.
- **Orders** — every order by stage (new, awaiting payment, paid, shipped,
  delivered, cancelled), searchable by number, clinic or email, with the status, shipping
  cost, courier and tracking number to fill in as it moves along. "Draft"
  lists the carts of signed-in customers that have not been ordered. The
  sidebar shows how many orders are still new.
- **Products** — the catalogue: add a product, edit its name, photo, text,
  certificates line, specifications, sizes, filter facets and translations,
  hide it from the site, or delete it. A change shows on the site at once.
- **Prices** — the dentist price of every product size, in USD, and whether
  the size is on sale. An empty price means "price on request".
- **Customers** — every registered account with its clinic details and what
  it has ordered. An admin can make another account an admin here, or remove
  that access; nobody can remove their own.
- **Settings** — the payment instructions a buyer receives when an order is
  confirmed. Empty until someone fills them in; the buyer is then told the
  details will follow by email. Also says whether PayPal is on, and in which
  mode.

There is no admin sign-up. The first admin is made from the command line:
register the account normally, then promote it. After that, further admins
are made on the Customers page.

```bash
npm run admin:grant -- someone@example.com
```

## The catalogue

With a database the catalogue lives in the `products` table and is edited
under `/admin/products`; the sizes are the rows of `product_variants`, and
uploaded photos are stored in the `media` table (so the database backup is
the whole backup) and served from `/media/<file>`. Pages that show products
are rendered per request, so an edit needs no deploy.

`data/products.ts` and the `catalog` section of the dictionaries are the
original catalogue. `npm run db:seed` copies them into the database the first
time and never again: after that, editing those files changes nothing on a
site with a database. They remain the catalogue of a build without one
(`NEXT_PUBLIC_ACCOUNTS_ENABLED` off), which is prerendered as before.

`lib/catalogue.ts` is the one place the site reads products from.

## Where things live

| Path | What |
|---|---|
| `data/products.ts` | The original catalogue and the fallback without a database — see above |
| `dictionaries/*.json` | All copy, per locale (en, ar, fr, de, ru) |
| `db/schema.ts` | Database tables; `db/migrations/` is generated from it |
| `lib/` | SEO helpers, catalogue localisation, filtering, WhatsApp links |
| `lib/auth.ts` | Auth configuration (Better Auth); `components/auth/` holds the forms |

After changing `db/schema.ts`, run `npm run db:generate` and commit the new
migration file with the change.

## Production (single VPS)

`docker-compose.prod.yml` runs Caddy (automatic TLS), the app and Postgres.
Only Caddy is exposed; the database has no public port. The step-by-step
guide — first-time server setup, deploying, backups and moving the domain —
is in [deploy/README.md](deploy/README.md).

```bash
./deploy/deploy.sh    # build, migrate, sync sizes, start
./deploy/backup.sh    # dump the database to /var/backups/medistan
```

CI (`.github/workflows/ci.yml`) runs types, lint, the migrations against an
empty database and a production build on every pull request.
