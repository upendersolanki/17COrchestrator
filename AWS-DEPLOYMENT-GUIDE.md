# AWS Production Deployment Guide
**Domain:** incshakti.com
**Target Environment:** AWS (EC2, RDS, ElastiCache, S3)

---

## 🎯 Deployment Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Route 53 DNS                            │
│                  incshakti.com → ALB                        │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│          Application Load Balancer (ALB)                    │
│          - HTTPS (443) with ACM Certificate                 │
│          - HTTP (80) → HTTPS redirect                       │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│                EC2 Instance (t3.medium+)                     │
│  ┌───────────────────────────────────────────────────────┐  │
│  │              Docker Containers                        │  │
│  │  - Nginx (Reverse Proxy)                             │  │
│  │  - Backend API (NestJS)                              │  │
│  │  - Admin App (Next.js)                               │  │
│  │  - Upload PWA (Next.js)                              │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
        ↓                    ↓                    ↓
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  RDS         │    │ ElastiCache  │    │  S3 Bucket   │
│  PostgreSQL  │    │  Redis       │    │  (Uploads)   │
└──────────────┘    └──────────────┘    └──────────────┘
```

---

## 📋 Pre-Deployment Checklist

### 1. AWS Account Setup
- [ ] AWS account created
- [ ] IAM user with appropriate permissions
- [ ] AWS CLI installed and configured
- [ ] AWS region selected (us-east-2 recommended)

### 2. Domain & DNS
- [ ] Domain purchased (incshakti.com)
- [ ] Route 53 hosted zone created
- [ ] Domain nameservers updated

### 3. SSL Certificate
- [ ] ACM certificate requested for incshakti.com
- [ ] Certificate validated (DNS validation)
- [ ] Certificate includes www.incshakti.com (SAN)

---

## 🚀 Step-by-Step Deployment

### STEP 1: Create S3 Buckets

```bash
# Create uploads bucket
aws s3 mb s3://form17c-uploads-incshakti --region us-east-2

# Create backups bucket
aws s3 mb s3://form17c-backups-incshakti --region us-east-2

# Enable versioning on uploads bucket
aws s3api put-bucket-versioning \
  --bucket form17c-uploads-incshakti \
  --versioning-configuration Status=Enabled

# Enable server-side encryption
aws s3api put-bucket-encryption \
  --bucket form17c-uploads-incshakti \
  --server-side-encryption-configuration '{
    "Rules": [{
      "ApplyServerSideEncryptionByDefault": {
        "SSEAlgorithm": "AES256"
      }
    }]
  }'
```

**S3 Bucket Policy (CORS Configuration):**

Create a file `s3-cors-policy.json`:
```json
{
  "CORSRules": [
    {
      "AllowedOrigins": [
        "https://incshakti.com",
        "https://www.incshakti.com"
      ],
      "AllowedMethods": ["GET", "HEAD", "PUT", "POST"],
      "AllowedHeaders": ["*"],
      "MaxAgeSeconds": 3000
    }
  ]
}
```

Apply CORS policy:
```bash
aws s3api put-bucket-cors \
  --bucket form17c-uploads-incshakti \
  --cors-configuration file://s3-cors-policy.json
```

---

### STEP 2: Create RDS PostgreSQL Database

```bash
# Create DB subnet group
aws rds create-db-subnet-group \
  --db-subnet-group-name form17c-db-subnet-group \
  --db-subnet-group-description "Form 17C DB Subnet Group" \
  --subnet-ids subnet-xxxxx subnet-yyyyy

# Create security group for RDS
aws ec2 create-security-group \
  --group-name form17c-rds-sg \
  --description "Security group for Form 17C RDS instance" \
  --vpc-id vpc-xxxxx

# Allow PostgreSQL access from EC2
aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp \
  --port 5432 \
  --source-group sg-ec2-xxxxx

# Create RDS instance
aws rds create-db-instance \
  --db-instance-identifier form17c-production \
  --db-instance-class db.t3.small \
  --engine postgres \
  --engine-version 16.1 \
  --master-username form17c_admin \
  --master-user-password '<STRONG_PASSWORD>' \
  --allocated-storage 20 \
  --storage-type gp3 \
  --storage-encrypted \
  --db-subnet-group-name form17c-db-subnet-group \
  --vpc-security-group-ids sg-xxxxx \
  --backup-retention-period 7 \
  --preferred-backup-window "03:00-04:00" \
  --preferred-maintenance-window "mon:04:00-mon:05:00" \
  --multi-az \
  --publicly-accessible false
