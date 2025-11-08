# Quick Deployment Checklist
**For:** incshakti.com Production Deployment
**Last Updated:** 2025-01-08

---

## 🚀 Before You Deploy

### 1. Generate Secrets (5 minutes)
```bash
# Generate JWT secret (64 bytes)
node -e "console.log(require('crypto').randomBytes(64).toString('base64'))"

# Generate link signing secret (32 bytes)
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### 2. Create .env.production (10 minutes)
```bash
cd local-production-mirror
cp .env.production.template backend/.env.production
nano backend/.env.production
```

**Fill in these values:**
- [ ] `DATABASE_URL` → Your RDS endpoint
- [ ] `REDIS_URL` → Your ElastiCache endpoint
- [ ] `JWT_SECRET` → Generated secret from step 1
- [ ] `LINK_SIGNING_SECRET` → Generated secret from step 1
- [ ] `S3_BUCKET_UPLOADS` → form17c-uploads-incshakti
- [ ] `CORS_ORIGINS` → https://incshakti.com,https://www.incshakti.com

---

## 📦 AWS Resources Needed

### Create these FIRST:
1. **S3 Buckets** (5 min)
   ```bash
   aws s3 mb s3://form17c-uploads-incshakti --region us-east-2
   aws s3 mb s3://form17c-backups-incshakti --region us-east-2
   ```

2. **RDS PostgreSQL** (15 min)
   - Instance: db.t3.small
   - Engine: PostgreSQL 16
   - Multi-AZ: Yes
   - Storage: 20GB GP3
   - Backup: 7 days

3. **ElastiCache Redis** (10 min)
   - Type: cache.t3.micro
   - Engine: Redis 7.0
   - Nodes: 1

4. **EC2 Instance** (10 min)
   - Type: t3.medium
   - OS: Amazon Linux 2023
   - Storage: 30GB GP3
   - IAM Role: S3 access

5. **Security Groups** (10 min)
   - EC2: Allow 22, 80, 443
   - RDS: Allow 5432 from EC2
   - Redis: Allow 6379 from EC2

6. **IAM Role** (5 min)
   - EC2 role with S3 access policy

**Total Time:** ~1 hour

---

## 🔧 EC2 Setup (30 minutes)

### 1. Install Docker
```bash
ssh -i your-key.pem ec2-user@<EC2-IP>

