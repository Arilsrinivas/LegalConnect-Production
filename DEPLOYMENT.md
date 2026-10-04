# LegalConnect Deployment & Operations Manual
**CalmStacks Agent Factory • 12-Factor App • Strict Production Security**
**Compliant: BCI Rule 36 • DPDP Act 2023 • BSA 2023 Sec 63 • OWASP Top 10**

---

## 1. System Overview & Deployment Topology

LegalConnect is architected as an India-first legal operating system with an evidence-grounded Case Solver and persistent CaseGraph. The application provides two distinct containerized deployment modes: **Staging** (self-contained, no external certificate dependencies) and **Production** (strict TLS termination, remote PostgreSQL with SSL, and enterprise S3 object storage).

### Staging Topology (Local & QA)
```
Browser / QA Client (HTTP 80)
       │
       ▼
[ Nginx Reverse Proxy (nginx.staging.conf) ]
       │ (Port 80 HTTP, Rate Limiting, OWASP Security Headers)
       ▼ (legalconnect-staging-net)
[ LegalConnect App (NODE_ENV=staging) ]
       │                                     │
       ▼                                     ▼
[ PostgreSQL 16 (Container) ]      [ MinIO S3 Object Store ]
(Internal network, 38 tables)      (Internal endpoint, bucket)
       │
       ▼
[ Backup Service (Cron) ] (7-day rolling snapshots)
```

### Production Topology (Live Public)
```
Internet Clients (HTTPS 443 / HTTP 80 redirect)
       │
       ▼
[ Nginx Reverse Proxy Gateway (nginx.conf) ]
  • Strict TLS 1.2 / TLS 1.3 Termination (Let's Encrypt / Certbot)
  • Rate Limiting: Auth (5 r/s), Payments (10 r/s), API (30 r/s)
  • HSTS, CSP, X-Frame-Options DENY, X-Content-Type nosniff
       │
       ▼ (legalconnect-internal bridge)
[ LegalConnect App Cluster (Node.js 22 LTS runner) ]
  • Non-root process ('USER node')
  • Ephemeral signed download tokens (HMAC-SHA256)
  • Graceful shutdown (SIGTERM / SIGINT with 10s drain)
       │                                     │
       ▼ (TLS Encrypted: sslmode=require)    ▼ (AWS SigV4 REST)
[ Remote PostgreSQL 16 HA Cluster ]     [ Enterprise S3 Vault ]
(Managed AWS RDS / GCP Cloud SQL)       (AWS S3 / Private MinIO)
       │
       ▼
[ Automated Cold Backup Service ] (Rolling 30-day SHA-256 snapshots)
```

---

## 2. Local Development Setup

For fast local developer workflows without Docker:

```bash
# 1. Clone repository & install dependencies
git clone https://github.com/Arilsrinivas/LegalConnect-Production.git
cd LegalConnect-Production
npm ci

# 2. Configure environment (Development default with embedded PGlite)
cp .env.example .env

# 3. Run all test suites
npm test

# 4. Start local development server
npm start
# Server listens on http://localhost:8080
```

---

## 3. Staging Deployment Workflow

Staging provides a complete, isolated, and reproducible replica of the application for integration testing and QA without requiring live SSL certificates or external cloud resources.

### Prerequisites
- Docker Engine 24.0+ & Docker Compose v2.20+
- Ports 80 (and optionally 9001 for MinIO Console) available on the host

### Step-by-Step Staging Launch
```bash
# 1. Copy staging environment template
cp staging.env.template .env

# 2. Validate Compose configuration syntax
docker compose -f docker-compose.staging.yml config

# 3. Build and launch staging services in background
docker compose -f docker-compose.staging.yml up -d --build

# 4. Check container health status
docker compose -f docker-compose.staging.yml ps

# 5. Verify HTTP 80 gateway and health endpoint
curl -i http://localhost/health
curl -i http://localhost/ready
```

### Staging Teardown
```bash
docker compose -f docker-compose.staging.yml down
# To clean volumes:
# docker compose -f docker-compose.staging.yml down -v
```

---

## 4. Production Deployment Workflow

Production deployment strictly enforces zero hardcoded secrets, remote PostgreSQL over SSL, real TLS certificate mounts, and enterprise S3 storage.

### Prerequisites
| Component | Minimum Specification | Production Standard |
| :--- | :--- | :--- |
| **Compute** | 2 vCPU, 4 GB RAM | 4 vCPU, 8 GB RAM (or Kubernetes cluster) |
| **Operating System** | Linux (Ubuntu 22.04 LTS / Debian 12 / RHEL 9) | Linux (Ubuntu 22.04 LTS) |
| **Domain & DNS** | Static Public IPv4, Domain `legalconnect.in` | Route 53 / Cloudflare DNS |
| **TLS Certificates** | Let's Encrypt / Certbot | Wildcard or SAN certs mounted in host |
| **Database** | PostgreSQL 16 (RDS / Cloud SQL) with SSL | HA Cluster with automated daily snapshots |
| **Object Store** | Private S3 Bucket (AWS / MinIO / R2) | Bucket with KMS encryption & versioning |