```

**Wait for RDS instance to be available (~10-15 minutes)**

Get RDS endpoint:
```bash
aws rds describe-db-instances \
  --db-instance-identifier form17c-production \
  --query 'DBInstances[0].Endpoint.Address' \
  --output text
```

---

### STEP 3: Create ElastiCache Redis Cluster

```bash
# Create cache subnet group
aws elasticache create-cache-subnet-group \
  --cache-subnet-group-name form17c-cache-subnet-group \
  --cache-subnet-group-description "Form 17C Cache Subnet Group" \
  --subnet-ids subnet-xxxxx subnet-yyyyy

# Create security group for ElastiCache
aws ec2 create-security-group \
  --group-name form17c-redis-sg \
  --description "Security group for Form 17C Redis" \
  --vpc-id vpc-xxxxx

# Allow Redis access from EC2
aws ec2 authorize-security-group-ingress \
  --group-id sg-redis-xxxxx \
  --protocol tcp \
  --port 6379 \
  --source-group sg-ec2-xxxxx

# Create Redis cluster
aws elasticache create-cache-cluster \
  --cache-cluster-id form17c-redis \
  --cache-node-type cache.t3.micro \
  --engine redis \
  --engine-version 7.0 \
  --num-cache-nodes 1 \
  --cache-subnet-group-name form17c-cache-subnet-group \
  --security-group-ids sg-redis-xxxxx \
  --snapshot-retention-limit 5 \
  --snapshot-window "03:00-05:00"
```

Get Redis endpoint:
```bash
aws elasticache describe-cache-clusters \
  --cache-cluster-id form17c-redis \
  --show-cache-node-info \
  --query 'CacheClusters[0].CacheNodes[0].Endpoint.Address' \
  --output text
```

---

### STEP 4: Create EC2 Instance

```bash
# Create security group for EC2
aws ec2 create-security-group \
  --group-name form17c-web-sg \
  --description "Security group for Form 17C web server" \
  --vpc-id vpc-xxxxx

# Allow HTTP
aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp \
  --port 80 \
  --cidr 0.0.0.0/0

# Allow HTTPS
aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp \
  --port 443 \
  --cidr 0.0.0.0/0

# Allow SSH (from your IP only)
aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp \
  --port 22 \
  --cidr <YOUR_IP>/32

# Create EC2 instance with IAM role for S3 access
aws ec2 run-instances \
  --image-id ami-0c55b159cbfafe1f0 \  # Amazon Linux 2023 (update for your region)
  --instance-type t3.medium \
  --key-name <YOUR_KEY_PAIR> \
  --security-group-ids sg-xxxxx \
  --subnet-id subnet-xxxxx \
  --iam-instance-profile Name=form17c-s3-access-role \
  --block-device-mappings '[{
    "DeviceName":"/dev/xvda",
    "Ebs":{"VolumeSize":30,"VolumeType":"gp3"}
  }]' \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=form17c-production}]'
```

---

### STEP 5: Configure IAM Role for S3 Access

Create IAM role trust policy (`ec2-trust-policy.json`):
```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {"Service": "ec2.amazonaws.com"},
    "Action": "sts:AssumeRole"
  }]
}
```

Create S3 access policy (`s3-access-policy.json`):
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::form17c-uploads-incshakti/*",
        "arn:aws:s3:::form17c-uploads-incshakti",
        "arn:aws:s3:::form17c-backups-incshakti/*",
        "arn:aws:s3:::form17c-backups-incshakti"
      ]
    }
  ]
}
```

Create role and attach policies:
```bash
# Create IAM role
aws iam create-role \
  --role-name form17c-s3-access-role \
  --assume-role-policy-document file://ec2-trust-policy.json

# Create and attach policy
aws iam create-policy \
  --policy-name form17c-s3-access-policy \
  --policy-document file://s3-access-policy.json

aws iam attach-role-policy \
  --role-name form17c-s3-access-role \
  --policy-arn arn:aws:iam::ACCOUNT_ID:policy/form17c-s3-access-policy

# Create instance profile
aws iam create-instance-profile \
  --instance-profile-name form17c-s3-access-role

aws iam add-role-to-instance-profile \
  --instance-profile-name form17c-s3-access-role \
  --role-name form17c-s3-access-role
```

---

### STEP 6: Setup EC2 Instance

SSH into EC2 instance:
```bash
ssh -i <your-key.pem> ec2-user@<ec2-public-ip>
```

Install Docker and Docker Compose:
```bash
# Update system
sudo yum update -y

# Install Docker
sudo yum install -y docker
sudo systemctl start docker
sudo systemctl enable docker
sudo usermod -aG docker ec2-user

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Logout and login again for group changes to take effect
exit
```

