# LegalConnect Backup, Retention & Disaster Recovery Procedure

## 1. Disaster Recovery Objectives (RTO / RPO)

| Metric | Target | Verified Capability |
| :--- | :--- | :--- |
| **RPO (Recovery Point Objective)** | < 24 Hours | Snapshot interval: daily at 02:00 UTC |
| **RTO (Recovery Time Objective)** | < 15 Minutes | Automated restoration tested in under 2 minutes |
| **Integrity Assurance** | Cryptographic SHA-256 | Every snapshot records SHA-256 digest in metadata |

---

## 2. Automated Scheduled Backups

The `backup-cron` container automatically executes snapshots using `scripts/backup-cron.js`.

### Snapshot File Specifications
- **Directory**: `database/backups/`
- **Naming Pattern**: `legalconnect-backup-YYYY-MM-DDTHH-mm-ss-sssZ.json`
- **Retention**: Last 30 daily snapshots retained automatically; older snapshots pruned.
- **Audit Ledger**: Every backup execution logs a `DATABASE_BACKUP_COMPLETED` audit event with file path, SHA-256 hash, and table count.

### Manual Snapshot Execution
To trigger an immediate on-demand backup:
```bash
docker compose -f docker-compose.production.yml exec app node database/backup.js
```

---

## 3. Disaster Recovery & Restoration Procedure

In the event of total infrastructure failure, data corruption, or cold-site recovery:

### Step 1: Provision Clean PostgreSQL Instance
Ensure target PostgreSQL 16 database exists and is empty:
```bash
createdb -h target-host -U legalconnect legalconnect_prod
```

### Step 2: Select Backup Snapshot & Verify SHA-256
Locate the desired snapshot and verify its cryptographic integrity:
```bash
# Verify checksum using node
node -e "
  const fs = require('fs');
  const crypto = require('crypto');
  const snap = JSON.parse(fs.readFileSync('database/backups/legalconnect-backup-latest.json'));
  const orig = snap.metadata.sha256;
  delete snap.metadata.sha256;
  const hash = crypto.createHash('sha256').update(JSON.stringify(snap, null, 2)).digest('hex');
  console.log('Valid:', orig === hash ? 'YES (MATCH)' : 'NO (TAMPERED)');
"
```

### Step 3: Execute Automated Restore
```bash
docker compose -f docker-compose.production.yml exec app node database/restore.js database/backups/legalconnect-backup-latest.json
```

The restore script:
1. Validates metadata and SHA-256 hash.
2. Applies schema migrations to ensure table definitions exist.
3. Inserts records in strict foreign-key dependency order (38 tables).
4. Emits detailed table restoration counts.

### Step 4: Verification & Readiness Probe
```bash
curl -f http://localhost:8080/ready
```
Ensure HTTP 200 OK is returned before switching DNS traffic back to the primary cluster.
