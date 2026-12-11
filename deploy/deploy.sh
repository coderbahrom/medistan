#!/usr/bin/env bash
# Build and start the current checkout:  ./deploy/deploy.sh
# Safe to re-run. Migrations and the seed are both idempotent.
source "$(dirname "$0")/lib.sh"

echo "==> Building images"
dc build app migrate

echo "==> Starting the database"
dc up -d --wait db

echo "==> Applying migrations"
dc run --rm migrate

echo "==> Copying the catalogue into the database (first run only; never touches prices)"
dc run --rm migrate npx tsx db/seed.ts

echo "==> Starting the app and the web server"
dc up -d --wait app
dc up -d caddy

echo "==> Health"
dc exec -T app wget -qO- http://127.0.0.1:3000/api/health
echo