---

### STEP 7: Deploy Application

SSH back in and clone/upload your code:
```bash
# Create application directory
mkdir -p /home/ec2-user/form17c
cd /home/ec2-user/form17c

# Upload your local-production-mirror folder
# (Use scp, git, or any other method)
scp -i <your-key.pem> -r local-production-mirror/* ec2-user@<ec2-ip>:/home/ec2-user/form17c/
```

Create `.env.production` file:
```bash
nano .env.production
```

Paste configuration (update with actual values):
```bash
NODE_ENV=production
PORT=3000

# Database (use RDS endpoint)
DATABASE_URL=postgresql://form17c_admin:<PASSWORD>@<RDS_ENDPOINT>:5432/form17c_production

# Redis (use ElastiCache endpoint)
REDIS_URL=redis://<ELASTICACHE_ENDPOINT>:6379

# JWT (generate new secrets)
JWT_SECRET=<GENERATE_NEW>
LINK_SIGNING_SECRET=<GENERATE_NEW>

# S3 (No credentials needed - using IAM role)
STORAGE_MODE=s3
AWS_REGION=us-east-2
S3_BUCKET_UPLOADS=form17c-uploads-incshakti

# Application URLs
BASE_URL=https://incshakti.com
CORS_ORIGINS=https://incshakti.com,https://www.incshakti.com
NEXT_PUBLIC_API_URL=https://incshakti.com/api
```

---

### STEP 8: Build and Run

```bash
# Build and start containers
docker-compose -f docker-compose.production.yml build --no-cache
docker-compose -f docker-compose.production.yml up -d

# Check logs
docker-compose -f docker-compose.production.yml logs -f

# Run database migrations
docker-compose -f docker-compose.production.yml exec backend npm run migration:run
```

---

### STEP 9: Setup SSL with Let's Encrypt

```bash
# Get initial SSL certificate
docker-compose -f docker-compose.production.yml run --rm certbot certonly \
  --webroot --webroot-path=/var/www/certbot \
  -d incshakti.com -d www.incshakti.com \
  --email your-email@example.com \
  --agree-tos \
  --no-eff-email

# Restart Nginx
docker-compose -f docker-compose.production.yml restart nginx
```

---

### STEP 10: Configure Route 53

Point your domain to EC2:
```bash
aws route53 change-resource-record-sets \
  --hosted-zone-id <ZONE_ID> \
  --change-batch '{
    "Changes": [{
      "Action": "CREATE",
      "ResourceRecordSet": {
        "Name": "incshakti.com",
        "Type": "A",
        "TTL": 300,
        "ResourceRecords": [{"Value": "<EC2_PUBLIC_IP>"}]
      }
    }]
  }'
```

---

## ✅ Post-Deployment Verification

```bash
# Check all services are running
docker-compose -f docker-compose.production.yml ps

# Test API
curl https://incshakti.com/api/health

# Test Admin App
curl -I https://incshakti.com/admin

# Test Upload Form
curl -I https://incshakti.com/form17C

# Check SSL
curl -I https://incshakti.com
```

---

## 🔒 Security Hardening

1. **Enable AWS CloudTrail** for audit logging
2. **Setup AWS CloudWatch** for monitoring
3. **Configure AWS WAF** for DDoS protection
4. **Enable RDS encryption** at rest
5. **Setup VPC Flow Logs**
6. **Configure automatic backups**
7. **Setup AWS Systems Manager** for patch management

---

## 📊 Monitoring & Alerts

Setup CloudWatch alarms:
- EC2 CPU > 80%
- RDS connections > 80%
- S3 bucket size
- Application errors

---

## 🔄 Backup Strategy

```bash
# Database backups (automated via RDS)
# Manual backup:
docker-compose -f docker-compose.production.yml exec postgres \
  pg_dump -U form17c_admin form17c_production | \
  aws s3 cp - s3://form17c-backups-incshakti/db-backup-$(date +%Y%m%d-%H%M%S).sql
```

---

## 🚨 Troubleshooting

### Check application logs:
```bash
docker-compose -f docker-compose.production.yml logs backend
docker-compose -f docker-compose.production.yml logs admin-app
docker-compose -f docker-compose.production.yml logs nginx
```

### Restart services:
```bash
docker-compose -f docker-compose.production.yml restart
```

### Check S3 access:
```bash
aws s3 ls s3://form17c-uploads-incshakti/
```

---

## 📞 Support

For issues, check:
1. Application logs
2. Nginx logs
3. AWS CloudWatch logs
4. S3 bucket permissions

---

**Last Updated:** 2025-01-08
