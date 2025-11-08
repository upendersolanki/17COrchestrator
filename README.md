# Form 17C - Election Monitoring System

A comprehensive web application for monitoring and managing Form 17C submissions during elections, built with modern technologies and designed for production deployment on AWS.

## 🌐 Live Deployment

**Production URL:** https://incshakti.com

- **Admin Dashboard:** https://incshakti.com/admin
- **Upload Form:** https://incshakti.com/form17C
- **API Endpoint:** https://incshakti.com/api

---

## 📋 Overview

Form 17C is a full-stack election monitoring platform that allows:
- Booth-level data collection and verification
- Image upload and validation
- Real-time status tracking
- Manual verification workflow
- SMS notifications to booth contacts
- Administrative dashboard for monitoring and management

---

## 🏗️ Architecture

### Tech Stack

**Backend:**
- NestJS (Node.js framework)
- PostgreSQL (Database)
- TypeORM (ORM)
- Redis (Caching)
- AWS S3 (File storage)

**Frontend:**
- Next.js 14 (App Router)
- React 18
- TypeScript
- TailwindCSS
- shadcn/ui components
- React Query

**Infrastructure:**
- Docker & Docker Compose
- NGINX (Reverse proxy)
- AWS EC2, RDS, ElastiCache, S3
- Let's Encrypt SSL

### Project Structure

```
form17c-production/
├── backend/                 # NestJS API server
│   ├── src/
│   │   ├── modules/        # Feature modules
│   │   ├── config/         # Configuration
│   │   └── migrations/     # Database migrations
│   └── Dockerfile
│
├── admin-app/              # Next.js admin dashboard
│   ├── src/
│   │   ├── app/           # App router pages
│   │   ├── components/    # React components
│   │   └── lib/           # Utilities
│   └── Dockerfile
│
├── upload-pwa/            # Next.js upload form (PWA)
│   ├── src/
│   │   ├── app/           # App router pages
│   │   └── components/    # React components
│   └── Dockerfile
│
├── shared/                 # Shared types and utilities
│   └── src/
│
├── scripts/                # Utility scripts
│   ├── create-admin.js    # Create admin user
│   ├── check-admin.js     # Check admin credentials
│   └── reset-*.js         # Admin management scripts
│
├── docker-compose.yml              # Development compose
├── docker-compose.production.yml   # Production compose
├── nginx.conf                      # NGINX configuration
├── .env.example                    # Development env template
├── .env.production.template        # Production env template
└── .gitignore                      # Git ignore rules
```

---

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm
- Docker and Docker Compose
- PostgreSQL 16
- Redis 7

### Local Development Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/YOUR_USERNAME/form17c-production.git
   cd form17c-production
   ```

2. **Set up environment variables:**
   ```bash
   cp .env.example .env
   # Edit .env with your development credentials
   ```

3. **Install dependencies:**
   ```bash
   # Backend
   cd backend && npm install

   # Admin App
   cd ../admin-app && npm install

   # Upload PWA
   cd ../upload-pwa && npm install
   ```

4. **Start services with Docker:**
   ```bash
   docker-compose up -d
   ```

5. **Run database migrations:**
   ```bash
   cd backend
   npm run migration:run
   ```

6. **Create admin user:**
   ```bash
   node scripts/create-admin.js
   ```

7. **Access the application:**
   - Admin Dashboard: http://localhost:3001/admin
   - Upload Form: http://localhost:3002/form17C
   - API: http://localhost:3000/api

---

## 🌐 Production Deployment

For complete production deployment instructions, see:

- **📘 [DEPLOYMENT-FROM-SCRATCH.md](./DEPLOYMENT-FROM-SCRATCH.md)** - Complete step-by-step guide (500+ lines)
- **📗 [AWS-DEPLOYMENT-GUIDE.md](./AWS-DEPLOYMENT-GUIDE.md)** - AWS-specific setup
- **📙 [QUICK-DEPLOYMENT-CHECKLIST.md](./QUICK-DEPLOYMENT-CHECKLIST.md)** - Quick reference
- **📕 [ENV-FILES-README.md](./ENV-FILES-README.md)** - Environment configuration guide

### Quick Production Setup

1. **Create AWS Resources:**
   - S3 buckets (uploads + backups)
   - RDS PostgreSQL database
   - ElastiCache Redis cluster
   - EC2 instance with IAM role

2. **Configure Environment:**
   ```bash
   cp .env.production.template .env.production
   # Edit with your AWS credentials
   ```

3. **Deploy with Docker:**
   ```bash
   docker-compose -f docker-compose.production.yml up -d
   ```

4. **Setup SSL:**
   ```bash
   docker-compose -f docker-compose.production.yml run --rm certbot certonly \
     --webroot --webroot-path=/var/www/certbot \
     -d incshakti.com -d www.incshakti.com
   ```

5. **Configure DNS:**
   Point your domain to EC2 public IP via Route 53

---

## 🔧 Development

### Running Individual Services

**Backend:**
```bash
cd backend
npm run dev
```

**Admin App:**
```bash
cd admin-app
npm run dev
```

**Upload PWA:**
```bash
cd upload-pwa
npm run dev
```

### Database Migrations

**Create new migration:**
```bash
cd backend
npm run migration:create -- src/migrations/MigrationName
```

**Run migrations:**
```bash
npm run migration:run
```

**Revert migration:**
```bash
npm run migration:revert
```

### Useful Scripts

Located in `scripts/` directory:

- `create-admin.js` - Create a new admin user
- `check-admin.js` - Verify admin credentials
- `reset-admin-login.js` - Reset admin password
- `reset-existing-admin.js` - Update existing admin
- `update-admin-password.js` - Change admin password

**Usage:**
```bash
node scripts/create-admin.js
```

---

## 📊 Features

### Admin Dashboard
- ✅ Booth management and monitoring
- ✅ Assembly Constituency (AC) overview
- ✅ Contact management
- ✅ Upload verification workflow
- ✅ Manual image validation
- ✅ Status tracking (pending → submitted → verified)
- ✅ Bulk operations
- ✅ Analytics and reports

### Upload Form (PWA)
- ✅ Mobile-responsive Progressive Web App
- ✅ Image capture and upload
- ✅ Booth selection
- ✅ Offline support (coming soon)
- ✅ Optimized for field use

### Backend API
- ✅ RESTful API with OpenAPI documentation
- ✅ JWT authentication
- ✅ Role-based access control
- ✅ Dual-mode storage (local/S3)
- ✅ Redis caching
- ✅ SMS notifications (Gupshup/Fast2SMS)
- ✅ AI validation (Gemini - optional)

---

## 🔒 Security

- ✅ HTTPS with Let's Encrypt SSL
- ✅ JWT-based authentication
- ✅ Secure password hashing (bcrypt)
- ✅ CORS configuration
- ✅ Rate limiting
- ✅ Helmet security headers
- ✅ IAM role-based AWS access
- ✅ Environment variable protection (.gitignore)

---

## 📱 Environment Configuration

### Development (`.env`)
- Local database and Redis
- Local file storage
- Debug logging
- CORS for localhost

### Production (`.env.production`)
- AWS RDS PostgreSQL
- AWS ElastiCache Redis
- AWS S3 storage
- Production domain CORS
- Info logging

See [ENV-FILES-README.md](./ENV-FILES-README.md) for detailed configuration guide.

---

## 🧪 Testing

**Backend tests:**
```bash
cd backend
npm test
npm run test:e2e
npm run test:cov
```

**Frontend tests:**
```bash
cd admin-app
npm test
```

---

## 📈 Monitoring & Maintenance

### View Logs
```bash
docker-compose -f docker-compose.production.yml logs -f
docker-compose -f docker-compose.production.yml logs -f backend
```

### Check Service Status
```bash
docker-compose -f docker-compose.production.yml ps
```

### Database Backup
```bash
docker-compose -f docker-compose.production.yml exec postgres \
  pg_dump -U form17c_admin form17c_production | \
  aws s3 cp - s3://form17c-backups-incshakti/backup-$(date +%Y%m%d).sql
