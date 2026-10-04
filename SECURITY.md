# LegalConnect Security Architecture & Threat Model

## 1. Zero-Trust Access & Anti-IDOR Matrix

LegalConnect operates on strict Zero-Trust object-level authorization across all multi-tenant boundaries.

```
Request ──▶ Authentication (JWT Scrypt / Ephemeral Token)
            │
            ├──▶ Global Role Gate (LITIGANT, ADVOCATE, SME, ADMIN)
            │
            └──▶ Object-Level Authorization Gate
                 ├── Matter: must be primary seeker, assigned advocate, or participant
                 ├── Evidence Vault: must own document or belong to authorized matter
                 ├── CaseGraph: mutations strictly forbidden to cross-tenant litigants
                 └── Payments: receipts accessible only by owner or compliance admin
```

### Verified Red-Team Security Tests (29/29 Passed)
- **Cross-Tenant IDOR Prevention**: Blocked 100% of unauthorized reads, mutations, CNR bindings, Case Solver triggers, and task creation across foreign matters.
- **Privilege Escalation**: Non-admin roles strictly blocked from advocate verification, audit ledgers, security event logs, and source synchronization.

---

## 2. Document Vault & Evidence Upload Security

To protect against malicious payloads, arbitrary code execution, and data corruption:

1. **Private by Default**: Files stored in private object storage; direct public URL enumeration is impossible.
2. **Strict MIME Whitelist**: Only `.pdf`, `.jpg`, `.jpeg`, `.png`, `.tiff`, `.docx` accepted.
3. **Magic-Bytes Inspection & Anti-Polyglot Check**:
   - Compares declared MIME/extension against initial byte headers (`%PDF` for PDF, `0xFFD8FF` for JPEG, `0x89504E47` for PNG).
   - Rejects spoofed files (e.g. HTML or scripts renamed to `.pdf`).
4. **Dangerous Binary Interception**:
   - Windows PE executables (`MZ`, `0x4D5A`)
   - Linux ELF binaries (`\x7fELF`)
   - Shell scripts (`#!/bin/...`)
   - PHP code (`<?php`)
5. **Ephemeral Signed Tokens**:
   - Secure private access granted via HMAC-SHA256 signed tokens with 15-minute expiration (`?token=...`).
   - Forged or expired tokens rejected with HTTP 403 Forbidden.
6. **Soft-Delete Lifecycle**:
   - Deleted documents marked `is_deleted = TRUE` under DPDP retention guidelines.
   - Subsequent downloads or hash verification requests return HTTP 410 Gone.

---

## 3. Cryptographic Proofs & Bharatiya Sakshya Adhiniyam 2023 (Sec 63)

- Every ingested file calculates streaming **SHA-256** digests recorded immutably in `document_hashes`.
- Automated BSA Sec 63 Schedule Part A/Part B certificate generation includes device metadata, software build, declarant identification, and verification QR URLs.
- **Statutory Judicial Review Disclaimer**: Certificates are generated as technological evidence preservation aids; legal admissibility remains subject to court discretion under BSA 2023 conditions.

---

## 4. Payment Gateway Security & Replay Prevention

- **Server-Side Order Generation**: Prevents client-side fee tampering.
- **Cryptographic HMAC-SHA256 Signatures**: Validates payments with merchant secret; forged signatures rejected immediately.
- **Webhook Replay Protection**: In-memory deduplication set caches webhook event IDs to prevent duplicate processing of replayed payloads.
- **External Activation Requirement**: When live merchant keys are absent, system reports `EXTERNAL_ACTIVATION_REQUIRED` and refuses to invent simulated live transaction success.
