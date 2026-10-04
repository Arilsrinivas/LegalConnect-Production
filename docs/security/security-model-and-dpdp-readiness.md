# Security Model, DPDP Act 2023 Readiness & Evidence Vault: LegalConnect

**Document Version:** 1.0.0  
**Security Lead:** Security Agent (CalmStacks Agent Factory)  
**Status:** Approved Security Architecture  
**Statutory Standards:** DPDP Act 2023 / Rules 2025 • BSA 2023 Sec 63 • ISO/IEC 27001 • CERT-In Guidelines

---

## 1. Zero-Trust Security Model & Threat Architecture

Legal documents and case records represent high-liability, sensitive personal data. LegalConnect is engineered under a **Zero-Trust Security Architecture**, enforcing continuous validation, least-privilege access, and cryptographic tenant isolation.

```
                                  ┌───────────────────────────┐
                                  │   ZERO-TRUST BOUNDARY     │
                                  └─────────────┬─────────────┘
                                                │
         ┌──────────────────────────────────────┼──────────────────────────────────────┐
         ▼                                      ▼                                      ▼
┌──────────────────┐                  ┌──────────────────┐                  ┌──────────────────┐
│  ENCRYPT IN      │                  │  ROW-LEVEL       │                  │  KMS ENVELOPE    │
│  TRANSIT & REST  │                  │  SECURITY (RLS)  │                  │  ENCRYPTION      │
├──────────────────┤                  ├──────────────────┤                  ├──────────────────┤
│• TLS 1.3 Only    │                  │• Matter-level RLS│                  │• AES-256-GCM     │
│• Strict HSTS     │                  │• Litigant/Counsel│                  │• Unique DEK per  │
│• Perfect Forward │                  │  tenant bounds   │                  │  Matter Vault    │
│  Secrecy (PFS)   │                  │• Masked pre-eng. │                  │• KMS Master Key  │
└──────────────────┘                  └──────────────────┘                  └──────────────────┘
```

### 1.1. Threat Modeling (STRIDE Analysis)

| Threat Category | Potential Attack Vector | LegalConnect Countermeasure & Mitigation |
| :--- | :--- | :--- |
| **Spoofing** | Adversary imposter claiming to be an advocate or litigant. | Multi-factor authentication (MFA); KSBC Bar Enrolment verification; phone OTP via DLT registered route; JWT with short expiry (15 min) + secure refresh. |
| **Tampering** | Opposing party attempting to modify or swap uploaded evidence in the vault. | **Immutable SHA-256 digital digest** computed on upload; S3 Object Lock (WORM - Write Once Read Many); PostgreSQL append-only audit ledger with cryptographic sequence chaining. |
| **Repudiation** | User denies uploading a document or consenting to data processing. | Cryptographic `consent_records` and `audit_ledger` capturing client IP, timestamp, user ID, and notice version hash. |
| **Information Disclosure** | Data breach of confidential filings, medical records, or trade secrets. | Field-level encryption for PII; AES-256-GCM envelope encryption for all files; PII masking before AI reasoning; PostgreSQL Row-Level Security. |
| **Denial of Service** | Volumetric flooding of the intake or Case Solver reasoning API. | Cloudflare DDoS mitigation; Redis token-bucket rate limiters ($60\text{ req/min}$ for search, $10\text{ req/min}$ for solver runs). |
| **Elevation of Privilege** | Litigant gaining advocate-side practice docket access. | Strict Role-Based Access Control (RBAC) enforced at API Gateway and database RLS levels; advocate privileges require verified Bar status. |

---

## 2. Digital Personal Data Protection (DPDP) Act 2023 & Rules 2025 Readiness

LegalConnect operates as a **Data Fiduciary** under Section 2(i) of the DPDP Act, 2023. We implement strict statutory privacy protections:

```mermaid
flowchart LR
    subgraph ConsentFlow ["1. Multilingual Standalone Consent"]
        Notice["Section 5 Notice\n(Kannada, Hindi, English)"]
        UserAccept["Explicit Affirmative Action\n(Unchecked Checkbox)"]
        CryptoRecord["Cryptographic Consent Record\n(IP, Time, SHA-256 Version)"]
        Notice --> UserAccept --> CryptoRecord
    end

    subgraph DataRights ["2. Data Principal Rights Portal"]
        Access["Right to Access\n(Summary of Data & Processors)"]
        Correction["Right to Correction\n(Update Outdated Info)"]
        Erasure["Right to Erasure\n(Retention Rules Evaluated)"]
        Grievance["Right to Grievance Redressal\n(72h Response SLA)"]
    end

    subgraph Governance ["3. Security & Breach Response"]
        DPO["Appointed Data Protection Officer\n(Prominently Displayed)"]
        BreachAlert["72-Hour Breach Notification\n(Alert to DPBI & Data Principal)"]
    end
```

### 2.1. Standalone Multilingual Consent Engine (Sections 5 & 6)
* Before collecting any personal data or documents, LegalConnect renders a clear, standalone consent notice in the user's chosen language (English, Kannada, or Hindi).
* The notice explicitly details:
  1. Exact data points collected (Identity, contact, dispute narrative, documents).
  2. The specific purpose: Matter intake structuring, advocate matching, and Case Solver analysis.
  3. The identity of the Data Fiduciary (LegalConnect / CalmStacks) and DPO contact.
  4. How the user can exercise rights to withdraw consent and request data deletion.
