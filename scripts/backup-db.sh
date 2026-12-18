#!/bin/sh
# Sauvegarde quotidienne de Postgres (à lancer par le cron de l'hôte, pas de worker) :
#   0 4 * * * /opt/hau-photo/scripts/backup-db.sh
# Les photos sont déjà sur S3 ; seule la base est à sauvegarder.
set -eu
cd "$(dirname "$0")/.."
. ./.env
mkdir -p backups
docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner | gzip > "backups/db-$(date +%F).sql.gz"
# Rétention 14 jours (RGPD : pas de conservation indéfinie des sauvegardes)
find backups -name 'db-*.sql.gz' -mtime +14 -delete
