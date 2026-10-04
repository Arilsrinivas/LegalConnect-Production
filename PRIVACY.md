# LegalConnect Privacy & DPDP 2023 Compliance Framework

## 1. Statutory Alignment: Digital Personal Data Protection Act, 2023

LegalConnect is designed from the ground up to comply with the **Digital Personal Data Protection Act, 2023 (DPDP Act 2023)** and rules promulgated thereunder.

### Effective vs. Future Regulatory Controls
- **Currently Effective Controls**:
  - Affirmative, unbundled consent before ingesting grievance narratives or personal records.
  - Granular consent itemization in `consent_records`.
  - Right to access, correction, and erasure exercised via Data Principal requests (`/privacy/requests`).
  - Appointment and public disclosure of Data Protection Officer (DPO) contact details.
- **Future Controls & Technical Readiness**:
  - 72-hour breach reporting readiness architecture: The platform includes the telemetry and audit capability to report breaches within 72 hours, while recognizing the specific reporting timelines become operative upon notification of the applicable DPDP Rules.
  - Data Protection Board of India (DPBI) automated escalation adapters.

---

## 2. Zero-PII Logging Architecture

All system logs use structured JSON formatting via `backend/src/logger.js` with automated redaction of sensitive identifiers:
- **Aadhaar Numbers**: Masked to `XXXX-XXXX-1234`
- **Permanent Account Numbers (PAN)**: Masked to `XXXXX1234X`
- **Indian Mobile Numbers**: Masked to `+91-XXXXX-12345`
- **Authentication Credentials**: Passwords, JWTs, and API secrets are replaced with `[REDACTED_SECRET]`

---

## 3. Data Principal Rights & DPO Workflows

### Exercising DPDP Rights
Users can submit formal privacy requests at any time:
- **POST `/privacy/requests`**:
  - `REQUEST_ACCESS`: Download all personal data and case records.
  - `REQUEST_CORRECTION`: Update outdated personal information.
  - `REQUEST_ERASURE`: Exercise right to be forgotten (soft-deletes personal identifiers and archives case files subject to statutory legal hold).
  - `REVOKE_CONSENT`: Withdraw consent for platform processing.

### Data Protection Officer (DPO) Details
- **Designation**: Data Protection Officer, LegalConnect Technologies Private Limited
- **Email**: `dpo@legalconnect.in`
- **Jurisdiction**: Bengaluru, Karnataka, India
- **Grievance Resolution Window**: Maximum 7 business days from receipt.
