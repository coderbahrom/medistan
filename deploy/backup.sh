#!/usr/bin/env bash
# Dump the database to a dated, compressed file:  ./deploy/backup.sh
# Meant for cron. Old dumps are removed after KEEP_DAYS.
source "$(dirname "$0")/lib.sh"

BACKUP_DIR="${BACKUP_DIR:-/var/backups/medistan}"
KEEP_DAYS="${KEEP_DAYS:-14}"

mkdir -p "$BACKUP_DIR"
file="$BACKUP_DIR/medistan-$(date -u +%Y%m%d-%H%M%S).sql.gz"

# Written to a temporary name first: a dump that fails half-way never looks
# like a finished backup.
dc exec -T db pg_dump -U medistan --clean --if-exists medistan | gzip > "$file.partial"
gzip -t "$file.partial"
mv "$file.partial" "$file"

find "$BACKUP_DIR" -name 'medistan-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
echo "$file"
