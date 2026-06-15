#!/bin/bash
# Backup script for MongoDB on homeserv App
# Usage: ./backup-mongo.sh

set -e

# Configuration
VERSION=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="./backups/mongodb"
BUCKET_NAME="homeserv-backups"
S3_PATH="s3://${BUCKET_NAME}/mongodb/${VERSION}"
RETENTION_DAYS=30

mkdir -p "${BACKUP_DIR}"

echo "Starting MongoDB backup for ${VERSION}..."

# Run mongodump (assuming running in docker or local)
docker exec homeserv-mongo mongodump \
  --username homeserv \
  --password homeserv_secret \
  --authenticationDatabase admin \
  --db homeserv \
  --archive="${BACKUP_DIR}/homeserv_${VERSION}.gz" \
  --gzip

echo "Backup created: ${BACKUP_DIR}/homeserv_${VERSION}.gz"

# Upload to S3 if AWS CLI is configured
if command -v aws &> /dev/null; then
    echo "Uploading to S3..."
    aws s3 cp "${BACKUP_DIR}/homeserv_${VERSION}.gz" "${S3_PATH}.gz"
    echo "Uploaded to ${S3_PATH}.gz"
    
    # Cleanup old backups from S3
    echo "Cleaning up old backups (retention: ${RETENTION_DAYS} days)..."
    # aws s3 ls ${S3_PATH} | ... (omitted for brevity)
fi

# Cleanup local backup
# find "${BACKUP_DIR}" -type f -mtime +7 -delete

echo "Backup complete!"

