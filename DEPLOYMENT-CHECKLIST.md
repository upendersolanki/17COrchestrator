# Deployment Checklist - Booth Functionality Fix

## Issue Summary
**Date Identified**: 2025-11-05
**Environment**: Production (incshakti.com)
**Symptoms**:
- Booth links not displaying
- Unable to delete booths
- Clicking on booth rows does nothing
- Error in backend logs: `column Booth__Booth_uploads.manual_verified does not exist`

## Root Cause
The production database schema is out of sync with the code. The `uploads` table is missing manual verification columns that were added to the entity definition but never migrated to production.

## Files Changed

### 1. Database Schema (CRITICAL - Must run BEFORE code deployment)
**File**: `MIGRATION-001-add-manual-verification-columns.sql`
- Adds 5 new columns to `uploads` table
- Safe to run (uses `IF NOT EXISTS`)
- Tested in local production mirror

### 2. Configuration Fix
**File**: `backend/.env`
- Fixed `NEXT_PUBLIC_API_URL` (was port 4000, now 3000)
- Fixed `ADMIN_APP_URL` (was port 4001, now 3001)
- Fixed `UPLOAD_PWA_URL` (was port 4002, now 3002)
- Fixed `CORS_ORIGINS` to match actual ports
- Added explicit `PORT=3000` setting

## Deployment Steps

### Step 1: Backup Production Database
```bash
# SSH into EC2 instance
ssh -i your-key.pem ubuntu@incshakti.com

# Create backup
docker exec form17c-postgres pg_dump -U form17c_prod form17c > backup-pre-migration-$(date +%Y%m%d-%H%M%S).sql
gzip backup-pre-migration-*.sql

# Upload to S3 for safety
aws s3 cp backup-pre-migration-*.sql.gz s3://form17c-backups-incshakti/manual-backups/
```

### Step 2: Apply Database Migration
```bash
# Copy migration file to server
scp -i your-key.pem MIGRATION-001-add-manual-verification-columns.sql ubuntu@incshakti.com:/tmp/

# SSH into server
ssh -i your-key.pem ubuntu@incshakti.com

# Apply migration
docker exec -i form17c-postgres psql -U form17c_prod -d form17c < /tmp/MIGRATION-001-add-manual-verification-columns.sql

# Verify columns were added
docker exec form17c-postgres psql -U form17c_prod -d form17c -c "SELECT column_name FROM information_schema.columns WHERE table_name='uploads' AND column_name LIKE 'manual%';"
```

### Step 3: Deploy Updated Code
```bash
# The backend/.env configuration changes are already in production code
# No additional code changes needed - just restart services to pick up any cached changes

# Restart backend service
docker restart form17c-backend

# Monitor logs for any errors
docker logs -f form17c-backend --tail 100
```

### Step 4: Verify Fix
1. Open admin panel at https://incshakti.com/admin
2. Navigate to Booths page
3. Test the following:
   - ✓ Booth list displays properly
   - ✓ Clicking a booth opens booth details
   - ✓ "Get Booth Link" button works and displays URL
   - ✓ Delete booth functionality works
4. Check backend logs for absence of `manual_verified` errors

### Step 5: Post-Deployment Validation
```bash
# Check backend health
curl https://incshakti.com/api/health

# Verify no errors in logs
docker logs form17c-backend --tail 200 | grep -i error

# Test booth API endpoint directly
curl -H "Authorization: Bearer YOUR_TOKEN" https://incshakti.com/api/booths
```

## Rollback Plan

If issues occur:

### Option 1: Rollback Database Only (if code is fine)
```bash
# Restore from backup
gunzip backup-pre-migration-*.sql.gz
docker exec -i form17c-postgres psql -U form17c_prod -d form17c < backup-pre-migration-*.sql

# Remove the added columns
docker exec -i form17c-postgres psql -U form17c_prod -d form17c <<EOF
ALTER TABLE uploads
DROP COLUMN IF EXISTS manual_verified,
DROP COLUMN IF EXISTS manual_is_valid,
DROP COLUMN IF EXISTS manual_verified_at,
DROP COLUMN IF EXISTS manual_verified_by,
DROP COLUMN IF EXISTS manual_remarks;
EOF
```

### Option 2: Full Rollback
```bash
# Restore full database from S3 backup
aws s3 cp s3://form17c-backups-incshakti/latest-backup.sql.gz .
gunzip latest-backup.sql.gz
docker exec -i form17c-postgres psql -U form17c_prod -d form17c < latest-backup.sql
```

## Testing Evidence

### Local Testing Results
- ✓ Migration applied successfully to local production mirror
- ✓ Backend starts without errors
- ✓ Booth API endpoints respond correctly
- ✓ All 5 manual verification columns added
- ✓ Existing data unaffected

### Local Environment Details
- Database: PostgreSQL 16 (local port 5433)
- Backend: Running on port 3000
- Admin App: Running on port 3001
- Upload PWA: Running on port 3002

## Related Files
- `backend/src/entities/upload.entity.ts` - Entity definition with manual verification fields (lines 90-104)
- `local-production-mirror/backend/.env` - Fixed configuration
- `MIGRATION-001-add-manual-verification-columns.sql` - SQL migration script

## Notes
- This migration is **backwards compatible** - existing rows will have NULL values for new columns
- The `IF NOT EXISTS` clause ensures the migration is idempotent (can be run multiple times safely)
- No application downtime required - columns are nullable
- Estimated migration time: < 5 seconds (depending on table size)

## Sign-off
- [ ] Migration tested in local production mirror
- [ ] Backup created before migration
- [ ] Migration applied to production
- [ ] Code deployment verified
- [ ] Booth functionality tested in production
- [ ] Logs checked for errors
- [ ] Deployment documented

**Deployed by**: _________________
**Date**: _________________
**Time**: _________________