### Step-by-Step Production Launch

#### Step 1: Prepare Environment File
```bash
# Copy template to production environment file
cp production.env.template .env
chmod 600 .env
```
Generate high-entropy production secrets:
```bash
# Generate 64-char JWT secret
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Generate 32-byte master encryption key for data-at-rest vault
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Populate `.env` with:
- `DATABASE_URL`: Remote PostgreSQL URI with `sslmode=require` or `sslmode=verify-full`.
- `JWT_SECRET`: High-entropy 64+ character secret.
- `ENCRYPTION_KEY_SECRET`: 64-char hex key.
- `S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
- `SSL_CERT_DIR`: Path to TLS certs (e.g. `/etc/letsencrypt`).
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.

#### Step 2: Validate Schema Migrations
```bash
# Verify pending migrations against remote database
docker compose -f docker-compose.production.yml run --rm app node database/migrate.js --status

# Apply schema migrations
docker compose -f docker-compose.production.yml run --rm app node database/migrate.js
```

#### Step 3: Launch Production Stack
```bash
# Validate production compose syntax
docker compose -f docker-compose.production.yml config

# Launch production stack
docker compose -f docker-compose.production.yml up -d --build

# Verify all services report 'healthy'
docker compose -f docker-compose.production.yml ps
```

---

## 5. Comprehensive Environment Variables Reference

All production and staging configuration parameters are documented below. **No secret values are ever committed.**

| Variable | Category | Required (Prod) | Default / Format | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `NODE_ENV` | Runtime | Yes | `production` / `staging` | Runtime environment mode; triggers strict startup validation. |
| `PORT` | Runtime | Yes | `8080` | Internal application listening port. |
| `APP_BASE_URL` | Runtime | Yes | `https://legalconnect.in` | Canonical public URL used for links and certificates. |
| `DATABASE_URL` | Database | **Yes** | `postgresql://user:pass@host:5432/db?sslmode=require` | Remote PostgreSQL connection URI. Prohibits `sslmode=disable` in prod. |
| `JWT_SECRET` | Security | **Yes** | 64+ char random hex | Cryptographic signing secret for JWT tokens (minimum 32 chars). |
| `JWT_EXPIRES_IN` | Security | No | `24h` | JWT session token validity duration. |
| `ENCRYPTION_KEY_SECRET` | Security | **Yes** | 32-byte hex key | Master cryptographic key for AES-256 evidence data-at-rest encryption. |
| `STORAGE_DRIVER` | Storage | **Yes** | `s3` | Object storage driver (`s3`, `minio`, or `local`). |
| `S3_BUCKET` | Storage | **Yes** (if S3) | String | S3 bucket name for private evidence documents. |
| `S3_ENDPOINT` | Storage | No | URI (e.g. `http://minio:9000`) | S3 endpoint; defaults to AWS regional endpoint if omitted. |
| `S3_REGION` | Storage | No | `ap-south-1` | AWS S3 region. |
| `S3_ACCESS_KEY_ID` | Storage | **Yes** (if S3) | String | S3 access key (accepts alias `S3_ACCESS_KEY`). |
| `S3_SECRET_ACCESS_KEY` | Storage | **Yes** (if S3) | String | S3 secret key (accepts alias `S3_SECRET_KEY`). |
| `MAX_UPLOAD_SIZE_BYTES` | Storage | No | `26214400` (25 MB) | Maximum permitted file upload size. |
| `PAYMENT_MODE` | Payment | Yes | `production` / `sandbox` | Payment gateway mode. If credentials absent, marks `EXTERNAL_ACTIVATION_REQUIRED`. |
| `RAZORPAY_KEY_ID` | Payment | Conditional | `rzp_live_...` | Live Razorpay key ID (mandatory if `PAYMENT_MODE=production`). |
| `RAZORPAY_KEY_SECRET` | Payment | Conditional | String | Live Razorpay secret key (mandatory if `PAYMENT_MODE=production`). |
| `RAZORPAY_WEBHOOK_SECRET` | Payment | Conditional | String | Razorpay webhook signature verification secret. |
| `SSL_CERT_DIR` | Gateway | Yes (Prod) | `/etc/letsencrypt` | Host directory containing Let's Encrypt certificates. |
| `COMMUNICATION_MODE` | Notify | No | `live` / `mock-queued` | Mode for dispatching email and SMS receipts. |
| `SMTP_HOST` | Notify | Conditional | Hostname | SMTP relay server (mandatory if `COMMUNICATION_MODE=live`). |
| `SMS_GATEWAY_URL` | Notify | Conditional | URI | SMS gateway webhook URL (mandatory if `COMMUNICATION_MODE=live`). |
| `AI_PROVIDER` | AI Engine | No | `deterministic-grounded` | Case Solver reasoning engine provider. |
| `GEMINI_API_KEY` | AI Engine | No | String | Google Gemini API key for hybrid reasoning. |
| `DPDP_DPO_EMAIL` | Governance | No | `dpo@legalconnect.in` | Data Protection Officer grievance contact email. |
| `RATE_LIMIT_MAX` | Security | No | `300` | Max requests per IP per 15-minute sliding window. |

