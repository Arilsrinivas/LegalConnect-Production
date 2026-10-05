# LegalConnect Database Backup & Disaster Recovery Guide

## 1. Overview
LegalConnect operates on **PostgreSQL 16** (utilizing filesystem persistence via embedded PGlite engine in `.data/postgres` or external enterprise PostgreSQL via `DATABASE_URL`). 

To comply with the **Digital Personal Data Protection Act, 2023 (DPDP Act)** and **Bharatiya Sakshya Adhiniyam, 2023 (BSA 2023)** data preservation mandates, the platform provides automated, cryptographically verified backup and restoration utilities.

---

## 2. Backup Utility (`database/backup.js`)

### 2.1 Execution
To generate an immediate database snapshot:
```bash
node database/backup.js
```

### 2.2 Operational Mechanics
1. **Schema Discovery**: Queries `information_schema.tables` in the `public` schema and identifies all 37 production tables.
2. **Data Archiving**: Sequentially archives all records from each table into a structured snapshot.
3. **Cryptographic SHA-256 Digest**: Computes a SHA-256 digest of the entire JSON archive and embeds it in the snapshot manifest:
   ```json
   {
     "metadata": {
       "platform": "LegalConnect Production",
       "version": "1.0.0",
       "timestamp": "2026-10-04T15:01:34.480Z",
       "tableCount": 37,
       "sha256": "a8854db6b3373d39aa47d5c12ddb7e4e9d7540a4ddef564838251006090f4815"
     }
   }
   ```
4. **Output Location**: Snapshots are saved to `database/backups/legalconnect-backup-<ISO_TIMESTAMP>.json`.

---

## 3. Restore Utility (`database/restore.js`)

### 3.1 Execution
To restore from the latest snapshot in `database/backups`:
```bash
node database/restore.js
```

To restore from a specific snapshot file:
```bash
node database/restore.js "database/backups/legalconnect-backup-2026-10-04T15-01-34-168Z.json"
```

### 3.2 Integrity Verification & Dependency Ordering
1. **SHA-256 Validation**: Recomputes the SHA-256 digest of the data payload and verifies it against the snapshot manifest to ensure zero corruption or tampering.
2. **Schema Verification**: Runs migrations (`database/migrate.js`) to guarantee all 37 application tables (+1 `schema_migrations` tracking table = 38 total tables) exist before ingestion.
3. **Dependency Ordering**: Inserts data according to relational foreign key hierarchies:
   - Priority 1: `users`, `auth_credentials`, `advocates`, `source_registry`
   - Priority 2: `authoritative_documents`, `authority_relationships`, `statutory_provisions`, `citations`
   - Priority 3: `matters`, `matter_participants`, `matter_timeline`, `matter_messages`
   - Priority 4: `case_graph_nodes`, `case_graph_edges`, `case_solver_runs`, `case_solver_findings`
   - Priority 5: `evidence_documents`, `bsa_certificates`, `evidence_requests`
   - Priority 6: `procedural_tasks`, `procedural_deadlines`, `lawyer_instructions`, `appointments`
   - Priority 7: `payment_orders`, `tech_fee_payments`, `refund_records`
   - Priority 8: `notifications`, `notification_logs`, `privacy_requests`, `dpo_grievances`, `security_events`, `audit_ledger`

---

## 4. Disaster Recovery & Scheduled Backups
In production cloud environments (AWS, GCP, or on-premise):
1. **Cron Job Schedule**:
   ```cron
   # Daily incremental backup at 02:00 AM IST
   0 2 * * * cd /opt/legalconnect && node database/backup.js >> /var/log/legalconnect/backup.log 2>&1
   ```
2. **Offsite Replication**: Sync `database/backups/` to an encrypted, immutable object store bucket (e.g. AWS S3 with Object Lock or GCS Bucket Retention Policy).
3. **RTO & RPO Targets**:
   - **Recovery Point Objective (RPO)**: <= 24 hours (snapshot), with write-ahead logs providing point-in-time recovery.
   - **Recovery Time Objective (RTO)**: < 15 minutes to fully restore 38 tables.