sudo yum update -y
sudo yum install -y docker
sudo systemctl start docker
sudo systemctl enable docker
sudo usermod -aG docker ec2-user

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Logout and login
exit
```

### 2. Upload Code
```bash
# From your local machine
scp -i your-key.pem -r local-production-mirror/* ec2-user@<EC2-IP>:/home/ec2-user/form17c/
```

### 3. Deploy Application
```bash
# SSH back in
ssh -i your-key.pem ec2-user@<EC2-IP>
cd /home/ec2-user/form17c

# Build and start
docker-compose -f docker-compose.production.yml build --no-cache
docker-compose -f docker-compose.production.yml up -d

# Run migrations
docker-compose -f docker-compose.production.yml exec backend npm run migration:run

# Create admin user (if needed)
docker-compose -f docker-compose.production.yml exec backend node create-admin.js
```

---

## 🔒 SSL Setup (15 minutes)

### Get Certificate
```bash
docker-compose -f docker-compose.production.yml run --rm certbot certonly \
  --webroot --webroot-path=/var/www/certbot \
  -d incshakti.com -d www.incshakti.com \
  --email your-email@example.com \
  --agree-tos --no-eff-email

# Restart Nginx
docker-compose -f docker-compose.production.yml restart nginx
```

---

## 🌐 DNS Setup (5 minutes)

### Point Domain to EC2
```bash
aws route53 change-resource-record-sets \
  --hosted-zone-id <YOUR-ZONE-ID> \
  --change-batch '{
    "Changes": [{
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "incshakti.com",
        "Type": "A",
        "TTL": 300,
        "ResourceRecords": [{"Value": "<EC2-PUBLIC-IP>"}]
      }
    }]
  }'
```

---

## ✅ Verification (10 minutes)

### 1. Check Services
```bash
docker-compose -f docker-compose.production.yml ps
```
All services should show "Up (healthy)"

### 2. Test Endpoints
```bash
# API Health
curl https://incshakti.com/api/health

# Admin Homepage
curl -I https://incshakti.com/

# Upload Form
curl -I https://incshakti.com/form17C

# Admin Dashboard
curl -I https://incshakti.com/admin
```

### 3. Test in Browser
- [ ] Visit https://incshakti.com → See homepage with button
- [ ] Click "Open Upload Form" → Opens form17C
- [ ] Click "Admin Login" → Opens login page
- [ ] Login → See dashboard
- [ ] Upload test image → Verify S3 upload
- [ ] Check booth detail → See uploaded image

---

## 📊 Monitoring Setup (15 minutes)

### View Logs
```bash
# All logs
docker-compose -f docker-compose.production.yml logs -f

# Specific service
docker-compose -f docker-compose.production.yml logs -f backend
docker-compose -f docker-compose.production.yml logs -f nginx
```

### Check Disk Space
```bash
df -h
docker system df
```

---

## 🔄 Common Operations

### Restart Services
```bash
docker-compose -f docker-compose.production.yml restart
```

### Update Application
```bash
docker-compose -f docker-compose.production.yml down
git pull  # or upload new code
docker-compose -f docker-compose.production.yml build --no-cache
docker-compose -f docker-compose.production.yml up -d
```

### Backup Database
```bash
docker-compose -f docker-compose.production.yml exec postgres \
  pg_dump -U form17c_admin form17c_production | \
  aws s3 cp - s3://form17c-backups-incshakti/backup-$(date +%Y%m%d).sql
```

### View S3 Files
```bash
aws s3 ls s3://form17c-uploads-incshakti/ --recursive
```

---

## 🚨 Troubleshooting

### Services Won't Start
```bash
# Check logs
docker-compose -f docker-compose.production.yml logs

# Check env file
cat .env.production

# Restart from scratch
docker-compose -f docker-compose.production.yml down -v
docker-compose -f docker-compose.production.yml up -d
```

### Database Connection Failed
```bash
# Test connection
docker-compose -f docker-compose.production.yml exec backend \
  node -e "const pg = require('pg'); const client = new pg.Client(process.env.DATABASE_URL); client.connect().then(() => console.log('OK')).catch(console.error)"
```

### S3 Upload Failed
```bash
# Check IAM role
aws sts get-caller-identity

# Test S3 access
aws s3 ls s3://form17c-uploads-incshakti/
```

### SSL Certificate Issues
```bash
# Check certificate
openssl s_client -connect incshakti.com:443 -servername incshakti.com

# Renew manually
docker-compose -f docker-compose.production.yml run --rm certbot renew
docker-compose -f docker-compose.production.yml restart nginx
```

---

## 📞 Emergency Contacts

### Critical Issues:
1. Stop traffic: Update Route 53 to maintenance page
2. Check logs: `docker-compose logs`
3. Restart services: `docker-compose restart`
4. Rollback: Deploy previous version

### Data Loss:
1. Stop writes immediately
2. Restore from RDS automated backup
3. Restore S3 from versioning
4. Verify data integrity

---

## ✅ Post-Deployment

- [ ] Monitor logs for errors
- [ ] Watch CPU/Memory usage
- [ ] Test all features
- [ ] Verify backups running
- [ ] Document any issues
- [ ] Update team on status
- [ ] Schedule post-mortem (if issues)

---

**Total Deployment Time:** ~2-3 hours
**Difficulty:** Medium
**Risk Level:** Low (with proper testing)

---

## 📚 Full Documentation

For detailed information, see:
1. `AWS-DEPLOYMENT-GUIDE.md` - Complete step-by-step guide
2. `PRODUCTION-READINESS-REPORT.md` - Comprehensive review
3. `.env.production.template` - Environment variables

---

**Good luck with your deployment! 🚀**
