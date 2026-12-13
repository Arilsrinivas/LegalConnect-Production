# LEGALCONNECT TECHNICAL AUDIT REPORT
## Phase 1: Existing System Architecture, Technology Stack & Technical Due Diligence
**Entity**: CalmStacks Systems Private Limited  
**Project**: LegalConnect  
**Auditor**: Principal Software Architect & Technical Due Diligence Analyst  
**Date**: November 2026  
**Document ID**: `CALM-LC-AUDIT-2026-001`  
**Classification**: Proprietary / Grant Due Diligence (Karnataka ELEVATE NxT)  

---

## 1. Executive Summary

LegalConnect is a full-stack legal technology platform developed by CalmStacks Systems Private Limited, designed to bridge the gap between citizens, licensed legal practitioners, and the Indian judicial ecosystem. The platform addresses pre-litigation grievance structuring, automated statutory cross-referencing, electronic evidence preservation under the Bharatiya Sakshya Adhiniyam (BSA) 2023, and Bar Council of India (BCI) Rule 36-compliant advocate discovery.

This technical audit was conducted via direct source code inspection of the production repository (`Arilsrinivas/LegalConnect-Production`), examining all backend modules, AI services, database migrations, frontend assets, testing harnesses, and deployment scripts.

### High-Level Architectural Verdict
1. **Application & Infrastructure Engineering**: **High Maturity (TRL 5)**. The platform features robust software engineering fundamentals, including clean modular separation, zero-trust Role-Based Access Control (RBAC), strict anti-Insecure Direct Object Reference (anti-IDOR) guards, transaction-safe storage reconciliation, and a comprehensive 200+ automated test suite across unit, integration, adversarial, and real-browser verification gates.
2. **Artificial Intelligence & RAG Subsystem**: **Deterministic Expert System (TRL 4)**. While the platform currently brands its analytical capability as an "AI Legal Assistant / Case Solver", the implementation is strictly a **deterministic, rule-based expert system** utilizing regex pattern extractors, hardcoded heuristic mappings, and relational SQL queries against seed registries. There are **zero neural embedding models, zero vector databases, zero hybrid search algorithms, and no active Large Language Model (LLM) API integrations** present in the codebase.
3. **Strategic R&D Opportunity**: The current architectural foundation provides an exceptionally clean, secure, and compliant substrate. The transition from the current deterministic rule-engine to a genuine, deep-tech, structure-aware Hybrid Retrieval-Augmented Generation (RAG) platform tailored for Indian law constitutes the primary research and development initiative for government grant funding (e.g., Karnataka ELEVATE NxT).

---

## 2. Technology Stack & Component Inventory

