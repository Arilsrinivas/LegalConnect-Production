# Product Architecture & System Topology: LegalConnect

**Document Version:** 1.0.0  
**Architect:** Architect Agent (CalmStacks Agent Factory)  
**Status:** Approved Architectural Baseline  
**Scope:** Full-Stack System Topology, Modular Service Boundaries, and Ingestion Pipelines

---

## 1. High-Level System Topology

LegalConnect is engineered as an **India-First Legal Operating System** using a clean modular service-oriented architecture. It balances high security and strict tenant isolation with low-latency document handling, multilingual AI orchestration, and persistent knowledge graph queries.

```mermaid
flowchart TD
    subgraph ClientLayer ["Client Layer (Web & Mobile Responsive)"]
        SeekerApp["Legal Seeker Web App\n(Next.js / React / Tailwind)"]
        AdvocateApp["Advocate SaaS Portal\n(Next.js / React / Tailwind)"]
        SMEPortal["SME Legal Ops Hub\n(Next.js / React / Tailwind)"]
    end

    subgraph APIGateway ["Edge & API Gateway Layer"]
        Gateway["Reverse Proxy & API Gateway\n(Envoy / NGINX / Cloudflare)"]
        AuthConsent["Auth, JWT & DPDP Consent Engine"]
        RateLimiter["Rate Limiting & Threat Defense"]
    end

    subgraph CoreServices ["Core Application Services"]
        IntakeService["Intake & Classification Service\n(Indic Multilingual NLP)"]
        AdvocateService["Advocate Registry & Verification\n(BCI Rule 36 Engine)"]
        MatterService["Matter Workspace & Timeline Engine"]
        CaseGraphService["CaseGraph Engine\n(Persistent Knowledge Graph)"]
        CaseSolverService["Case Solver Engine\n(Grounded Reasoning & Evals)"]
        EvidenceVaultService["Evidence Vault & BSA 63 Engine\n(SHA-256 Digest & Certs)"]
        PaymentBillingService["Payments & Tech Fee Service\n(UPI Gateway & Invoicing)"]
        CNRTrackerService["eCourts CNR Sync Service\n(Causelist & Docket Worker)"]
    end

    subgraph DataTier ["Data & Storage Layer"]
        PostgresDB[("PostgreSQL 16\nRelational Entities & Audit Ledger")]
        GraphDB[("CaseGraph Store\n(PostgreSQL pg_graph / Neo4j Engine)")]
        VectorStore[("Vector Embeddings\n(pgvector - India Code & e-SCR)")]
        EncryptedS3[("Encrypted Document Vault\n(AWS S3 Prod / MinIO Staging - SSE-AES256)")]
        RedisCache[("Redis 7\nSessions, Rate Limits & Pub/Sub")]
    end

    subgraph ExternalGateways ["External Authoritative & Integration Gateways"]
        IndiaCode["India Code Repository\n(Central & State Acts)"]
        eSCR["e-SCR & SC/HC Judgment Portal"]
        eCourts["eCourts Services / NJDG CNR Gateway"]
        UPIGateway["NPCI UPI Payment Gateway\n(Razorpay / Cashfree)"]
        eSignGateway["CCA Licensed eSign Gateway\n(Aadhaar eSign ESP)"]
    end

    ClientLayer --> APIGateway
    APIGateway --> CoreServices
    CoreServices --> DataTier
    CoreServices --> ExternalGateways
```

---

## 2. Component Service Boundaries & Responsibilities

