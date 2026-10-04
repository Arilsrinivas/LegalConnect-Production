# LegalConnect Operations & Runbook Guide

## 1. Routine Operational Commands

### Application Status
```bash
# Check running containers
docker compose -f docker-compose.production.yml ps

# View live structured JSON logs (streaming)
docker compose -f docker-compose.production.yml logs -f app

# Inspect specific error events in structured logs
docker compose -f docker-compose.production.yml logs app | grep '"level":"ERROR"'
```

---

## 2. Database Management & Migrations

### Check Migration Status
```bash
docker compose -f docker-compose.production.yml exec app node database/migrate.js --status
```
Outputs tracked migrations with SHA-256 checksums, applied timestamps, and schema verification status.

### Connect to PostgreSQL Interactive Shell
```bash
docker compose -f docker-compose.production.yml exec postgres psql -U legalconnect -d legalconnect_prod
```

### Table Count Health Audit
```sql
SELECT table_name, (xpath('/row/cnt/text()', xml_count))[1]::text::int as count
FROM (
  SELECT table_name, table_schema, 
         query_to_xml(format('SELECT COUNT(*) as cnt FROM %I.%I', table_schema, table_name), false, true, '') as xml_count
  FROM information_schema.tables
  WHERE table_schema = 'public'
) t ORDER BY table_name;
```

---

## 3. Financial Settlement & Reconciliation

LegalConnect enforces strict BCI Rule 36 compliance:
- Professional fees are settled directly between clients and advocates.
- The platform charges solely a transparent technological convenience fee (₹99 + 18% GST = ₹116.82).

### Trigger Daily Financial Reconciliation
```bash
# Using Admin JWT Bearer Token
curl -X GET https://legalconnect.in/payments/reconciliation \
  -H "Authorization: Bearer <ADMIN_JWT_TOKEN>"
```

Expected Response:
```json
{
  "activationStatus": "EXTERNAL_ACTIVATION_REQUIRED",
  "gatewayMode": "SANDBOX",
  "auditTimestamp": "2026-10-04T16:00:00.000Z",
  "orderSummary": [...],
  "refundSummary": [...],
  "reconciliationStatus": "IN_SYNC"
}
```

---

## 4. Monitoring & Telemetry

### Key Metrics to Monitor
| Metric | Healthy Threshold | Escalation Trigger |
| :--- | :--- | :--- |
| **HTTP 5xx Error Rate** | 0.00% | > 0.05% over 5 minutes |
| **P95 API Latency** | < 150 ms | > 350 ms over 10 minutes |
| **Database Pool Saturation** | < 60% active | > 85% active connections |
| **Object Storage Free Capacity** | > 30% available | < 15% available disk |
| **Failed Webhook Replays** | 0 | > 5 within 1 hour |

---

## 5. Secret Rotation Runbook

### Rotating JWT Secret
1. Generate new 64-character secret.
2. Update `JWT_SECRET` in `.env`.
3. Restart application:
   ```bash
   docker compose -f docker-compose.production.yml restart app
   ```
4. Note: Existing user sessions will be prompted to re-authenticate.

### Rotating Database Credentials
1. Create new user/password in PostgreSQL.
2. Grant identical schema permissions.
3. Update `DATABASE_URL` in `.env`.
4. Gracefully restart application container.
5. Revoke previous user in PostgreSQL.
