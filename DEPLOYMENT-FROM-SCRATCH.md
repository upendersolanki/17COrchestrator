# Complete Deployment Guide - From Git to Production
**Project:** Form 17C Election Monitoring System
**Domain:** incshakti.com
**Infrastructure:** AWS (EC2, RDS, ElastiCache, S3)

---

## 📖 Table of Contents

1. [Prerequisites](#prerequisites)
2. [Architecture Overview](#architecture-overview)
3. [Repository Setup](#repository-setup)
4. [AWS Account Preparation](#aws-account-preparation)
5. [Step 1: Create S3 Buckets](#step-1-create-s3-buckets)
6. [Step 2: Create RDS Database](#step-2-create-rds-database)
7. [Step 3: Create ElastiCache Redis](#step-3-create-elasticache-redis)
8. [Step 4: Create EC2 Instance](#step-4-create-ec2-instance)
9. [Step 5: Configure Security Groups](#step-5-configure-security-groups)
10. [Step 6: Setup IAM Roles](#step-6-setup-iam-roles)
11. [Step 7: Configure EC2 Instance](#step-7-configure-ec2-instance)
12. [Step 8: Deploy Application](#step-8-deploy-application)
13. [Step 9: Setup SSL Certificate](#step-9-setup-ssl-certificate)
14. [Step 10: Configure DNS](#step-10-configure-dns)
15. [Verification & Testing](#verification--testing)
16. [Monitoring & Maintenance](#monitoring--maintenance)
17. [Troubleshooting](#troubleshooting)
18. [Backup & Recovery](#backup--recovery)

---

## Prerequisites

### Required Before You Start

#### 1. Domain Name
- [ ] Purchase domain: **incshakti.com**
- [ ] Access to domain registrar's DNS settings

#### 2. AWS Account
- [ ] AWS account created and verified
- [ ] Credit card on file
- [ ] MFA enabled on root account
- [ ] IAM user created with admin access
- [ ] AWS CLI installed on your local machine

#### 3. Development Machine
- [ ] Git installed
- [ ] Node.js 18+ installed (for local testing)
- [ ] Docker installed (for local testing)
- [ ] SSH client (for EC2 access)
- [ ] Text editor (VS Code, Sublime, etc.)

#### 4. Required Services/Tools
- [ ] AWS CLI configured (`aws configure`)
- [ ] SSH key pair generated for EC2 access
- [ ] Email address for SSL certificate notifications

#### 5. Knowledge Requirements
- Basic understanding of AWS services
- Familiarity with command line/terminal
- Basic Docker knowledge
- Understanding of environment variables
- Basic Linux administration skills

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     Internet Users                          │
│              (Browser/Mobile Devices)                       │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│                  Route 53 DNS                               │
│         incshakti.com → EC2 Public IP                       │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│               EC2 Instance (t3.medium)                       │
│  ┌──────────────────────────────────────────────────────┐  │
│  │              Nginx Reverse Proxy                     │  │
│  │            (Port 80 → 443 redirect)                  │  │
│  │              (SSL/TLS Termination)                   │  │
│  └────────┬──────────────┬──────────────┬────────────────┘  │
│           │              │              │                   │
│  ┌────────▼─────┐ ┌─────▼──────┐ ┌────▼──────────────┐    │
│  │   Backend    │ │ Admin App  │ │   Upload PWA      │    │
│  │   (NestJS)   │ │ (Next.js)  │ │   (Next.js)       │    │
│  │   Port 3000  │ │ Port 3001  │ │   Port 3002       │    │
│  └──────┬───────┘ └────────────┘ └───────────────────┘    │
│         │                                                   │
└─────────┼───────────────────────────────────────────────────┘
          │
          ├──────────────────────────────────┐
          │                                  │
┌─────────▼──────────┐           ┌──────────▼─────────┐
│   RDS PostgreSQL   │           │ ElastiCache Redis  │
│   (Database)       │           │    (Cache)         │
│   Port 5432        │           │    Port 6379       │
└────────────────────┘           └────────────────────┘
          │
┌─────────▼──────────┐
│    S3 Buckets      │
│  - Uploads         │
│  - Backups         │
└────────────────────┘
```

### Application Routes
- `https://incshakti.com/` → Admin Homepage (public)
- `https://incshakti.com/admin` → Admin Dashboard (auth required)
- `https://incshakti.com/form17C` → Upload Form (PWA)
- `https://incshakti.com/api/*` → Backend API

---

## Repository Setup

### Clone the Repository

```bash
# Clone from your Git repository
git clone https://github.com/YOUR_USERNAME/form17c-production.git
cd form17c-production

# Verify you have the correct branch
git branch
# Should show: main or production

# Check the structure
ls -la
# Should see: admin-app/, backend/, upload-pwa/, nginx.conf, docker-compose.production.yml
```

### Understand the Structure

```
form17c-production/
├── backend/                    # NestJS API server
│   ├── src/                   # Source code
│   ├── Dockerfile             # Backend container config
│   └── package.json           # Dependencies
├── admin-app/                 # Next.js admin interface
│   ├── src/                   # Source code
│   ├── Dockerfile             # Admin app container config
│   └── package.json           # Dependencies
├── upload-pwa/                # Next.js upload PWA
│   ├── src/                   # Source code
│   ├── Dockerfile             # PWA container config
│   └── package.json           # Dependencies
├── shared/                    # Shared types/utilities
├── nginx.conf                 # Nginx reverse proxy config
├── docker-compose.production.yml  # Production deployment
├── .env.production.template   # Environment variables template
├── AWS-DEPLOYMENT-GUIDE.md    # Detailed AWS guide
└── DEPLOYMENT-FROM-SCRATCH.md # This file
```

---

## AWS Account Preparation

### 1. Install and Configure AWS CLI

```bash
# Install AWS CLI (if not already installed)
# macOS
brew install awscli

# Windows (using Chocolatey)
choco install awscli

# Linux
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip
sudo ./aws/install

# Verify installation
aws --version
# Should show: aws-cli/2.x.x ...

# Configure AWS CLI
aws configure
# AWS Access Key ID: [Enter your access key]
# AWS Secret Access Key: [Enter your secret key]
# Default region name: us-east-2
# Default output format: json

# Test configuration
aws sts get-caller-identity
# Should show your AWS account details
```

### 2. Create VPC (If not using default)

**For simplicity, we'll use the default VPC. Skip this if using default VPC.**

If you need a custom VPC:
```bash
# Create VPC
aws ec2 create-vpc --cidr-block 10.0.0.0/16 --tag-specifications 'ResourceType=vpc,Tags=[{Key=Name,Value=form17c-vpc}]'

# Note the VpcId from output
# Example: vpc-0abcd1234efgh5678
```

### 3. Get Subnet IDs

```bash
# List available subnets
aws ec2 describe-subnets --query 'Subnets[*].[SubnetId,AvailabilityZone,CidrBlock]' --output table

# Note at least 2 subnet IDs for RDS Multi-AZ
# Example:
# subnet-0abc1234 (us-east-2a)
# subnet-5def5678 (us-east-2b)
```

### 4. Create SSH Key Pair

```bash
# Create key pair for EC2 access
aws ec2 create-key-pair --key-name form17c-key --query 'KeyMaterial' --output text > form17c-key.pem

# Set proper permissions
chmod 400 form17c-key.pem

# Store this file safely - you'll need it to SSH into EC2
# Backup location: ~/.ssh/form17c-key.pem
cp form17c-key.pem ~/.ssh/
```

---

## Step 1: Create S3 Buckets

### 1.1 Create Uploads Bucket

```bash
# Create the uploads bucket
aws s3 mb s3://form17c-uploads-incshakti --region us-east-2

# Enable versioning (for data protection)
aws s3api put-bucket-versioning \
  --bucket form17c-uploads-incshakti \
  --versioning-configuration Status=Enabled

# Enable encryption
aws s3api put-bucket-encryption \
  --bucket form17c-uploads-incshakti \
  --server-side-encryption-configuration '{
    "Rules": [{
      "ApplyServerSideEncryptionByDefault": {
        "SSEAlgorithm": "AES256"
      },
      "BucketKeyEnabled": true
    }]
  }'

# Block public access (important for security)
aws s3api put-public-access-block \
  --bucket form17c-uploads-incshakti \
  --public-access-block-configuration \
    "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"
```

### 1.2 Create Backups Bucket

```bash
# Create the backups bucket
aws s3 mb s3://form17c-backups-incshakti --region us-east-2

# Enable versioning
aws s3api put-bucket-versioning \
  --bucket form17c-backups-incshakti \
  --versioning-configuration Status=Enabled

# Enable encryption
aws s3api put-bucket-encryption \
  --bucket form17c-backups-incshakti \
  --server-side-encryption-configuration '{
    "Rules": [{
      "ApplyServerSideEncryptionByDefault": {
        "SSEAlgorithm": "AES256"
      },
      "BucketKeyEnabled": true
    }]
  }'

# Block public access
aws s3api put-public-access-block \
  --bucket form17c-backups-incshakti \
  --public-access-block-configuration \
    "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"
```

### 1.3 Configure CORS for Uploads Bucket

Create a file `s3-cors-config.json`:
```json
{
  "CORSRules": [
    {
      "AllowedOrigins": [
        "https://incshakti.com",
        "https://www.incshakti.com"
      ],
      "AllowedMethods": ["GET", "HEAD", "PUT", "POST", "DELETE"],
      "AllowedHeaders": ["*"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3000
    }
  ]
}
```

Apply CORS configuration:
```bash
aws s3api put-bucket-cors \
  --bucket form17c-uploads-incshakti \
  --cors-configuration file://s3-cors-config.json
```

### 1.4 Configure Lifecycle Policy (Optional - Cost Optimization)

Create `s3-lifecycle-policy.json`:
```json
{
  "Rules": [
    {
      "Id": "DeleteOldVersions",
      "Status": "Enabled",
      "NoncurrentVersionExpiration": {
        "NoncurrentDays": 30
      }
    },
    {
      "Id": "TransitionOldBackups",
      "Status": "Enabled",
      "Transitions": [
        {
          "Days": 30,
          "StorageClass": "STANDARD_IA"
        },
        {
          "Days": 90,
          "StorageClass": "GLACIER"
        }
      ]
    }
  ]
}
```

Apply to backups bucket:
```bash
aws s3api put-bucket-lifecycle-configuration \
  --bucket form17c-backups-incshakti \
  --lifecycle-configuration file://s3-lifecycle-policy.json
```

### 1.5 Verify Buckets

```bash
# List your buckets
aws s3 ls

# Should see:
# form17c-uploads-incshakti
# form17c-backups-incshakti

# Test upload
echo "test" > test.txt
aws s3 cp test.txt s3://form17c-uploads-incshakti/test.txt
aws s3 ls s3://form17c-uploads-incshakti/
# Should see: test.txt

# Clean up test file
aws s3 rm s3://form17c-uploads-incshakti/test.txt
rm test.txt
```

---

## Step 2: Create RDS Database

### 2.1 Create DB Subnet Group

```bash
# Create subnet group (replace with your subnet IDs)
aws rds create-db-subnet-group \
  --db-subnet-group-name form17c-db-subnet-group \
  --db-subnet-group-description "Form 17C Database Subnet Group" \
  --subnet-ids subnet-0abc1234 subnet-5def5678 \
  --tags Key=Name,Value=form17c-db-subnet-group
```

### 2.2 Create RDS Security Group

```bash
# Get your VPC ID
VPC_ID=$(aws ec2 describe-vpcs --filters "Name=isDefault,Values=true" --query 'Vpcs[0].VpcId' --output text)

# Create security group for RDS
aws ec2 create-security-group \
  --group-name form17c-rds-sg \
  --description "Security group for Form 17C RDS PostgreSQL" \
  --vpc-id $VPC_ID

# Note the GroupId from output
# Example: sg-0abc1234def5678
RDS_SG_ID="sg-0abc1234def5678"  # Replace with actual ID
```

**Note:** We'll add ingress rules after creating EC2 security group

### 2.3 Create RDS PostgreSQL Instance

```bash
# Generate a strong password
DB_PASSWORD=$(openssl rand -base64 32)
echo "Database Password: $DB_PASSWORD"
# ⚠️ SAVE THIS PASSWORD SECURELY! You'll need it for .env.production

# Create RDS instance
aws rds create-db-instance \
  --db-instance-identifier form17c-production \
  --db-instance-class db.t3.small \
  --engine postgres \
  --engine-version 16.1 \
  --master-username form17c_admin \
  --master-user-password "$DB_PASSWORD" \
  --allocated-storage 20 \
  --storage-type gp3 \
  --storage-encrypted \
  --db-subnet-group-name form17c-db-subnet-group \
  --vpc-security-group-ids $RDS_SG_ID \
  --backup-retention-period 7 \
  --preferred-backup-window "03:00-04:00" \
  --preferred-maintenance-window "mon:04:00-mon:05:00" \
  --multi-az \
  --publicly-accessible false \
  --enable-cloudwatch-logs-exports '["postgresql","upgrade"]' \
  --tags Key=Name,Value=form17c-production

# This will take 10-15 minutes to create
# Check status:
aws rds describe-db-instances \
  --db-instance-identifier form17c-production \
  --query 'DBInstances[0].DBInstanceStatus' \
  --output text

# Wait until status is "available"
```

### 2.4 Get RDS Endpoint

```bash
# Get the endpoint once available
RDS_ENDPOINT=$(aws rds describe-db-instances \
  --db-instance-identifier form17c-production \
  --query 'DBInstances[0].Endpoint.Address' \
  --output text)

echo "RDS Endpoint: $RDS_ENDPOINT"
# Example: form17c-production.c9abc1234.us-east-2.rds.amazonaws.com

# Save this for .env.production:
echo "DATABASE_URL=postgresql://form17c_admin:$DB_PASSWORD@$RDS_ENDPOINT:5432/form17c_production"
```

---

## Step 3: Create ElastiCache Redis

### 3.1 Create Cache Subnet Group

```bash
# Create cache subnet group
aws elasticache create-cache-subnet-group \
  --cache-subnet-group-name form17c-cache-subnet-group \
  --cache-subnet-group-description "Form 17C Cache Subnet Group" \
  --subnet-ids subnet-0abc1234 subnet-5def5678
```

### 3.2 Create Redis Security Group

```bash
# Create security group for Redis
aws ec2 create-security-group \
  --group-name form17c-redis-sg \
  --description "Security group for Form 17C Redis" \
  --vpc-id $VPC_ID

# Note the GroupId
REDIS_SG_ID="sg-1234abcd5678efgh"  # Replace with actual ID
```

### 3.3 Create ElastiCache Redis Cluster

```bash
# Create Redis cluster
aws elasticache create-cache-cluster \
  --cache-cluster-id form17c-redis \
  --cache-node-type cache.t3.micro \
  --engine redis \
  --engine-version 7.0 \
  --num-cache-nodes 1 \
  --cache-subnet-group-name form17c-cache-subnet-group \
  --security-group-ids $REDIS_SG_ID \
  --snapshot-retention-limit 5 \
  --snapshot-window "03:00-05:00" \
  --preferred-maintenance-window "mon:05:00-mon:06:00" \
  --tags Key=Name,Value=form17c-redis

# Check status
aws elasticache describe-cache-clusters \
  --cache-cluster-id form17c-redis \
  --query 'CacheClusters[0].CacheClusterStatus' \
  --output text

# Wait until status is "available" (5-10 minutes)
```

### 3.4 Get Redis Endpoint

```bash
# Get endpoint
REDIS_ENDPOINT=$(aws elasticache describe-cache-clusters \
  --cache-cluster-id form17c-redis \
  --show-cache-node-info \
  --query 'CacheClusters[0].CacheNodes[0].Endpoint.Address' \
  --output text)

echo "Redis Endpoint: $REDIS_ENDPOINT"
# Example: form17c-redis.abc123.0001.use2.cache.amazonaws.com

# Save for .env.production:
echo "REDIS_URL=redis://$REDIS_ENDPOINT:6379"
```

---

## Step 4: Create EC2 Instance

### 4.1 Create EC2 Security Group

```bash
# Create security group for EC2
aws ec2 create-security-group \
  --group-name form17c-web-sg \
  --description "Security group for Form 17C web server" \
  --vpc-id $VPC_ID

# Note the GroupId
EC2_SG_ID="sg-9876wxyz5432abcd"  # Replace with actual ID

# Allow HTTP (port 80)
aws ec2 authorize-security-group-ingress \
  --group-id $EC2_SG_ID \
  --protocol tcp \
  --port 80 \
  --cidr 0.0.0.0/0

# Allow HTTPS (port 443)
aws ec2 authorize-security-group-ingress \
  --group-id $EC2_SG_ID \
  --protocol tcp \
  --port 443 \
  --cidr 0.0.0.0/0

# Allow SSH (port 22) - from your IP only for security
YOUR_IP=$(curl -s https://checkip.amazonaws.com)
aws ec2 authorize-security-group-ingress \
  --group-id $EC2_SG_ID \
  --protocol tcp \
  --port 22 \
  --cidr $YOUR_IP/32
```

### 4.2 Get Latest Amazon Linux AMI

```bash
# Get latest Amazon Linux 2023 AMI ID
AMI_ID=$(aws ec2 describe-images \
  --owners amazon \
  --filters "Name=name,Values=al2023-ami-2023.*-x86_64" "Name=state,Values=available" \
  --query 'Images | sort_by(@, &CreationDate) | [-1].ImageId' \
  --output text)

echo "AMI ID: $AMI_ID"
```

### 4.3 Launch EC2 Instance

```bash
# Launch EC2 instance
# Note: IAM instance profile will be added in Step 6
aws ec2 run-instances \
  --image-id $AMI_ID \
  --instance-type t3.medium \
  --key-name form17c-key \
  --security-group-ids $EC2_SG_ID \
  --block-device-mappings '[{
    "DeviceName":"/dev/xvda",
    "Ebs":{
      "VolumeSize":30,
      "VolumeType":"gp3",
      "DeleteOnTermination":true,
      "Encrypted":true
    }
  }]' \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=form17c-production}]' \
  --monitoring Enabled=true

# Get instance ID from output
INSTANCE_ID="i-0abc1234def5678"  # Replace with actual ID

# Wait for instance to be running
aws ec2 wait instance-running --instance-ids $INSTANCE_ID

# Get public IP
EC2_PUBLIC_IP=$(aws ec2 describe-instances \
  --instance-ids $INSTANCE_ID \
  --query 'Reservations[0].Instances[0].PublicIpAddress' \
  --output text)

echo "EC2 Public IP: $EC2_PUBLIC_IP"
# Save this - you'll need it for SSH and DNS
```

### 4.4 Allocate Elastic IP (Recommended)

```bash
# Allocate Elastic IP for static address
aws ec2 allocate-address --domain vpc

# Note the AllocationId
EIP_ALLOCATION_ID="eipalloc-0abc1234"  # Replace with actual ID

# Associate with instance
aws ec2 associate-address \
  --instance-id $INSTANCE_ID \
  --allocation-id $EIP_ALLOCATION_ID

# Get the Elastic IP
EC2_PUBLIC_IP=$(aws ec2 describe-addresses \
  --allocation-ids $EIP_ALLOCATION_ID \
  --query 'Addresses[0].PublicIp' \
  --output text)

echo "EC2 Elastic IP: $EC2_PUBLIC_IP"
```

---

## Step 5: Configure Security Groups

### 5.1 Allow EC2 to Access RDS

```bash
# Allow PostgreSQL access from EC2
aws ec2 authorize-security-group-ingress \
  --group-id $RDS_SG_ID \
  --protocol tcp \
  --port 5432 \
  --source-group $EC2_SG_ID
```

### 5.2 Allow EC2 to Access Redis

```bash
# Allow Redis access from EC2
aws ec2 authorize-security-group-ingress \
  --group-id $REDIS_SG_ID \
  --protocol tcp \
  --port 6379 \
  --source-group $EC2_SG_ID
```

### 5.3 Verify Security Group Rules

```bash
# Check EC2 security group
aws ec2 describe-security-groups --group-ids $EC2_SG_ID

# Check RDS security group
aws ec2 describe-security-groups --group-ids $RDS_SG_ID

# Check Redis security group
aws ec2 describe-security-groups --group-ids $REDIS_SG_ID
```

---

## Step 6: Setup IAM Roles

### 6.1 Create IAM Role Trust Policy

Create `ec2-trust-policy.json`:
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Service": "ec2.amazonaws.com"
      },
      "Action": "sts:AssumeRole"
    }
  ]
}
```

### 6.2 Create S3 Access Policy

Create `s3-access-policy.json`:
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "S3BucketAccess",
      "Effect": "Allow",
      "Action": [
        "s3:ListBucket",
        "s3:GetBucketLocation"
      ],
      "Resource": [
        "arn:aws:s3:::form17c-uploads-incshakti",
        "arn:aws:s3:::form17c-backups-incshakti"
      ]
    },
    {
      "Sid": "S3ObjectAccess",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:PutObjectAcl"
      ],
      "Resource": [
        "arn:aws:s3:::form17c-uploads-incshakti/*",
        "arn:aws:s3:::form17c-backups-incshakti/*"
      ]
    }
  ]
}
```

### 6.3 Create IAM Role and Policy

```bash
# Create IAM role
aws iam create-role \
  --role-name form17c-ec2-s3-role \
  --assume-role-policy-document file://ec2-trust-policy.json \
  --tags Key=Name,Value=form17c-ec2-role

# Create policy
POLICY_ARN=$(aws iam create-policy \
  --policy-name form17c-s3-access-policy \
  --policy-document file://s3-access-policy.json \
  --query 'Policy.Arn' \
  --output text)

echo "Policy ARN: $POLICY_ARN"

# Attach policy to role
aws iam attach-role-policy \
  --role-name form17c-ec2-s3-role \
  --policy-arn $POLICY_ARN

# Create instance profile
aws iam create-instance-profile \
  --instance-profile-name form17c-ec2-instance-profile

# Add role to instance profile
aws iam add-role-to-instance-profile \
  --instance-profile-name form17c-ec2-instance-profile \
  --role-name form17c-ec2-s3-role

# Wait 10 seconds for IAM to propagate
sleep 10

# Attach instance profile to EC2
aws ec2 associate-iam-instance-profile \
  --instance-id $INSTANCE_ID \
  --iam-instance-profile Name=form17c-ec2-instance-profile
```

### 6.4 Verify IAM Role

```bash
# Check instance profile
aws ec2 describe-instances \
  --instance-ids $INSTANCE_ID \
  --query 'Reservations[0].Instances[0].IamInstanceProfile'
```

---

## Step 7: Configure EC2 Instance

### 7.1 SSH into EC2 Instance

```bash
# SSH into the instance
ssh -i ~/.ssh/form17c-key.pem ec2-user@$EC2_PUBLIC_IP

# You should now be connected to your EC2 instance
```

### 7.2 Update System and Install Docker

```bash
# Update system packages
sudo yum update -y

# Install Docker
sudo yum install -y docker

# Start Docker service
sudo systemctl start docker

# Enable Docker to start on boot
sudo systemctl enable docker

# Add ec2-user to docker group
sudo usermod -aG docker ec2-user

# Verify Docker installation
docker --version
# Should show: Docker version 20.x.x or higher

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose

# Make it executable
sudo chmod +x /usr/local/bin/docker-compose

# Verify Docker Compose
docker-compose --version
# Should show: Docker Compose version v2.x.x or higher

# Install Git (if not present)
sudo yum install -y git

# Install other useful tools
sudo yum install -y htop nano wget curl

# Logout and login again for group changes to take effect
exit
```

### 7.3 SSH Back In

```bash
# SSH back in
ssh -i ~/.ssh/form17c-key.pem ec2-user@$EC2_PUBLIC_IP

# Verify Docker works without sudo
docker ps
# Should show empty list (no containers yet)
```

### 7.4 Create Application Directory

```bash
# Create directory for application
mkdir -p ~/form17c
cd ~/form17c

# Verify AWS credentials (from IAM role)
aws sts get-caller-identity
# Should show your assumed role

# Test S3 access
aws s3 ls s3://form17c-uploads-incshakti/
# Should show empty bucket or test files
```

---

## Step 8: Deploy Application

### 8.1 Clone Repository

```bash
# Clone your repository
git clone https://github.com/YOUR_USERNAME/form17c-production.git ~/form17c
cd ~/form17c

# Verify files
ls -la
# Should see: admin-app/, backend/, upload-pwa/, nginx.conf, etc.
```

### 8.2 Generate Secrets

```bash
# Generate JWT secret (64 bytes)
JWT_SECRET=$(openssl rand -base64 64 | tr -d '\n')
echo "JWT_SECRET=$JWT_SECRET"

# Generate link signing secret (32 bytes)
LINK_SECRET=$(openssl rand -base64 32 | tr -d '\n')
echo "LINK_SECRET=$LINK_SECRET"

# ⚠️ SAVE THESE SECRETS! You'll need them for .env.production
```

### 8.3 Create .env.production File

```bash
# Create production environment file
cat > .env.production << EOF
# Application Environment
NODE_ENV=production
PORT=3000

# Database Configuration
POSTGRES_DB=form17c_production
POSTGRES_USER=form17c_admin
POSTGRES_PASSWORD=$DB_PASSWORD
DATABASE_URL=postgresql://form17c_admin:$DB_PASSWORD@$RDS_ENDPOINT:5432/form17c_production

# Redis Configuration
REDIS_URL=redis://$REDIS_ENDPOINT:6379

# JWT Security
JWT_SECRET=$JWT_SECRET
JWT_EXPIRATION=7d
LINK_SIGNING_SECRET=$LINK_SECRET

# AWS Configuration
AWS_REGION=us-east-2

# S3 Storage Configuration
STORAGE_MODE=s3
S3_BUCKET_UPLOADS=form17c-uploads-incshakti
AWS_S3_UPLOADS_BUCKET=form17c-uploads-incshakti
AWS_S3_BACKUPS_BUCKET=form17c-backups-incshakti

# Application URLs
BASE_URL=https://incshakti.com
PUBLIC_URL=https://incshakti.com
ADMIN_APP_URL=https://incshakti.com/admin
UPLOAD_PWA_URL=https://incshakti.com
PWA_URL=https://incshakti.com

# CORS Configuration
CORS_ORIGINS=https://incshakti.com,https://www.incshakti.com

# Next.js Environment Variables
NEXT_PUBLIC_API_URL=https://incshakti.com/api

# SMS Configuration (Optional - configure later)
SMS_PROVIDER=fast2sms
# FAST2SMS_APIKEY=your_api_key
# FAST2SMS_SENDER_ID=your_sender_id

# Logging
LOG_LEVEL=info
EOF

# Secure the file
chmod 600 .env.production

# Verify file
cat .env.production
```

### 8.4 Test Database Connection

```bash
# Test PostgreSQL connection
docker run --rm -e PGPASSWORD=$DB_PASSWORD postgres:16-alpine \
  psql -h $RDS_ENDPOINT -U form17c_admin -d postgres -c "SELECT version();"

# Should show PostgreSQL version
```

### 8.5 Build Docker Images

```bash
# Build all containers (this will take 10-15 minutes)
docker-compose -f docker-compose.production.yml build --no-cache

# Verify images were created
docker images
# Should see: form17c-backend, form17c-admin-app, form17c-upload-pwa
```

### 8.6 Start Services (Without Nginx first)

```bash
# Start database and redis first
docker-compose -f docker-compose.production.yml up -d postgres redis

# Wait for them to be healthy
sleep 30

# Check status
docker-compose -f docker-compose.production.yml ps

# Start backend
docker-compose -f docker-compose.production.yml up -d backend

# Wait for backend to be healthy
sleep 30

# Check logs
docker-compose -f docker-compose.production.yml logs backend

# Start frontend apps
docker-compose -f docker-compose.production.yml up -d admin-app upload-pwa

# Check all services
docker-compose -f docker-compose.production.yml ps
# All should show "Up" or "Up (healthy)"
```

### 8.7 Run Database Migrations

```bash
# Run migrations
docker-compose -f docker-compose.production.yml exec backend npm run migration:run

# Verify migrations
docker-compose -f docker-compose.production.yml exec backend npm run migration:show
```

### 8.8 Create Admin User

```bash
# Create admin user
docker-compose -f docker-compose.production.yml exec backend node -e "
const bcrypt = require('bcrypt');
const password = 'CHANGE_THIS_PASSWORD_123!';
bcrypt.hash(password, 10).then(hash => console.log('Hashed password:', hash));
"

# Note the hashed password, then insert into database:
docker-compose -f docker-compose.production.yml exec postgres psql -U form17c_admin -d form17c_production -c "
INSERT INTO admin_users (id, name, email, password_hash, role, created_at, updated_at)
VALUES (gen_random_uuid(), 'Admin User', 'admin@incshakti.com', 'PASTE_HASHED_PASSWORD_HERE', 'super_admin', NOW(), NOW());
"

# Or use the create-admin script if available
docker-compose -f docker-compose.production.yml exec backend node create-admin.js
```

### 8.9 Test Application (HTTP only, before SSL)

```bash
# Test backend API
curl http://localhost:3000/api/health
# Should return: {"status":"ok"}

# Test admin app
curl -I http://localhost:3001
# Should return: 200 OK

# Test upload PWA
curl -I http://localhost:3002
# Should return: 200 OK
```

---

## Step 9: Setup SSL Certificate

### 9.1 Prepare for Certbot

```bash
# Create directories for certbot
sudo mkdir -p /home/ec2-user/form17c/certbot/conf
sudo mkdir -p /home/ec2-user/form17c/certbot/www

# Set ownership
sudo chown -R ec2-user:ec2-user /home/ec2-user/form17c/certbot
```

### 9.2 Start Nginx (HTTP only first)

First, temporarily modify nginx.conf to listen on port 80 only for certbot validation.

Create temporary nginx config:
```bash
cat > nginx-temp.conf << 'EOF'
user nginx;
worker_processes auto;
error_log /var/log/nginx/error.log notice;
pid /var/run/nginx.pid;

events {
    worker_connections 1024;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;

    server {
        listen 80;
        server_name incshakti.com www.incshakti.com;

        # For certbot validation
        location /.well-known/acme-challenge/ {
            root /var/www/certbot;
        }

        # Proxy other requests to admin app
        location / {
            proxy_pass http://admin-app:3001;
            proxy_set_header Host $host;
        }
    }
}
EOF

# Start nginx with temporary config
docker run -d --name nginx-temp \
  --network form17c-prod-network \
  -p 80:80 \
  -v $(pwd)/nginx-temp.conf:/etc/nginx/nginx.conf:ro \
  -v $(pwd)/certbot/www:/var/www/certbot:ro \
  nginx:alpine
```

### 9.3 Get SSL Certificate

```bash
# Request certificate
docker-compose -f docker-compose.production.yml run --rm certbot certonly \
  --webroot \
  --webroot-path=/var/www/certbot \
  -d incshakti.com \
  -d www.incshakti.com \
  --email your-email@example.com \
  --agree-tos \
  --no-eff-email \
  --force-renewal

# If successful, certificates will be in:
# /home/ec2-user/form17c/certbot/conf/live/incshakti.com/
```

### 9.4 Start Production Nginx

```bash
# Stop temporary nginx
docker stop nginx-temp
docker rm nginx-temp

# Start production nginx with SSL
docker-compose -f docker-compose.production.yml up -d nginx

# Check nginx logs
docker-compose -f docker-compose.production.yml logs nginx

# Verify all services
docker-compose -f docker-compose.production.yml ps
```

### 9.5 Test SSL

```bash
# From your local machine, test SSL
curl -I https://incshakti.com
# Should return: 200 OK with SSL certificate info

# Test redirect
curl -I http://incshakti.com
# Should return: 301 redirect to https://incshakti.com
```

---

## Step 10: Configure DNS

### 10.1 Get Route 53 Hosted Zone (if using Route 53)

```bash
# Create hosted zone (if not already created)
aws route53 create-hosted-zone \
  --name incshakti.com \
  --caller-reference $(date +%s)

# Get hosted zone ID
ZONE_ID=$(aws route53 list-hosted-zones \
  --query "HostedZones[?Name=='incshakti.com.'].Id" \
  --output text | cut -d'/' -f3)

echo "Hosted Zone ID: $ZONE_ID"

# Get nameservers
aws route53 get-hosted-zone --id $ZONE_ID \
  --query 'DelegationSet.NameServers' \
  --output table
```

### 10.2 Update Domain Nameservers

**Action Required:** Update your domain registrar to use the Route 53 nameservers shown above.

Example nameservers:
- ns-1234.awsdns-12.org
- ns-567.awsdns-56.com
- ns-890.awsdns-89.net
- ns-1234.awsdns-12.co.uk

### 10.3 Create DNS Records

Create `dns-records.json`:
```json
{
  "Changes": [
    {
      "Action": "CREATE",
      "ResourceRecordSet": {
        "Name": "incshakti.com",
        "Type": "A",
        "TTL": 300,
        "ResourceRecords": [
          {
            "Value": "YOUR_EC2_ELASTIC_IP"
          }
        ]
      }
    },
    {
      "Action": "CREATE",
      "ResourceRecordSet": {
        "Name": "www.incshakti.com",
        "Type": "A",
        "TTL": 300,
        "ResourceRecords": [
          {
            "Value": "YOUR_EC2_ELASTIC_IP"
          }
        ]
      }
    }
  ]
}
```

Replace `YOUR_EC2_ELASTIC_IP` with your actual IP, then:

```bash
# Apply DNS records
aws route53 change-resource-record-sets \
  --hosted-zone-id $ZONE_ID \
  --change-batch file://dns-records.json

# Check DNS propagation (may take 5-10 minutes)
dig incshakti.com
dig www.incshakti.com

# Or use nslookup
nslookup incshakti.com
```

### 10.4 Wait for DNS Propagation

```bash
# Check DNS from different locations
# Online tools:
# - https://www.whatsmydns.net/#A/incshakti.com
# - https://dnschecker.org/

# Once propagated, test from your local machine:
curl -I https://incshakti.com
ping incshakti.com
```

---

## Verification & Testing

### Test All Endpoints

```bash
# From your local machine:

# 1. Test Homepage
curl -I https://incshakti.com/
# Expected: 200 OK

# 2. Test Admin Login
curl -I https://incshakti.com/login
# Expected: 200 OK

# 3. Test Upload Form
curl -I https://incshakti.com/form17C
# Expected: 200 OK

# 4. Test API Health
curl https://incshakti.com/api/health
# Expected: {"status":"ok"}

# 5. Test HTTPS Redirect
curl -I http://incshakti.com/
# Expected: 301 Moved Permanently → https://incshakti.com/
```

### Test in Browser

- [ ] Visit https://incshakti.com → See homepage with "Open Upload Form" button
- [ ] Click "Open Upload Form" → Opens /form17C page
- [ ] Click "Admin Login" → Opens /login page
- [ ] Login with admin credentials → See dashboard
- [ ] Navigate to Booths → See booth list
- [ ] Navigate to ACs → See AC list
- [ ] Upload a test image from upload form → Verify S3 upload
- [ ] Check booth detail page → See uploaded image
- [ ] Verify image loads (from S3)

### Check Application Logs

```bash
# SSH into EC2
ssh -i ~/.ssh/form17c-key.pem ec2-user@$EC2_PUBLIC_IP

cd ~/form17c

# Check all services
docker-compose -f docker-compose.production.yml ps

# Check backend logs
docker-compose -f docker-compose.production.yml logs backend

# Check admin app logs
docker-compose -f docker-compose.production.yml logs admin-app

# Check upload PWA logs
docker-compose -f docker-compose.production.yml logs upload-pwa

# Check nginx logs
docker-compose -f docker-compose.production.yml logs nginx

# Check for errors
docker-compose -f docker-compose.production.yml logs | grep -i error
```

### Verify S3 Uploads

```bash
# List files in S3
aws s3 ls s3://form17c-uploads-incshakti/ --recursive

# Check file accessibility
# Visit image URL in browser or:
curl -I "https://incshakti.com/api/uploads/path/to/image.jpg"
```

---

## Monitoring & Maintenance

### Setup CloudWatch Logging (Optional)

```bash
# Install CloudWatch agent on EC2
wget https://s3.amazonaws.com/amazoncloudwatch-agent/amazon_linux/amd64/latest/amazon-cloudwatch-agent.rpm
sudo rpm -U ./amazon-cloudwatch-agent.rpm

# Configure CloudWatch agent
# Follow AWS documentation: https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/Install-CloudWatch-Agent.html
```

### Regular Maintenance Tasks

```bash
# Backup database (run daily)
docker-compose -f docker-compose.production.yml exec postgres \
  pg_dump -U form17c_admin form17c_production | \
  gzip | aws s3 cp - s3://form17c-backups-incshakti/db-backup-$(date +%Y%m%d-%H%M%S).sql.gz

# Clean up Docker
docker system prune -af --volumes
docker-compose -f docker-compose.production.yml down
docker-compose -f docker-compose.production.yml up -d

# Update SSL certificate (automatic, but can be done manually)
docker-compose -f docker-compose.production.yml run --rm certbot renew
docker-compose -f docker-compose.production.yml restart nginx

# Update application
cd ~/form17c
git pull
docker-compose -f docker-compose.production.yml build --no-cache
docker-compose -f docker-compose.production.yml up -d
```

### Monitor Resource Usage

```bash
# Check disk space
df -h

# Check memory
free -h

# Check Docker stats
docker stats

# Check running containers
docker ps
```

---

## Troubleshooting

### Application Won't Start

```bash
# Check logs
docker-compose -f docker-compose.production.yml logs

# Check environment variables
cat .env.production

# Restart everything
docker-compose -f docker-compose.production.yml down
docker-compose -f docker-compose.production.yml up -d

# Check individual services
docker-compose -f docker-compose.production.yml logs backend
docker-compose -f docker-compose.production.yml logs admin-app
```

### Database Connection Issues

```bash
# Test from EC2
docker run --rm -e PGPASSWORD=$DB_PASSWORD postgres:16-alpine \
  psql -h $RDS_ENDPOINT -U form17c_admin -d form17c_production -c "SELECT 1;"

# Check security group rules
aws ec2 describe-security-groups --group-ids $RDS_SG_ID

# Check RDS status
aws rds describe-db-instances --db-instance-identifier form17c-production
```

### S3 Upload Failures

```bash
# Check IAM role
aws sts get-caller-identity

# Test S3 access
aws s3 ls s3://form17c-uploads-incshakti/

# Upload test file
echo "test" > test.txt
aws s3 cp test.txt s3://form17c-uploads-incshakti/test.txt

# Check bucket permissions
aws s3api get-bucket-policy --bucket form17c-uploads-incshakti
```

### SSL Certificate Issues

```bash
# Check certificate
openssl s_client -connect incshakti.com:443 -servername incshakti.com < /dev/null

# Renew certificate
docker-compose -f docker-compose.production.yml run --rm certbot renew --force-renewal

# Check nginx configuration
docker-compose -f docker-compose.production.yml exec nginx nginx -t

# Restart nginx
docker-compose -f docker-compose.production.yml restart nginx
```

### DNS Not Working

```bash
# Check DNS records
dig incshakti.com
dig www.incshakti.com

# Check Route 53
aws route53 list-resource-record-sets --hosted-zone-id $ZONE_ID

# Verify nameservers
whois incshakti.com | grep -i "name server"
```

---

## Backup & Recovery

### Database Backups

```bash
# Manual backup
docker-compose -f docker-compose.production.yml exec postgres \
  pg_dump -U form17c_admin form17c_production | \
  gzip | aws s3 cp - s3://form17c-backups-incshakti/manual-backup-$(date +%Y%m%d).sql.gz

# Automated backup (add to crontab)
crontab -e

# Add this line:
0 3 * * * cd /home/ec2-user/form17c && docker-compose -f docker-compose.production.yml exec postgres pg_dump -U form17c_admin form17c_production | gzip | aws s3 cp - s3://form17c-backups-incshakti/auto-backup-$(date +\%Y\%m\%d-\%H\%M\%S).sql.gz
```

### Restore from Backup

```bash
# List backups
aws s3 ls s3://form17c-backups-incshakti/

# Download backup
aws s3 cp s3://form17c-backups-incshakti/backup-20250108.sql.gz .

# Restore
gunzip backup-20250108.sql.gz
docker-compose -f docker-compose.production.yml exec -T postgres \
  psql -U form17c_admin -d form17c_production < backup-20250108.sql
```

### S3 Backups

S3 versioning is enabled, so you can recover deleted files:

```bash
# List versions
aws s3api list-object-versions --bucket form17c-uploads-incshakti

# Restore specific version
aws s3api get-object \
  --bucket form17c-uploads-incshakti \
  --key path/to/file.jpg \
  --version-id VERSION_ID \
  restored-file.jpg
```

---

## Summary Checklist

### Infrastructure Created
- [x] S3 buckets (uploads, backups)
- [x] RDS PostgreSQL database
- [x] ElastiCache Redis cluster
- [x] EC2 instance with Elastic IP
- [x] Security groups configured
- [x] IAM roles and policies
- [x] SSL certificate (Let's Encrypt)
- [x] DNS configured (Route 53)

### Application Deployed
- [x] Docker and Docker Compose installed
- [x] Repository cloned
- [x] Environment variables configured
- [x] Containers built and running
- [x] Database migrations completed
- [x] Admin user created
- [x] All services healthy

### Security
- [x] HTTPS enabled with SSL
- [x] HTTP → HTTPS redirect
- [x] Security headers configured
- [x] S3 buckets encrypted
- [x] Database encrypted at rest
- [x] IAM role-based access (no hardcoded credentials)
- [x] Security groups properly configured

### Verification
- [x] Homepage loads (https://incshakti.com)
- [x] Admin login works
- [x] Upload form accessible
- [x] API responding
- [x] File uploads working (S3)
- [x] Images loading correctly
- [x] SSL certificate valid
- [x] DNS resolving correctly

---

## 🎉 Congratulations!

Your Form 17C Election Monitoring System is now **LIVE in PRODUCTION** on **incshakti.com**!

### Next Steps

1. **Monitor the application** for the first 24-48 hours
2. **Test all features** thoroughly
3. **Setup automated backups** (cron jobs)
4. **Configure CloudWatch alerts**
5. **Document any custom configurations**
6. **Train users** on the system
7. **Plan for scaling** if needed

### Support Resources

- AWS Documentation: https://docs.aws.amazon.com/
- Docker Documentation: https://docs.docker.com/
- PostgreSQL Documentation: https://www.postgresql.org/docs/
- Let's Encrypt: https://letsencrypt.org/docs/

---

**Deployment Date:** _____________
**Deployed By:** _____________
**Production URL:** https://incshakti.com

---

**END OF DEPLOYMENT GUIDE**
