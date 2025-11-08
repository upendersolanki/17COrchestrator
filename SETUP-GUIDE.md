# Local Production Mirror - Setup Guide

This is a complete copy of your production environment for local testing and debugging.

## What's Included

- ✅ All source code (backend, admin-app, upload-pwa, shared)
- ✅ Production database (production-backup.sql)
- ✅ Production configuration (.env with production credentials)
- ✅ Docker Compose for PostgreSQL and Redis
- ✅ Separate ports to avoid conflicts with main development

## Key Differences from Main Dev Environment

| Component | Main Dev | Production Mirror |
|-----------|----------|-------------------|
| PostgreSQL | Port 5432 | Port 5433 |
| Redis | Port 6379 | Port 6380 |
| Backend | Port 3000 | Port 4000 |
| Admin App | Port 3001 | Port 4001 |
| Upload PWA | Port 3002 | Port 4002 |
| Database User | form17c_user | form17c_prod |
| JWT Secret | Development | Production |

## Quick Start

### 1. Start PostgreSQL and Redis

```powershell
cd "C:\Users\UpenderSolanki\Desktop\Form 17C\local-production-mirror"
docker compose up -d
```

Wait for services to be ready:
```powershell
docker ps  # Check containers are healthy
```

### 2. Import Production Database

```powershell
# Import the database
Get-Content production-backup.sql | docker exec -i form17c-postgres-local-prod psql -U form17c_prod -d form17c

# Verify import
docker exec -it form17c-postgres-local-prod psql -U form17c_prod -d form17c -c "SELECT COUNT(*) FROM users;"
```

### 3. Start Backend API

```powershell
cd backend
npm install
npm run start:dev
```

Backend will start on **http://localhost:4000**

### 4. Start Admin App

```powershell
# In a new terminal
cd admin-app
npm install
npm run dev
```

Admin app will start on **http://localhost:4001**

### 5. Start Upload PWA

```powershell
# In a new terminal
cd upload-pwa
npm install
npm run dev
```

Upload PWA will start on **http://localhost:4002**

## Verify Everything Works

### Test Endpoints

```powershell
# Backend health
curl http://localhost:4000/api/health

# Admin app
Start-Process "http://localhost:4001"

# Upload PWA
Start-Process "http://localhost:4002"
```

### Check Database Connection

```powershell
docker exec -it form17c-postgres-local-prod psql -U form17c_prod -d form17c

# Inside psql:
\dt  # List tables
SELECT * FROM users LIMIT 5;
\q  # Quit
```

## Debugging Production Issues

### 1. Reproduce the Issue

Test the broken feature locally with production data.

### 2. Check Logs

```powershell
# Backend logs (in backend terminal)
# Admin app logs (in admin-app terminal)
# Upload PWA logs (in upload-pwa terminal)

# Database logs
docker logs form17c-postgres-local-prod

# Redis logs
docker logs form17c-redis-local-prod
```

### 3. Make Fixes

Edit code in this folder and test immediately.

### 4. Test Thoroughly

Test all affected features with production data.

## Deploying Fixes to Production

Once fixes are tested:

### 1. Copy fixes to main project

```powershell
# Copy fixed files back to main project
Copy-Item -Path ".\backend\src\..." -Destination "..\backend\src\..." -Force
# Repeat for other changed files
```

### 2. Rebuild Docker images

```powershell
cd..  # Back to main project
docker build -f backend/Dockerfile -t form17c-backend:latest .
docker build -f admin-app/Dockerfile -t form17c-admin-app:latest --build-arg NEXT_PUBLIC_API_URL=https://incshakti.com/api --build-arg NEXT_PUBLIC_APP_URL=https://incshakti.com .
docker build -f upload-pwa/Dockerfile -t form17c-upload-pwa:latest --build-arg NEXT_PUBLIC_API_URL=https://incshakti.com/api .
```

### 3. Push to ECR

```powershell
.\push-to-ecr.ps1
```

### 4. Update Production

```powershell
aws ssm send-command `
  --instance-ids i-07dc58d9c31bd16a2 `
  --document-name "AWS-RunShellScript" `
  --parameters 'commands=["cd /opt/form17c && docker compose pull && docker compose up -d"]' `
  --region us-east-2
```

### 5. Verify Production

```powershell
Start-Sleep -Seconds 30
curl https://incshakti.com/api/health
```

## Resetting the Environment

### Reset Database Only

```powershell
# Stop services
docker compose down

# Remove database volume
docker volume rm local-production-mirror_postgres_prod_data

# Restart and reimport
docker compose up -d
Start-Sleep -Seconds 15
Get-Content production-backup.sql | docker exec -i form17c-postgres-local-prod psql -U form17c_prod -d form17c
```

### Complete Reset

```powershell
# Stop all services
docker compose down -v

# Clean node_modules
Remove-Item -Recurse -Force backend/node_modules, admin-app/node_modules, upload-pwa/node_modules -ErrorAction SilentlyContinue

# Restart from step 1
```

## Important Notes

### Database Credentials

- User: `form17c_prod`
- Password: `AGPadc8beLZw0i50GIsFCGJkYsdKBppP`
- Database: `form17c`

### JWT Tokens

This environment uses the production JWT secret, so tokens from production will work here and vice versa.

### SMS/Email Testing

**WARNING**: This environment uses production SMS and email API keys. Be very careful when testing features that send messages!

Consider temporarily disabling these in .env:
```
GUPSHUP_API_KEY=disabled_for_testing
FAST2SMS_API_KEY=disabled_for_testing
```

### S3 Access

The environment can read from production S3 buckets. For writes, consider:
- Using a test bucket
- Or disabling S3 operations temporarily

## Troubleshooting

### Port Already in Use

If ports 4000-4002 are in use:
1. Edit .env and change BACKEND_PORT, ADMIN_PORT, UPLOAD_PORT
2. Update NEXT_PUBLIC_API_URL accordingly
3. Restart services

### Database Connection Failed

```powershell
# Check PostgreSQL is running
docker ps | findstr postgres

# Check PostgreSQL logs
docker logs form17c-postgres-local-prod

# Verify credentials in .env match docker-compose.yml
```

### Backend Can't Start

```powershell
# Check all dependencies are installed
cd backend
npm install

# Check DATABASE_URL in .env:
# postgresql://form17c_prod:AGPadc8beLZw0i50GIsFCGJkYsdKBppP@localhost:5433/form17c
```

### Admin/Upload App Build Errors

```powershell
# Clear Next.js cache
Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue

# Reinstall dependencies
Remove-Item -Recurse -Force node_modules
npm install

# Rebuild
npm run dev
```

## Getting Fresh Production Data

To get the latest production database:

```powershell
cd..  # Back to main project
.\download-production-db.ps1
# Copy the new SQL file to local-production-mirror/
Copy-Item production-backup-*.sql local-production-mirror/production-backup.sql -Force
```

Then reimport as shown in step 2 above.

---

**Happy Debugging!** 🐛🔧