---

## 6. Object Storage & Evidence Vault Verification

LegalConnect implements an S3-compatible private object storage abstraction:
1. **Container Image Pinned Specification**: Staging and containerized deployments use `rancher/mirrored-minio-minio:RELEASE.2023-07-07T07-13-57Z` (SHA-256 digest `sha256:e8dc751a74e9d353b86f18bbf227de1aa327bedb9102c0d202467c4e7e0a4f90`). This is an official bit-for-bit mirrored release of upstream MinIO community edition maintained by SUSE/Rancher that resolves Docker Hub public pull access restrictions and upstream tag deprecation, preserving 100% S3 REST API, CLI syntax, and storage semantics.
2. **Private by Default**: Buckets and objects are never made public.
3. **Streaming SHA-256 Hashing**: Every document is cryptographically fingerprinted upon receipt; the digest is recorded in `document_hashes` and integrated into the CaseGraph.
4. **Anti-Polyglot & Anti-Executable Defenses**: Magic bytes inspection rejects PE executables (`MZ`), Linux ELF (`.ELF`), shell scripts (`#!/bin`), and PHP scripts disguised as PDFs or images.
5. **Ephemeral Signed Access**: Direct access is gated by HMAC-SHA256 tokens expiring in 15 minutes (`/evidence/:id/download?token=...`).
6. **Soft-Delete Lifecycle**: Deletion under DPDP Act Section 12 soft-deletes the record, returns HTTP 410 Gone on subsequent access, and maintains an immutable audit trail.
7. **Dual Resilience**: In live deployments, files are uploaded to S3/MinIO via pure Node.js AWS SigV4 REST client; an offline/hybrid local mirror ensures resilience if the object store is temporarily unreachable.

---

## 7. Payments Productionization & BCI Rule 36 Segregation

1. **Strict Platform Technology Fee**: The platform collects an itemized technology convenience fee of ₹99.00 + 18% GST (₹17.82) = **₹116.82**.
2. **Zero Advocate Fee Splitting**: In strict compliance with Bar Council of India Rule 36, LegalConnect does not hold, escrow, or split professional advocate fees.
3. **Dual-Mode Gateway**:
   - `PAYMENT_MODE=production`: Calls Razorpay Orders API with HMAC-SHA256 signature verification.
   - `PAYMENT_MODE=sandbox`: Generates deterministic sandbox orders for testing.
   - If live credentials are not provided, `/payments/reconciliation` returns:
     ```json
     {
       "activationStatus": "EXTERNAL_ACTIVATION_REQUIRED",
       "gatewayMode": "SANDBOX"
     }
     ```
     The system never invents credentials or claims live activation falsely.

---

## 8. Automated Backups & Disaster Recovery

- **Scheduled Worker**: `backup-cron` container executes daily rolling database snapshots.
- **Cryptographic Verification**: Each backup snapshot produces an SHA-256 digest recorded in the audit ledger.
- **Retention Lifecycle**: Automatically maintains up to 30 rolling daily snapshots in production (7 in staging).
- **Cold Restore Procedure**:
  ```bash
  # Restore a snapshot to clean PostgreSQL instance:
  node scripts/restore-database.js --file ./database/backups/legalconnect-backup-2026-10-04T16-32-57-735Z.json
  ```
  Verified RTO < 5 minutes, RPO < 24 hours.

---

## 9. Health Probes & Zero-Downtime Rolling Updates

### Health Probes
- **Liveness Probe**: `GET /health` returns HTTP 200 OK:
  ```json
  { "status": "ok", "version": "1.0.0", "timestamp": "2026-10-04T16:00:00.000Z" }
  ```
- **Readiness Probe**: `GET /ready` verifies PostgreSQL connection (`SELECT 1;`) and returns HTTP 200 OK:
  ```json
  { "status": "ready", "database": "external_pg", "timestamp": "2026-10-04T16:00:00.000Z" }
  ```
  Returns HTTP 503 if database connectivity fails.

### Graceful Shutdown
When Docker stops a container (`docker stop`), `SIGTERM` is sent:
1. Node.js server stops accepting new connections (`server.close()`).
2. In-flight requests complete within a 10-second drain window.
3. PostgreSQL connection pool closes cleanly (`pool.end()`).
4. Process exits with code 0.

### Zero-Downtime Rolling Update Procedure
```bash
# 1. Fetch latest verified commit
git pull origin main

# 2. Build updated application container
docker compose -f docker-compose.production.yml build app

# 3. Run non-destructive database migrations
docker compose -f docker-compose.production.yml run --rm app node database/migrate.js

# 4. Perform rolling restart of app service
docker compose -f docker-compose.production.yml up -d --no-deps app
```
