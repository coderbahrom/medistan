#!/usr/bin/env bash
# Replace the database with a dump made by backup.sh:  ./deploy/restore.sh <file.sql.gz>
# Everything currently in the database is overwritten.
source "$(dirname "$0")/lib.sh"

file="${1:-}"
if [ -z "$file" ] || [ ! -f "$file" ]; then
  echo "Usage: ./deploy/restore.sh <file.sql.gz>" >&2
  exit 1
fi

if [ "${CONFIRM:-}" != "yes" ]; then
  read -r -p "This overwrites the current database with $file. Type 'yes' to continue: " answer
  [ "$answer" = "yes" ] || { echo "Cancelled."; exit 1; }
fi

gzip -t "$file"
gunzip -c "$file" | dc exec -T db psql -U medistan -d medistan -v ON_ERROR_STOP=1 --quiet
echo "Restored from $file"
