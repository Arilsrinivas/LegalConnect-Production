# LegalConnect Production Operations & Administration Guide

## 1. System Architecture & Components
LegalConnect is designed as an India-first legal operating system with strict adherence to regulatory standards:
- **Application Server**: Express.js REST API with rate limiting, correlation IDs (`X-Request-Id`), CORS, and timing-safe authentication.
- **Database Engine**: PostgreSQL 16 (PGlite in `.data/postgres` for embedded/portable operation or external managed PostgreSQL via `DATABASE_URL`).
- **Cryptographic Evidence Vault**: Client-side WebCrypto SHA-256 digesting with draft BSA 2023 Section 63 Schedule Part A/B certification.
- **CaseGraph Knowledge Topology**: 12 deterministic node types and 16 edge types providing transparent evidentiary reasoning.
- **Case Solver Engine**: 10-point Zero-Hallucination Gatekeeper blocking unverified citations, foreign jurisdictions, and repealed colonial enactments.
- **Authoritative Legal Sources**: Official Source Registry connecting exclusively to India Code, Supreme Court e-SCR, High Courts, eCourts, and Official Gazette.
- **Billing Abstraction**: Segregated ₹99 + 18% GST platform tech fee checkout via UPI / Razorpay with cryptographic HMAC-SHA256 signature verification and idempotency protection.

---

## 2. Server Startup & Health Monitoring

### 2.1 Starting the Production Server
```bash
npm start
# Defaults to port 3000 or process.env.PORT
```

### 2.2 Health & Readiness Probes
- **Liveness Probe**:
  ```http
  GET /health
  ```
  Returns `HTTP 200`:
  ```json
  {
    "status": "ok",
    "timestamp": "2026-10-04T15:00:00.000Z",
    "version": "1.0.0"
  }
  ```
- **Readiness Probe**:
  ```http
  GET /ready
  ```
  Verifies database connectivity and returns database connection type (`pglite_embedded` or `external_pg`).

---

## 3. Configuration & Environment Variables

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | HTTP port for server binding |
| `DATABASE_URL` | *(None - PGlite used)* | Connection URI for external PostgreSQL 16 |
| `PG_DATA_DIR` | `.data/postgres` | Filesystem storage path for PGlite database |
| `JWT_SECRET` | *(Secure Fallback)* | Secret key for HS256 JWT session tokens |
| `RAZORPAY_KEY_ID` | `rzp_test_legalconnect` | Razorpay Merchant Key ID |
| `RAZORPAY_KEY_SECRET` | `sec_test_hmac_secret` | Cryptographic secret for signature verification |
| `DPO_CONTACT_EMAIL` | `dpo@legalconnect.in` | Data Protection Officer contact under DPDP 2023 |

---

## 4. Routine Administrative Workflows

### 4.1 Advocate KSBC Verification
1. Advocates submit their state bar enrolment number, year, and certificate upload via `POST /advocates/verify`.
2. Compliance Administrators inspect pending verifications via `GET /admin/advocates?verificationStatus=PENDING_VERIFICATION`.
3. Admin approves enrolment:
   ```http
   PATCH /admin/advocates/:id/verification
   Body: { "verificationStatus": "VERIFIED", "notes": "KSBC enrolment confirmed" }
   ```

### 4.2 Official Legal Source Synchronization
1. List registered official repositories:
   ```http
   GET /authoritative/sources
   ```
2. Trigger sync against approved source (e.g. `IN-INDIACODE` or `IN-SC-ESCR`):
   ```http
   POST /authoritative/sources/:sourceCode/sync
   ```

### 4.3 Handling DPDP 2023 Privacy Requests
1. Litigants submit statutory privacy requests (Access, Correction, Erasure) via `POST /privacy/requests`.
2. DPO reviews open requests via `GET /admin/privacy-requests`.
3. DPO marks request fulfilled:
   ```http
   POST /admin/privacy-requests/:id/resolve
   Body: { "resolution": "Personal data updated per Section 12 DPDP Act 2023" }
   ```

### 4.4 Audit Ledger Verification
To inspect the immutable audit sequence chain:
```http
GET /admin/audit-ledger
```
Every entry records `sequence_number`, `actor_id`, `action_type`, `entity_type`, and a cryptographic `state_hash` chained to the prior sequence.
