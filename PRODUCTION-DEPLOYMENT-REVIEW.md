# Production Deployment Review & Checklist
**Target Domain:** incshakti.com
**File Storage:** AWS S3
**Database:** PostgreSQL (AWS RDS recommended)
**Date:** 2025-01-08

---

## 🔴 CRITICAL ISSUES IDENTIFIED

### 1. NGINX Configuration Issues
- ❌ **Admin app basePath conflict**: Admin app uses `/admin` basePath in production, but NGINX also proxies to `/admin`
- ❌ **Missing homepage routing**: New homepage needs proper routing configuration
- ❌ **Upload form routing**: `/form17C` route needs to be configured
- ❌ **Static file serving**: Still references local filesystem instead of S3

### 2. CORS Configuration Issues
- ❌ **Missing production domains**: CORS origins only include localhost
- ❌ **Subdomain support**: No www.incshakti.com support

### 3. Environment Variables Issues
- ❌ **Backend missing production .env**: No .env.production file
- ❌ **S3 credentials not configured**: STORAGE_MODE still set to 'local'
- ❌ **Database URL**: Still pointing to localhost

### 4. Application Routing Issues
- ⚠️ **Upload PWA**: Root path conflicts with admin homepage
- ⚠️ **Admin app**: Homepage button links may not work with basePath

---

## ✅ FIXES APPLIED

### Current Session Changes
1. ✅ Removed dashboard redirect - allows root homepage to load
2. ✅ Added homepage button linking to upload form
3. ✅ Fixed booth status calculation to require manual verification
4. ✅ Fixed image loading with proper URL handling

---

## 📋 PRODUCTION ARCHITECTURE

```
incshakti.com/
├── /                    → Admin Homepage (login not required)
├── /login              → Admin Login
├── /dashboard          → Admin Dashboard (requires auth)
├── /booths             → Booth Management
├── /form17C            → Upload PWA Form
├── /api/*              → Backend API
└── /uploads/*          → S3 Static Files (via CloudFront recommended)
```

---

## 🔧 REQUIRED CONFIGURATION CHANGES

### Files to Create/Update:
1. ✅ nginx.conf (needs updates)
2. ✅ backend/.env.production (to create)
3. ✅ docker-compose.production.yml (to create)
4. ✅ S3 bucket policy (to create)
5. ✅ CloudFront distribution config (recommended)