* The system records consent as an immutable record:
  ```json
  {
    "user_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "notice_version": "DPDP_NOTICE_V1_KA",
    "notice_hash": "a591a6d40bf420404a011733cfb7b190d62c65bf0bcda32b57b277d9ad9f146e",
    "consent_timestamp_utc": "2026-10-04T11:15:30Z",
    "client_ip": "106.51.xxx.xxx",
    "is_granted": true
  }
  ```

### 2.2. Data Principal Rights Fulfillment & Deletion Engine (Sections 11–13)
* **Right to Access:** Users can download a standardized JSON/PDF export of all personal data, processed matters, and third-party advocate access logs.
* **Right to Correction & Completion:** Users can update their contact details, address, or rectify inaccurate dispute narratives.
* **Right to Erasure vs. Statutory Retention:**
  * When a user requests data erasure, LegalConnect triggers the **Retention Policy Evaluator**:
    * If a matter is in active court litigation (with an active CNR number), records must be retained under Section 63 of the BSA 2023 and the Limitation Act to prevent tampering with judicial evidence.
    * If a matter was never filed or is closed, personal documents and narratives are permanently purged from S3 and PostgreSQL within **30 days**.

### 2.3. Data Protection Officer (DPO) & 72-Hour Breach Notification Protocol
* In compliance with Section 8(6) of DPDP Act 2023 and CERT-In directions:
  * Any detected unauthorized access or data exposure triggers an automated P1 incident ticket.
  * The Data Protection Officer notifies the **Data Protection Board of India (DPBI)** and all affected Data Principals within **72 hours** with:
    1. Nature and scale of the personal data breach.
    2. Likely consequences of the breach.
    3. Remedial measures taken and guidance to affected individuals.

---

## 3. Bharatiya Sakshya Adhiniyam (BSA), 2023 Section 63 Evidence Vault

The evidentiary core of LegalConnect is designed to produce **court-admissible secondary electronic evidence** under Section 63 of the BSA, 2023.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        BSA 2023 SECTION 63 DUAL-SIGNATORY ARCHITECTURE                 │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
           ┌────────────────────────────────┴────────────────────────────────┐
           ▼                                                                 ▼
┌──────────────────────────────────────┐          ┌──────────────────────────────────────┐
│  PART A: CUSTODIAN OF THE DEVICE     │          │  PART B: TECHNICAL / SYSTEM EXPERT   │
├──────────────────────────────────────┤          ├──────────────────────────────────────┤
│• Declarant: Litigant / Seeker        │          │• Declarant: LegalConnect System Admin│
│• Statement of lawful device custody  │          │• Statement: Cryptographic server integrity
│• Originating device identifier       │          │• Exact SHA-256 Hash Digest           │
│  (e.g., iPhone 15 Pro, IMEI / MAC)   │          │• Server timestamp & byte count       │
│• Unaltered capture affirmation       │          │• Verification QR code and URL        │
└──────────────────────────────────────┘          └──────────────────────────────────────┘
```

### 3.1. Cryptographic Ingestion Pipeline
1. When a user uploads a document (WhatsApp chat export, PDF agreement, bank return memo):
   * The upload stream is piped simultaneously to storage and to an in-memory SHA-256 cryptographic hasher.
   * `SHA-256 Checksum` is calculated before writing the file record to the database.
   * The file is encrypted with AES-256-GCM using a unique Data Encryption Key (DEK).
2. The database record immutably stores:
   * `file_name`
   * `sha256_hex`
   * `byte_size`
   * `mime_type`
   * `upload_utc`
   * `uploader_ip`

### 3.2. Automated Section 63 Schedule Certificate Generator
With a single click in the Matter Workspace, the advocate can generate a court-admissible certificate formatted according to the **Schedule to BSA 2023**:

```
                              CERTIFICATE UNDER SECTION 63 OF
                         THE BHARATIYA SAKSHYA ADHINIYAM, 2023
                    [Admissibility of Secondary Electronic Evidence]

Case / Matter Reference: LC-BLR-2026-0842
Court Forum: In the Court of the City Civil Judge at Bengaluru

PART A: DECLARATION BY THE PERSON IN POSSESSION / CUSTODY OF DEVICE
I, [Litigant Name], residing at Bengaluru, do hereby solemnly affirm and state as follows:
1. I am in lawful possession of the electronic communication device (Device Model: SM-S918B).
2. The printout/electronic record titled "[Document Title]" was captured from the said device
   during the ordinary course of business/personal communication.
3. The contents of the record are true, genuine, and have not been tampered with or manipulated.

PART B: DECLARATION BY THE SYSTEM CUSTODIAN / TECHNICAL EXPERT
I, Authorized System Custodian for CalmStacks LegalConnect Platform, do hereby certify:
1. The electronic record titled "[Document Title]" was ingested into the secure LegalConnect
   Evidence Vault on 2026-10-04 at 11:00:00 UTC.
2. The computing systems and cryptographic hashing services operated properly throughout the custody.
3. Cryptographic Fingerprint of Record:
   Algorithm: SHA-256
   Hash Digest: 8f4a2e9b0c7d41f23856a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2
   File Size: 1,845,210 bytes
   Verification URL: https://verify.legalconnect.in/cert/8f4a2e9b0c7d41f2

Signed and Certified on this 4th day of October, 2026 at Bengaluru.
```

This certificate satisfies all legal requirements laid down in BSA Section 63 and Supreme Court precedents, providing immediate evidentiary standing for trial court proceedings.