| Service Name | Primary Responsibilities | Data Dependencies | Compliance Role |
| :--- | :--- | :--- | :--- |
| **Intake & Classification Service** | Receives plain-language audio/text in Kannada, Hindi, and English; cleans text; extracts parties, dates, claims, damages; maps to standard legal matter taxonomy. | Redis, Postgres (`matters`, `matter_intakes`) | Multilingual DPDP consent verification; PII redaction. |
| **Advocate Registry & Verification Service** | Manages advocate profiles, Karnataka State Bar Council (KSBC) enrolment format checks, court practice selections, and availability calendar. | Postgres (`advocates`, `bar_enrolments`) | Enforces BCI Rule 36: zero ratings, zero sponsored boosts, factual profiles only. |
| **Matter Workspace & Timeline Service** | Coordinates the unified chronological timeline; client-advocate messaging; task checklists; fee status; hearing schedules. | Postgres (`matters`, `matter_timeline`, `matter_messages`) | Strict tenant-level authorization; access audit trail. |
| **CaseGraph Service** | Maintains the persistent directed graph of legal matters, connecting Litigants, Advocates, Courts, Claims, Facts, Statutes, and Evidence. | Graph Store (`case_graph_nodes`, `case_graph_edges`) | Topological integrity of case representation. |
| **Case Solver Reasoning Engine** | Ingests matter facts; verifies evidence hashes; matches statutory ingredients (BNS, BNSS, BSA, NI Act, etc.); computes limitation periods; generates structured analytical dossiers. | Vector Store, Postgres (`statutory_provisions`, `citations`) | Zero-hallucination authority grounding; UPL guardrails. |
| **Evidence Vault & BSA 63 Service** | Generates real-time SHA-256 checksums; stores documents with AES-256-GCM; manages immutable audit log; generates BSA 2023 Section 63 Schedule Part A/B certificates. | S3 / MinIO, Postgres (`document_hashes`, `bsa_certificates`) | Bharatiya Sakshya Adhiniyam, 2023 Section 63 electronic evidence admissibility. |
| **Payments & Billing Service** | Generates UPI dynamic QR / deep links for ₹99+ platform tech fee; manages advocate SaaS subscriptions; generates GST invoices. | Postgres (`tech_fee_payments`, `advocate_subscriptions`) | Strict separation of platform SaaS fee vs advocate legal fee; no fee splitting. |
| **eCourts CNR Sync Service** | Ingests 16-character CNR numbers; queries court causelists and order repositories; pushes updates to matter timeline. | Postgres (`court_hearings`, `court_cnr_trackers`) | Automated court hearing intelligence. |

---

## 3. End-to-End Core Data Flows

### 3.1. Plain-Language Multilingual Intake & Matter Initialization
```mermaid
sequenceDiagram
    autonumber
    actor Seeker as Legal Seeker
    participant Web as Web Frontend (Next.js)
    participant Gateway as API Gateway
    participant Intake as Intake Service
    participant Consent as Consent Manager
    participant CaseGraph as CaseGraph Engine
    participant DB as PostgreSQL

    Seeker->>Web: Selects Language (Kannada/Hindi/English) & describes dispute
    Web->>Consent: Displays Standalone DPDP Consent Notice
    Seeker->>Web: Accepts Consent terms
    Web->>Gateway: POST /api/v1/intake/process (Grievance Text + Consent Payload)
    Gateway->>Consent: Cryptographically records consent (IP, timestamp, notice hash)
    Consent->>DB: INSERT into consent_records
    Gateway->>Intake: Process grievance
    Intake->>Intake: Extract entities (Parties, Dates, Dispute Type, Forum, Relief)
    Intake->>DB: INSERT into matters (Status: 'DRAFT_INTAKE')
    Intake->>CaseGraph: Initialize root MatterNode & initial Claim/Party nodes
    CaseGraph->>DB: INSERT into case_graph_nodes & case_graph_edges
    Intake-->>Web: Returns structured Matter Summary + Recommended Advocate criteria
    Web-->>Seeker: Displays structured plain-language summary & verified advocate list
```

### 3.2. Evidence Upload & BSA 2023 Section 63 Certification Flow
```mermaid
sequenceDiagram
    autonumber
    actor User as Litigant / Advocate
    participant Web as Web Frontend
    participant Vault as Evidence Vault Service
    participant S3 as Encrypted Object Storage (S3/MinIO)
    participant CaseGraph as CaseGraph Engine
    participant DB as PostgreSQL

    User->>Web: Selects digital file (WhatsApp chat export / PDF contract / invoice)
    Web->>Vault: Upload stream (multipart/form-data)
    Vault->>Vault: Stream compute SHA-256 Cryptographic Checksum
    Vault->>S3: PutObject with AES-256-GCM server-side encryption
    Vault->>DB: INSERT into evidence_documents & document_hashes (SHA-256, byte-count, IP, UTC)
    Vault->>CaseGraph: Create EvidenceDocumentNode & Edge SUBSTANTIATED_BY
    User->>Web: Clicks "Generate BSA Section 63 Certificate"
    Web->>Vault: POST /api/v1/evidence/{documentId}/certificate
    Vault->>Vault: Synthesize Schedule Part A (Litigant Custody) + Part B (System Custodian)
    Vault->>DB: INSERT into bsa_certificates with verification hash
    Vault-->>Web: Returns draft Section 63 PDF certificate with verification QR code & SHA-256 fingerprint
```

