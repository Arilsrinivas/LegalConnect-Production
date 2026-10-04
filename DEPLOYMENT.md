# LegalConnect Production Deployment Manual

## 1. System Overview & Deployment Topology

LegalConnect is architected as an enterprise-grade, India-first legal operating system. The production environment enforces strict containerization, remote PostgreSQL database clustering, private-by-default object storage, and an Nginx reverse proxy with TLS 1.2/1.3 termination.

```
Internet (HTTPS 443)
       │
       ▼
[ Nginx Reverse Proxy ] (TLS 1.2/1.3, Rate Limiting, CSP, HSTS)
       │
       ▼ (Internal Network)
[ LegalConnect App Cluster (Node.js 22 LTS) ]
       │                                     │
       ▼                                     ▼
[ Remote PostgreSQL 16 ]           [ MinIO / S3 Private Vault ]
(38 tables, transaction isolation) (SHA-256 hash digests, AES-256)
       │
       ▼
[ Scheduled Backup Worker ] (Rolling 30-day SHA-256 snapshots)
```

---

## 2. Prerequisites & Infrastructure Requirements

| Component | Minimum Specification | Production Recommendation |
| :--- | :--- | :--- |
| **Compute** | 2 vCPU, 4 GB RAM | 4 vCPU, 8 GB RAM (or Kubernetes cluster) |
| **Operating System** | Linux (Ubuntu 22.04 LTS / Debian 12 / RHEL 9) | Linux (Ubuntu 22.04 LTS) |
| **Container Engine** | Docker Engine 24.0+ & Docker Compose v2.20+ | Docker Engine with containerd |
| **Database** | PostgreSQL 16+ (Managed RDS / Cloud SQL) | High-Availability PostgreSQL 16 with Read Replica |
| **Object Storage** | S3-Compatible Bucket (MinIO / AWS S3 / GCS) | Private S3 Bucket with KMS Server-Side Encryption |
| **DNS & TLS** | Static Public IPv4, Domain `legalconnect.in` | Cloudflare / AWS Route 53 with SSL Certificates |

---

## 3. Environment Variables Configuration

Copy `production.env.template` to `.env` on your deployment host. **Never commit `.env` into source control.**

```bash
cp production.env.template .env
chmod 600 .env
```

### Mandatory Environment Keys

1. **`DATABASE_URL`**: Must point to a remote PostgreSQL 16 instance.
   ```env
   DATABASE_URL=postgresql://legalconnect_user:StrongPassword@postgres.internal.net:5432/legalconnect_prod?sslmode=require
   ```
   *Note: In production mode (`NODE_ENV=production`), the application strictly forbids embedded databases (PGlite) and will fail to boot if this is missing.*

2. **`JWT_SECRET`**: High-entropy 64+ character secret for token authentication.
   ```env
   JWT_SECRET=8f4a1c9e3b7d2f0a5e8c4b1d6f9a2e5c8b1d4f7a0e3c6b9d2f5a8c1e4b7d0a3f
   ```

3. **`STORAGE_DRIVER` & Object Storage**:
   ```env
   STORAGE_DRIVER=s3
   S3_ENDPOINT=https://s3.ap-south-1.amazonaws.com
   S3_BUCKET=legalconnect-production-vault
   S3_ACCESS_KEY=AKIAXXXXXXXXXXXXXXXX
   S3_SECRET_KEY=XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
   ```

4. **Payment Gateway (Dual-Mode Razorpay / UPI)**:
   ```env
   RAZORPAY_KEY_ID=rzp_live_XXXXXXXXXXXXXX
   RAZORPAY_KEY_SECRET=XXXXXXXXXXXXXXXXXXXXXXXX
   RAZORPAY_WEBHOOK_SECRET=XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
   ```
   *Note: If live keys are not configured, the system marks payments as `EXTERNAL_ACTIVATION_REQUIRED` and refuses to fake live charges.*

---

## 4. Production Deployment via Docker Compose

```bash
# 1. Pull base images and build optimized runner container
docker compose -f docker-compose.production.yml build

# 2. Run database migration check
docker compose -f docker-compose.production.yml run --rm app node database/migrate.js --status

# 3. Apply schema migrations if pending
docker compose -f docker-compose.production.yml run --rm app node database/migrate.js

# 4. Start all services in detached mode
docker compose -f docker-compose.production.yml up -d

# 5. Verify container health status
docker compose -f docker-compose.production.yml ps
```

---

## 5. Health & Readiness Verification

Test system readiness from the deployment host:

```bash
# Health Probe (HTTP 200 OK)
curl -i http://localhost:8080/health

# Database Readiness Probe (HTTP 200 OK)
curl -i http://localhost:8080/ready
```

Expected output:
```json
{
  "status": "ok",
  "version": "1.0.0",
  "database": "CONNECTED",
  "storage": "READY",
  "timestamp": "2026-10-04T15:55:00.000Z"
}
```

---

## 6. Zero-Downtime Rolling Update Procedure

1. Fetch latest verified commit from `origin/main`.
2. Build new container image tagged with commit SHA:
   ```bash
   docker build -t legalconnect:$(git rev-parse --short HEAD) .
   ```
3. Execute non-destructive schema migrations:
   ```bash
   docker run --rm --env-file .env legalconnect:$(git rev-parse --short HEAD) node database/migrate.js
   ```
4. Update `app` service containers with zero dropped requests:
   ```bash
   docker compose -f docker-compose.production.yml up -d --no-deps --build app
   ```
