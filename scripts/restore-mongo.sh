#!/bin/bash
# Restore script for MongoDB on homeserv App
# Usage: ./restore-mongo.sh <backup_file_path>

set -e

BACKUP_FILE=$1

if [ -z "$BACKUP_FILE" ]; then
    echo "Usage: ./restore-mongo.sh <backup_file_path>"
    exit 1
fi

if [ ! -f "$BACKUP_FILE" ]; then
    echo "Error: Backup file not found: $BACKUP_FILE"
    exit 1
fi

echo "Restoring MongoDB from $BACKUP_FILE..."

# Assuming running in docker
docker exec -i homeserv-mongo mongorestore \
  --username homeserv \
  --password homeserv_secret \
  --authenticationDatabase admin \
  --db homeserv \
  --archive \
  --gzip \
  --drop < "$BACKUP_FILE"

echo "Restore complete!"