### 3.3. Case Solver Grounded Reasoning Pipeline
```mermaid
sequenceDiagram
    autonumber
    actor Advocate as Practicing Advocate
    participant Web as Web Frontend
    participant Solver as Case Solver Engine
    participant Grounding as Grounding & Verification Filter
    participant KB as India Code & e-SCR Vector Index
    participant DB as PostgreSQL

    Advocate->>Web: Opens Matter Workspace -> Triggers "Run Case Solver"
    Web->>Solver: POST /api/v1/matters/{matterId}/solver/analyze
    Solver->>DB: Fetch CaseGraph facts, claims, and verified evidence hashes
    Solver->>KB: Retrieve relevant statutory sections (e.g. NI Act Sec 138, BNS Sec 318)
    Solver->>Solver: Ingredient Extraction: Match facts against mandatory statutory elements
    Solver->>Solver: Limitation Analyzer: Compute statutory deadline from cause of action date
    Solver->>Grounding: Validate all generated legal propositions against canonical statutes & e-SCR citations
    Grounding->>Grounding: Assert zero unverified citations; check Negative Citation Graph
    Grounding-->>Solver: Verified assertions + statutory excerpts
    Solver->>DB: INSERT into case_solver_runs & case_solver_findings
    Solver-->>Web: Structured Case Dossier: Grounds, Missing Elements, Procedural Next Steps
    Web-->>Advocate: Displays interactive Case Brief with verified authority links
```

---

## 4. Technology Stack Selection & Architectural Rationale

| Layer | Chosen Technology | Architectural Rationale |
| :--- | :--- | :--- |
| **Frontend Framework** | **Next.js 14+ (App Router), React, TypeScript, Tailwind CSS** | Server-side rendering for fast initial paint; strict TypeScript contracts; effortless responsive viewport styling matching Gate BV requirements. |
| **API Backend** | **Node.js (TypeScript / Fastify or NestJS) or Python (FastAPI)** | High throughput I/O for document streaming; native JSON schema validation; seamless integration with LLM orchestration frameworks. |
| **Primary Relational Store** | **PostgreSQL 16** | ACID compliance for legal matters, strict foreign key constraints, JSONB support for flexible legal documents, robust row-level security (RLS). |
| **Vector Search Extension** | **pgvector (PostgreSQL extension)** | Co-locates vector embeddings of Indian statutes (India Code) and judgments (e-SCR) directly inside the relational database, avoiding dual-database sync complexity. |
| **Graph Modeling** | **Relational Adjacency / PostgreSQL CTEs + pg_graph** | Provides reliable, transactional graph queries for CaseGraph nodes and edges while preserving strict ACID guarantees with zero operational overhead of a separate graph cluster in Phase 1. |
| **Object Storage** | **Managed AWS S3 (Production) / MinIO (Staging S3-Compatible)** | Private bucket policy, SSE-AES256 encryption at rest, pre-signed expiring tokens (15m), object versioning, 7-year legal hold. Production strictly avoids containerized MinIO or local filesystem storage. |
| **Caching & Pub/Sub** | **Redis 7** | Sub-millisecond session validation, API rate-limiting tokens, WebSocket event broadcast for live matter timeline and messaging. |
| **Document Processing & Crypto** | **Node.js Crypto / Python hashlib & PyMuPDF** | Hardware-accelerated SHA-256 hash generation, PDF digital stamping, and Section 63 certificate layout generation. |

---

## 5. Security & Isolation Architecture

1. **Zero-Trust Boundary:** No internal service trusts another by default; inter-service communication utilizes mTLS or cryptographically signed service JWTs.
2. **Tenant & Matter Isolation:** Every matter workspace is protected by Row-Level Security (RLS) policies in PostgreSQL. An advocate can only view matters where they have been formally engaged by the litigant.
3. **Data Redaction Prior to Engagement:** In the discovery stage, litigants' names, phone numbers, and specific Aadhaar/PAN details are masked. Only the structured legal issue and jurisdictional court are shared with prospective advocates.
4. **Immutable Audit Ledger:** All state transitions (file upload, file download, solver run, message sent, consent updated) write an append-only row to the `audit_ledger` table with cryptographic sequence hashes.
