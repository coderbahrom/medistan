# Deploying Medistan to a server

One server runs everything: Caddy (HTTPS) → the Next.js app → PostgreSQL, all
in Docker. The whole procedure below was rehearsed end to end on a local copy
of this stack, including losing the data and restoring it from a backup.

## 1. What to buy

- **Server:** 2 vCPU, 4 GB RAM, 40 GB disk, Ubuntu 24.04, in Europe (Germany
  or Finland suits both Europe and the Gulf). Turn on the provider's own
  server backups as well — they are cheap and independent of ours.
- **Nothing else.** The domain is already owned; TLS certificates are free and
  automatic.

## 2. Prepare the server (once)

```bash
ssh root@SERVER_IP
git clone https://github.com/coderbahrom/medistan.git /opt/medistan
cd /opt/medistan
bash deploy/setup-server.sh
```

The script installs Docker, opens only SSH and ports 80/443, turns on
automatic security updates and adds swap. It is safe to run again.

## 3. Configure

```bash
cd /opt/medistan
cp .env.production.example .env.production
nano .env.production
```

Fill in `POSTGRES_PASSWORD` (`openssl rand -hex 24`) and `BETTER_AUTH_SECRET`
(`openssl rand -base64 32`). Keep a copy of this file somewhere safe: without
`BETTER_AUTH_SECRET` every signed-in session is lost, and without the database
password a restored backup cannot be opened by the app.

For email, create a Resend account, verify the sending domain there (it gives
you DNS records to add), and set `RESEND_API_KEY` and `EMAIL_FROM`. Until
then the site works but sends nothing: no order confirmations, and nobody can
reset a password.

For "Continue with Google", create an OAuth client in Google Cloud Console
(APIs & Services → Credentials → Create credentials → OAuth client ID → Web
application) with the authorised redirect URI
`https://<SITE_DOMAIN>/api/auth/callback/google`, and set `GOOGLE_CLIENT_ID`
and `GOOGLE_CLIENT_SECRET`. Each domain the site is served on needs its own
redirect URI in that client. Leave both empty and the button is not shown.

**The admin section on a host of its own (recommended).** Point a second
name, for example `admin.medistan.co.kr`, at the server (an `A` record with the
same IP address) and set `ADMIN_DOMAIN=admin.medistan.co.kr` in
`.env.production`. From the next deploy:

- `/admin` answers only on that host; on the store's address it redirects
  there, and the admin host serves nothing of the store.
- The admin host has its own sign-in page and its own session. Being signed in
  on the store does not sign you in to the admin section, and the other way
  round.
- If admins sign in with Google, add
  `https://<ADMIN_DOMAIN>/api/auth/callback/google` to the OAuth client's
  redirect URIs as well.

Set the DNS record before the deploy: Caddy asks for the certificate as soon
as it starts with the new name. Without `ADMIN_DOMAIN` the admin section
stays at `/admin` on the store's address.

**Try it on a test address first.** Point a spare name such as
`new.medistan.co.kr` at the server, set `SITE_DOMAIN=new.medistan.co.kr`, and
leave the real domain on the current host until everything below works.

## 4. Deploy

```bash
./deploy/deploy.sh
```

It builds the images, applies database migrations, syncs the product sizes
(never touching prices) and starts everything. The last line it prints should
be `{"status":"ok","db":"ok"}`. Run the same command after every `git pull`.

Then make yourself an admin. Register on the site as usual, and:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production \
  run --rm migrate npx tsx db/grant-admin.ts you@example.com
```

Sign in, open `/admin`, and enter the prices.

## 5. Backups

```bash
./deploy/backup.sh
```

writes a compressed dump to `/var/backups/medistan` and deletes dumps older
than 14 days. Schedule it nightly:

```bash
( crontab -l 2>/dev/null; echo "30 2 * * * /opt/medistan/deploy/backup.sh >> /var/log/medistan-backup.log 2>&1" ) | crontab -
```

Copy the dumps off the server from time to time; a backup that lives only on
the machine it protects is lost with it.

To restore — this overwrites the current database:

```bash
./deploy/restore.sh /var/backups/medistan/medistan-YYYYMMDD-HHMMSS.sql.gz
```

## 6. Moving the real domain

1. Check the test address thoroughly: register, add to cart, place an order,
   update it in the admin section, pay.
2. If buyers sign in with Google, add
   `https://medistan.co.kr/api/auth/callback/google` to the OAuth client's
   redirect URIs.
3. A day ahead, lower the TTL of the domain's DNS records (to 5 minutes, say),
   so that the move, or moving back, takes effect quickly.
4. In `.env.production` set `SITE_DOMAIN=medistan.co.kr` and list the other
   names of the site, the test address included:
   `REDIRECT_DOMAINS=www.medistan.co.kr, new.medistan.co.kr`.
5. Point the DNS records of `medistan.co.kr` and `www.medistan.co.kr` at the
   server (`A` records with its IP address).
6. Once DNS has moved, run `./deploy/deploy.sh`. Caddy fetches the
   certificates on start; a name whose DNS has not arrived yet is retried
   until it has.
7. Leave the old deployment in place for a few days. Moving the DNS records
   back is the rollback.

Everyone signed in on the test address has to sign in once more on the real
one: a session belongs to the name it was made on.

## Everyday commands

```bash
cd /opt/medistan
alias dc='docker compose -f docker-compose.prod.yml --env-file .env.production'

dc ps                  # what is running
dc logs -f app         # application log
dc logs -f caddy       # web server and certificate log
dc restart app
```
