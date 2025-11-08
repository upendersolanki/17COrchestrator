# Environment Files Guide

## 📋 Overview

This project uses separate environment files for **Development** and **Production** environments.

---

## 🗂️ File Structure

### Files in Repository (Committed to Git)

| File | Purpose | Safe to Commit |
|------|---------|----------------|
| `.env.example` | **Development template** with placeholders | ✅ YES |
| `.env.production.template` | **Production template** with placeholders | ✅ YES |
| `.gitignore` | Prevents committing secrets | ✅ YES |

### Files with Real Credentials (NOT in Git)

| File | Purpose | Committed to Git |
|------|---------|------------------|
| `.env` | **Development** with real credentials | ❌ NO (ignored) |
| `.env.production` | **Production** with real credentials | ❌ NO (ignored) |
| `*.pem` | SSL certificates and keys | ❌ NO (ignored) |

---

## 🚀 Setup Instructions

### For Development (Local)

1. **Copy the template:**
   ```bash
   cp .env.example .env
   ```

2. **Generate secrets:**
   ```bash
   # Generate JWT secret (64 bytes)
   node -e "console.log(require('crypto').randomBytes(64).toString('base64'))"

   # Generate link signing secret (32 bytes)
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

3. **Edit `.env` with your values:**
   - Replace `<GENERATE_RANDOM_PASSWORD>` with a strong password
   - Replace `<GENERATE_64_BYTE_BASE64_SECRET>` with generated JWT secret
   - Replace `<GENERATE_32_BYTE_BASE64_SECRET>` with generated link signing secret
   - Update database credentials if needed

4. **Configuration:**
   - `NODE_ENV=development`
   - `STORAGE_MODE=local` (files stored locally)
   - `DATABASE_URL=postgresql://localhost:5432/form17c_dev`
   - `CORS_ORIGINS=http://localhost:3001,http://localhost:3002`

---

### For Production (AWS)

1. **Copy the template:**
   ```bash
   cp .env.production.template .env.production
   ```

2. **Generate NEW production secrets:**
   ```bash
   # IMPORTANT: Generate NEW secrets for production (don't reuse dev secrets!)

   # JWT secret (64 bytes)
   node -e "console.log(require('crypto').randomBytes(64).toString('base64'))"

   # Link signing secret (32 bytes)
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

   # Session secret (32 bytes)
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

3. **Edit `.env.production` with your values:**
   - `<RDS_ENDPOINT>` → Your AWS RDS PostgreSQL endpoint
   - `<ELASTICACHE_ENDPOINT>` → Your AWS ElastiCache Redis endpoint
   - `<STRONG_PRODUCTION_PASSWORD>` → Strong database password (32+ chars)
   - `<GENERATE_NEW_64_BYTE_BASE64_SECRET>` → Generated JWT secret
   - `<GENERATE_NEW_32_BYTE_BASE64_SECRET>` → Generated link signing secret
   - SMS API keys (Gupshup or Fast2SMS)
   - Gemini API key (if using AI features)

4. **Configuration:**
   - `NODE_ENV=production`
   - `STORAGE_MODE=s3` (files stored in AWS S3)
   - `DATABASE_URL=postgresql://form17c_admin:<PASSWORD>@<RDS_ENDPOINT>:5432/form17c_production`
   - `CORS_ORIGINS=https://incshakti.com,https://www.incshakti.com`
   - `BASE_URL=https://incshakti.com`

---

## 🔒 Security Best Practices

### ✅ DO:
- ✅ Use `.env.example` and `.env.production.template` for documentation
- ✅ Generate NEW secrets for each environment
- ✅ Use strong passwords (32+ characters)
- ✅ Keep `.env` and `.env.production` files ONLY on your server
- ✅ Use IAM roles on EC2 instead of AWS access keys
- ✅ Rotate secrets regularly (every 90 days)

### ❌ DON'T:
- ❌ NEVER commit `.env` or `.env.production` to Git
- ❌ NEVER share secrets via email or chat
- ❌ NEVER reuse development secrets in production
- ❌ NEVER commit files with `*.pem` extension
- ❌ NEVER hardcode credentials in source code

---

## 📁 Environment Files by Service

### Backend (`backend/.env`)
- Database connection
- Redis connection
- JWT secrets
- AWS/S3 credentials
- SMS provider keys
- AI API keys

### Admin App (`admin-app/.env.local`)
- `NEXT_PUBLIC_API_URL` - Backend API URL

### Upload PWA (`upload-pwa/.env.local`)
- `NEXT_PUBLIC_API_URL` - Backend API URL

---

## 🔄 When Deploying from Git

1. **Clone the repository:**
   ```bash
   git clone https://github.com/YOUR_USERNAME/form17c-production.git
   cd form17c-production
   ```

2. **Set up environment files:**
   ```bash
   # For production
   cp .env.production.template .env.production
   nano .env.production  # Edit with real values
   ```

3. **Verify secrets are NOT in Git:**
   ```bash
   git status  # Should NOT show .env or .env.production
   ```

4. **Deploy:**
   ```bash
   docker-compose -f docker-compose.production.yml up -d
   ```

---

## 📝 Example Values

### Development (`.env`)
```bash
NODE_ENV=development
DATABASE_URL=postgresql://user:pass@localhost:5432/form17c_dev
STORAGE_MODE=local
CORS_ORIGINS=http://localhost:3001,http://localhost:3002
```

### Production (`.env.production`)
```bash
NODE_ENV=production
DATABASE_URL=postgresql://form17c_admin:StrongPass123!@form17c.abc.us-east-2.rds.amazonaws.com:5432/form17c_production
STORAGE_MODE=s3
S3_BUCKET_UPLOADS=form17c-uploads-incshakti
CORS_ORIGINS=https://incshakti.com,https://www.incshakti.com
BASE_URL=https://incshakti.com
```

---

## 🆘 Troubleshooting

### Issue: "Environment variable not found"
**Solution:** Make sure you've copied and edited `.env` or `.env.production`

### Issue: "Database connection failed"
**Solution:** Check `DATABASE_URL` format and credentials

### Issue: "CORS error in browser"
**Solution:** Verify `CORS_ORIGINS` matches your frontend URL

### Issue: "S3 upload failed"
**Solution:**
1. Check `STORAGE_MODE=s3` in production
2. Verify IAM role has S3 permissions
3. Confirm bucket name is correct

---

## 📚 Related Documentation

- **Deployment Guide:** [DEPLOYMENT-FROM-SCRATCH.md](./DEPLOYMENT-FROM-SCRATCH.md)
- **AWS Setup:** [AWS-DEPLOYMENT-GUIDE.md](./AWS-DEPLOYMENT-GUIDE.md)
- **Quick Reference:** [QUICK-DEPLOYMENT-CHECKLIST.md](./QUICK-DEPLOYMENT-CHECKLIST.md)

---

**Last Updated:** 2025-01-08