```

### Update Application
```bash
git pull
docker-compose -f docker-compose.production.yml down
docker-compose -f docker-compose.production.yml build --no-cache
docker-compose -f docker-compose.production.yml up -d
```

---

## 📚 Documentation

| Document | Description |
|----------|-------------|
| [DEPLOYMENT-FROM-SCRATCH.md](./DEPLOYMENT-FROM-SCRATCH.md) | Complete deployment guide from Git clone to production |
| [AWS-DEPLOYMENT-GUIDE.md](./AWS-DEPLOYMENT-GUIDE.md) | AWS resource creation and configuration |
| [QUICK-DEPLOYMENT-CHECKLIST.md](./QUICK-DEPLOYMENT-CHECKLIST.md) | Quick reference for deployment steps |
| [ENV-FILES-README.md](./ENV-FILES-README.md) | Environment configuration guide |
| [GIT-PUSH-INSTRUCTIONS.md](./GIT-PUSH-INSTRUCTIONS.md) | Safe Git repository setup |
| [PRODUCTION-READINESS-REPORT.md](./PRODUCTION-READINESS-REPORT.md) | Technical review and security analysis |

---

## 💰 AWS Cost Estimate

Monthly costs for production deployment:

- EC2 t3.medium: ~$30
- RDS db.t3.small: ~$25
- ElastiCache cache.t3.micro: ~$12
- S3 storage (100GB): ~$2.50
- Data transfer (1TB): ~$90
- Route 53: ~$0.50
- **Total: ~$160/month**

---

## 🆘 Troubleshooting

### Common Issues

**Database connection failed:**
```bash
# Check DATABASE_URL in .env
# Verify PostgreSQL is running
docker-compose ps postgres
```

**CORS errors:**
```bash
# Verify CORS_ORIGINS in .env matches your frontend URL
```

**S3 upload failed:**
```bash
# Check STORAGE_MODE=s3 in production
# Verify IAM role has S3 permissions
aws s3 ls s3://form17c-uploads-incshakti/
```

**SSL certificate issues:**
```bash
# Check certificate
openssl s_client -connect incshakti.com:443
# Renew certificate
docker-compose -f docker-compose.production.yml run --rm certbot renew
```

---

## 🤝 Contributing

This is a private project. For authorized contributors:

1. Create a feature branch
2. Make your changes
3. Test thoroughly
4. Submit a pull request
5. Await code review

---

## 📄 License

Proprietary - All rights reserved

---

## 👤 Authors

**Project Team**
- Form 17C Election Monitoring System

---

## 🙏 Acknowledgments

- Built with [NestJS](https://nestjs.com/)
- UI powered by [Next.js](https://nextjs.org/) and [shadcn/ui](https://ui.shadcn.com/)
- Deployed on AWS infrastructure

---

## 📞 Support

For deployment issues or questions:

1. Check the documentation in this repository
2. Review logs: `docker-compose logs`
3. Verify environment variables
4. Check AWS service status

---

**Last Updated:** 2025-01-08
**Version:** 1.0.0
**Status:** Production Ready ✅
