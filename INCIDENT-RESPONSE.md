# LegalConnect Security & Privacy Incident Response Plan

## 1. Incident Classification & Severity Levels

| Severity | Definition | Examples | Response SLA |
| :--- | :--- | :--- | :--- |
| **SEV-1 (Critical)** | Data breach involving personal data / unauthorized evidence access / systemic availability outage | PII exfiltration, vault encryption compromise, cross-tenant IDOR exploit | < 15 Minutes Response |
| **SEV-2 (High)** | Localized security anomaly / payment signature verification failure / abnormal auth spikes | Sustained credential stuffing attack, repeated invalid webhook signatures | < 1 Hour Response |
| **SEV-3 (Moderate)** | Non-exploitable vulnerability / single user access irregularity / minor sync failure | Ingestion sync lag from official portal, transient DB connection pool spike | < 4 Hours Response |
| **SEV-4 (Low)** | Informational event / minor UI glitch without privacy impact | Minor static asset error, cosmetic formatting glitch | Next Business Day |

---

## 2. Five-Phase Incident Response Lifecycle

```
[ 1. IDENTIFY ] ──▶ [ 2. CONTAIN ] ──▶ [ 3. ERADICATE ] ──▶ [ 4. RECOVER ] ──▶ [ 5. REPORT & LEARN ]
```

### Phase 1: Identification & Triage
- Automated alerts triggered by `security_events` table (e.g. `INVALID_PAYMENT_SIGNATURE`, `UNAUTHORIZED_DOCUMENT_ACCESS`).
- Security Agent and DPO alerted immediately for SEV-1 and SEV-2 events.

### Phase 2: Containment
- Revoke affected JWT tokens by rotating `JWT_SECRET` if session compromise is suspected.
- Isolate compromised container or block attacking IP at Nginx / WAF level:
  ```bash
  # Immediate IP ban in Nginx
  echo "deny 198.51.100.42;" >> /etc/nginx/conf.d/blocklist.conf
  docker compose -f docker-compose.production.yml exec nginx nginx -s reload
  ```

### Phase 3: Eradication
- Identify root cause via immutable audit ledger (`audit_ledger` sequence hashes).
- Deploy patch to fix vulnerability.
- Audit evidence vault file checksums against `document_hashes`.

### Phase 4: Recovery & Verification
- Re-run full test suites:
  ```bash
  npm test
  ```
- Verify zero regression under Gate BV with real Google Chrome.

### Phase 5: Reporting & Post-Mortem
- **DPDP 2023 Readiness**: Prepare formal notification package for the Data Protection Board of India (DPBI) and affected Data Principals within the statutory reporting window.
- Publish post-mortem detailing timeline, root cause, remedial actions, and preventative measures.