| Layer | Technology / Framework | Version / Driver | Implementation File Citations |
| :--- | :--- | :--- | :--- |
| **Runtime Environment** | Node.js (CommonJS) | `>= 20.x` LTS | [`package.json`](file:///c:/Users/User/Desktop/LegalConnect-Production/package.json#L1-L46) |
| **Web Server Framework** | Express.js | `v5.2.1` | [`backend/src/server.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/server.js#L1-L150) |
| **Primary Relational DB** | PostgreSQL | `v16 / 18.6` (RDS/EC2) | [`backend/src/db.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/db.js#L1-L80) |
| **Embedded DB (Dev/Test)** | ElectricSQL PGlite | `v0.5.8` (WASM/in-process) | [`backend/src/db.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/db.js#L56-L76) |
| **Authentication & Tokens** | JSON Web Tokens (`jsonwebtoken`) & `scrypt` | JWT `v9.0.3`, Node `crypto.scrypt` | [`backend/src/auth.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/auth.js#L1-L120) |
| **File Upload Handling** | Multer | `v2.4.0` | [`backend/src/modules/evidence.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/modules/evidence.js#L15-L26) |
| **Object Storage Driver** | Custom AWS SigV4 REST Client | Native Node `crypto` / `https` | [`backend/src/storage/s3Client.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/storage/s3Client.js#L1-L180), [`backend/src/storage/index.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/storage/index.js#L1-L60) |
| **Frontend Architecture** | Vanilla ES6 JavaScript, HTML5, CSS3, HTML5 Canvas | Native browser APIs (Zero framework overhead) | [`frontend/index.html`](file:///c:/Users/User/Desktop/LegalConnect-Production/frontend/index.html#L1-L200), [`frontend/js/app.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/frontend/js/app.js#L1-L300) |
| **Visual Graphing Engine**| Custom HTML5 Canvas Graph Visualizer | Native 2D Canvas Context | [`frontend/js/casegraph-vis.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/frontend/js/casegraph-vis.js#L1-L160) |
| **Testing Harness** | Node.js Test Runners & Puppeteer Core | `puppeteer-core: v25.12.0` | [`backend/tests/`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/tests/), [`scripts/validation/run-browser-verification.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/scripts/validation/run-browser-verification.js#L1-L250) |
| **Reverse Proxy & TLS** | Nginx | `v1.24+` | [`nginx/nginx.conf`](file:///c:/Users/User/Desktop/LegalConnect-Production/nginx/nginx.conf#L1-L120) |
| **Containerization** | Docker & Docker Compose | Multi-stage Dockerfile | [`Dockerfile`](file:///c:/Users/User/Desktop/LegalConnect-Production/Dockerfile), [`docker-compose.production.yml`](file:///c:/Users/User/Desktop/LegalConnect-Production/docker-compose.production.yml) |

---

## 3. Detailed Architectural Topology

The LegalConnect system follows a modular monolith architecture deployed within AWS ap-south-1 (Mumbai / Bengaluru), fronted by Nginx and Cloudflare TLS.

```
                           +-----------------------------------------------+
                           |          Client Browser (Vanilla ES6)         |
                           |  - Intake Flow  - CaseGraph Canvas  - Vault   |
                           +-----------------------+-----------------------+
                                                   | HTTPS (443)
                                                   v
                           +-----------------------------------------------+
                           |              Nginx Reverse Proxy              |
                           |  - Rate Limiting  - Security Headers - Gzip   |
                           +-----------------------+-----------------------+
                                                   | Reverse Proxy (Port 3000)
                                                   v
                           +-----------------------------------------------+
                           |            Express 5.2.1 Application          |
                           |-----------------------------------------------|
                           | [Auth & RBAC Middleware]                     |
                           | [Anti-IDOR Authorization Guards]              |
                           | [Audit Logger Ledger Service]                 |
                           +-------+---------------+---------------+-------+
                                   |               |               |
        +--------------------------+               |               +--------------------------+
        v                                          v                                          v
+--------------------------+    +----------------------------------+    +---------------------------+
|    PostgreSQL 16 Engine   |    |    AI & Reasoning Subsystem      |    |   Private Evidence Vault  |
|--------------------------|    |----------------------------------|    |---------------------------|
| - 38 Relational Tables   |    | - Multilingual Regex Extractors  |    | - Magic-Bytes Validation  |
| - CaseGraph Nodes/Edges  |    | - 11 Dispute Ingredient Engines  |    | - SHA-256 Fingerprinting  |
| - Authoritative Registry |    | - Statutory Limitation Engine    |    | - AWS SigV4 REST Client   |
| - Audit Append Ledger    |    | - 10-Point No-Hallucination Gate |    | - Private S3 / Local Disk |
| - Sessions & Passwords   |    | - BNS/IPC Temporal Concordance   |    | - BSA Sec 63 Certificates |
+--------------------------+    +----------------------------------+    +---------------------------+
```

---

## 4. Module-by-Module Codebase Audit

### 4.1 Authentication & Session Management
- **Source File**: [`backend/src/auth.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/auth.js#L1-L280)
- **Mechanisms**:
  - Passwords hashed using Node.js native `crypto.scrypt` with a cryptographically secure 16-byte random salt and timing-safe equality checks (`crypto.timingSafeEqual`) to eliminate timing side-channel attacks ([lines 28–60](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/auth.js#L28-L60)).
  - Dual-token lifecycle: Short-lived signed JWT access tokens (15-minute expiration) paired with cryptographically hashed refresh tokens stored in the `user_sessions` PostgreSQL table ([lines 95–140](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/auth.js#L95-L140)).
  - Explicit session revocation (`POST /auth/logout`) and refresh token rotation with IP/User-Agent tracking.
  - Zero-trust RBAC middleware (`requireRole`, `requireAuth`) enforcing four distinct privilege tiers: `LITIGANT`, `ADVOCATE`, `SME_ADMIN`, and `SYSTEM_ADMIN` ([lines 180–230](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/auth.js#L180-L230)). Public registration strictly forbids self-escalation to `SYSTEM_ADMIN` or `ADVOCATE`.

### 4.2 Matter Workspace & Anti-IDOR Authorization
- **Source File**: [`backend/src/modules/matters.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/modules/matters.js#L1-L520)
- **Mechanisms**:
  - Multi-tenant boundary isolation enforced on every route via `assertMatterAccess(matterId, req.user)` ([lines 35–80](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/modules/matters.js#L35-L80)).
  - Authorization Matrix:
    - `LITIGANT`: Can access only matters where `matters.user_id = req.user.id`.
    - `ADVOCATE`: Can access only matters where an active assignment exists in `matter_assignments` AND advocate status is `VERIFIED`.
    - `SYSTEM_ADMIN`: Read-only or supervised access with full immutable audit ledger recording.
  - Unmatched users attempting cross-tenant access receive strict `HTTP 403 Forbidden` errors with zero metadata leakage.

### 4.3 Evidence Vault & BSA 2023 Section 63 Engine
- **Source Files**: [`backend/src/modules/evidence.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/modules/evidence.js#L1-L350), [`backend/src/storage/index.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/storage/index.js#L1-L330), [`backend/src/storage/s3Client.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/storage/s3Client.js#L1-L200)
- **Mechanisms**:
  - Multi-layer file upload defense: Validates MIME types against allowed whitelist (PDF, JPEG, PNG, TIFF, DOC, DOCX), inspects magic bytes (preventing polyglot files), rejects Windows PE (`MZ`) and Linux ELF binaries, and enforces a 25MB ceiling ([`storage/index.js`: lines 22–38](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/storage/index.js#L22-L38)).
  - Real-time cryptographic hashing: Computes streaming SHA-256 digests over file buffers before persistence. Hashes are permanently recorded in `document_hashes`.
  - Transactional S3 Reconciliation: If database insertion fails post-S3 write, an automated rollback trigger immediately issues a SigV4 `DELETE` request to AWS S3, preventing orphaned storage objects ([`modules/evidence.js`: lines 140–180](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/modules/evidence.js#L140-L180)).
  - BSA 2023 Sec 63 Certification: Generates automated Schedule Part A (Digital Evidence Particulars) and Part B (System Controller Certification) certificates for court admissibility ([`modules/evidence.js`: lines 260–340](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/modules/evidence.js#L260-L340)).

### 4.4 BCI Rule 36-Compliant Advocate Onboarding & Directory
- **Source Files**: [`backend/src/modules/advocateOnboarding.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/modules/advocateOnboarding.js), [`backend/src/modules/advocateDirectory.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/modules/advocateDirectory.js)
- **Mechanisms**:
  - Full State Machine for Advocate Onboarding: `DRAFT` → `PENDING_REVIEW` → `NEEDS_MORE_INFO` → `VERIFIED` / `REJECTED` / `SUSPENDED`.
  - State Bar Council Enrolment verification requiring private upload of certificates into the Evidence Vault.
  - Strict compliance with Rule 36 of Bar Council of India (BCI) Standards of Professional Conduct:
    - Zero commercial ranking, zero sponsored prominence, zero customer star ratings or reviews.
    - Deterministic, neutral sorting (by State Bar enrolment date or alphabetical name).
    - Public directory surfaces only `VERIFIED` advocates with strict data minimization (hiding personal phone/email until formal consultation engagement).

### 4.5 CaseGraph: Relational Graph Knowledge Model
- **Source Files**: [`backend/src/modules/casegraph.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/backend/src/modules/casegraph.js#L1-L240), [`frontend/js/casegraph-vis.js`](file:///c:/Users/User/Desktop/LegalConnect-Production/frontend/js/casegraph-vis.js#L1-L160)
- **Mechanisms**:
  - Persists case topology in relational PostgreSQL tables `case_graph_nodes` and `case_graph_edges`.
  - Node types: `MATTER`, `PARTY`, `CLAIM`, `FACT`, `EVIDENCE_DOCUMENT`, `STATUTORY_SECTION`, `PRECEDENT_CITATION`, `PROCEDURAL_DEADLINE`.
  - Edge types: `SUBSTANTIATED_BY`, `GOVERNED_BY`, `CONTRADICTS_FACT`, `CORROBORATES_FACT`, `BINDS_PARTY`.
  - Graph traversal algorithms compute **Case Readiness Scores** by identifying evidentiary gaps (e.g., a `CLAIM` lacking a `SUBSTANTIATED_BY` edge to an `EVIDENCE_DOCUMENT`).
  - Rendered client-side via a high-performance native HTML5 Canvas engine with force-directed physics.

---

## 5. Current Implementation Status Matrix

| System Capability | Implementation Status | Verification Status | Source Reference |
| :--- | :--- | :--- | :--- |
| User Registration & Login | Fully Implemented | Verified (Automated Tests & Browser) | `backend/src/auth.js` |
| Zero-Trust RBAC | Fully Implemented | Verified (31 Red-Team Security Tests) | `backend/src/auth.js`, `backend/tests/security-redteam.test.js` |
| Anti-IDOR Authorization | Fully Implemented | Verified (Zero cross-tenant leaks) | `backend/src/modules/matters.js` |
| Multilingual Grievance Intake | Fully Implemented | Verified (Kannada, Hindi, English) | `ai/src/intakeExtraction.js` |
| Evidence Vault S3 Storage | Fully Implemented | Verified (23 Dedicated Tests Passed) | `backend/src/storage/index.js`, `backend/src/modules/evidence.js` |
| SHA-256 Vault Fingerprinting | Fully Implemented | Verified (Bit-for-bit check) | `backend/src/storage/index.js` |
| BSA 2023 Sec 63 Certification | Fully Implemented | Verified (Schedule Part A/B) | `backend/src/modules/evidence.js` |
| BCI Rule 36 Directory | Fully Implemented | Verified (39 Phase 6 Tests Passed) | `backend/src/modules/advocateDirectory.js` |
| Advocate Verification Admin | Fully Implemented | Verified (State machine audit) | `backend/src/modules/advocateOnboarding.js` |
| Limitation Date Calculations | Fully Implemented | Verified (1963 Act & Special Laws) | `ai/src/limitationEngine.js` |
| 10-Point Hallucination Gate | Fully Implemented | Verified (17 Adversarial Evals) | `ai/src/noHallucinationGate.js` |
| BNS/IPC Temporal Concordance| Fully Implemented | Verified (Art 20(1) 2024-07-01 Cutoff) | `ai/src/concordance.js` |
| Append-Only Audit Ledger | Fully Implemented | Verified (Cryptographic sequencing) | `backend/src/audit.js` |
| PDF Text Extraction / OCR | **Not Implemented** | Unverified (Stored as raw blobs) | None |
| Semantic Vector Search | **Not Implemented** | Unverified (SQL `ILIKE` only) | None |
| Hybrid RAG Search Pipeline | **Not Implemented** | Unverified | None |
| Live Neural LLM Inference | **Not Implemented** | Unverified (Rule templates only) | `ai/src/provider.js` |

---

## 6. Technical Limitations & Architectural Gaps

1. **Absence of Document Content Understanding (Document Blindness)**:
   - While the Evidence Vault successfully stores files in AWS S3 and validates SHA-256 digests, it **never extracts, parses, or OCRs the underlying text**. The legal reasoning pipeline cannot read what is inside an uploaded lease agreement, bank return memo, or statutory notice. It relies solely on user-entered metadata and file naming conventions.
2. **Relational Search Ceiling**:
   - Legal authorities are retrieved using hardcoded SQL queries (`WHERE act_name ILIKE ... AND section_number = ANY(...)`). If a user describes a factual situation using natural language synonyms not present in the hardcoded search map, the system fails to discover relevant statutory provisions.
3. **Template-Based Legal Synthesis**:
   - The "Case Solver" outputs static, pre-authored textual templates parameterized by regex-extracted dates and monetary amounts. It lacks semantic reasoning, contextual summarization, and analogical legal inference across precedents.
4. **Static Concordance Registry**:
   - The criminal law concordance table (`ai/src/concordance.js`) contains exactly 28 hardcoded provisions between IPC/CrPC/IEA and BNS/BNSS/BSA. It cannot resolve arbitrary penal sections or complex sub-clauses outside this static list.
5. **Single-Node Process Architecture**:
   - The application runs as a single Node.js process without a distributed task queue (e.g., Redis / BullMQ) or worker pool. CPU-intensive operations (such as upcoming PDF parsing, OCR, and embedding generation) will block the event loop unless offloaded to asynchronous background workers.

---

## 7. Due Diligence Conclusion & Recommendation

The existing codebase is an exemplary demonstration of rigorous, defensive web software engineering. It implements bulletproof security, clean data contracts, complete auditability, and strict adherence to Indian legal and regulatory mandates (BCI Rule 36, DPDP Act 2023, BSA 2023 Sec 63).

However, from an **AI/DeepTech perspective**, the system currently operates as a **Level-1 Symbolic Expert System**. It does not possess proprietary machine learning models, vector retrieval pipelines, or neural language generation. 

**Grant Readiness Recommendation**: The proposed transition from this deterministic foundation to an **Evidence-Grounded Multilingual Indian Legal RAG Architecture** provides a compelling, defensible DeepTech narrative for government grant funding (Karnataka ELEVATE NxT).
