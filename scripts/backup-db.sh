#!/usr/bin/env bash
# Dump the WordPress database from the SMF-DB container to backup/.
# wp_users is excluded (emails + password hashes) so db-latest.sql is safe to commit.
# Credentials are read from inside the container, never from the host command line.
set -euo pipefail
cd "$(dirname "$0")/.."
out="backup/db-$(date +%Y%m%d-%H%M%S).sql"
docker exec SMF-DB sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysqldump --skip-lock-tables --skip-masking-policies --set-gtid-purged=OFF --ignore-table="$MYSQL_DATABASE.wp_users" --no-tablespaces -u"$MYSQL_USER" "$MYSQL_DATABASE"' > "$out" || { rm -f "$out"; exit 1; }
cp "$out" backup/db-latest.sql
# keep the 10 most recent timestamped dumps
ls -1t backup/db-2*.sql | tail -n +11 | xargs -r rm --
echo "Wrote $out ($(du -h "$out" | cut -f1))"
