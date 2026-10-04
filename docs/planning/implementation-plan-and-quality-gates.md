# Implementation Plan & Multi-Agent Quality Gates: LegalConnect

**Document Version:** 1.0.0  
**Lead:** Lead Orchestrator & QA Agent (CalmStacks Agent Factory)  
**Status:** Approved Execution Blueprint  
**Standard:** CalmStacks Agent Factory Multi-Agent Protocol

---

## 1. Multi-Agent Phased Implementation Roadmap

The implementation of LegalConnect is structured across five sequential, highly coordinated engineering phases. Each phase is executed by specialist agents working in isolated Git worktrees under strict contract governance.

```
┌───────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                 LEGALCONNECT IMPLEMENTATION ROADMAP                               │
└──────────────────────────────────────────────────┬────────────────────────────────────────────────┘
                                                   │
    ┌───────────────────────────────┐              │              ┌───────────────────────────────┐
    │ PHASE 0: FOUNDATION (DONE)    │              │              │ PHASE 1: CORE INTAKE & HUB    │
    │ • PRD, Competitive Analysis   ├──────────────┼─────────────►│ • Next.js Web App Foundation  │
    │ • Contracts (API, SQL, Types) │              │              │ • Multilingual Intake Wizard  │
    │ • System Architecture & Specs │              │              │ • PostgreSQL Core Migrations  │
    └───────────────────────────────┘              │              └───────────────────────────────┘
                                                   │
    ┌───────────────────────────────┐              │              ┌───────────────────────────────┐
    │ PHASE 2: CASEGRAPH & VAULT    │              │              │ PHASE 3: CASE SOLVER ENGINE   │
    │ • CaseGraph Node/Edge Store   ├──────────────┼─────────────►│ • India Code Statutory Index  │
    │ • Real-time SHA-256 Hasher    │              │              │ • Ingredients Matching Engine │
    │ • BSA 2023 Sec 63 PDF Cert    │              │              │ • Limitation Act Calculator   │
    └───────────────────────────────┘              │              └───────────────────────────────┘
                                                   │
    ┌───────────────────────────────┐              │              ┌───────────────────────────────┐
    │ PHASE 4: ADVOCATE SAAS & UPI  │              │              │ PHASE 5: AUDIT & HARDENING    │
    │ • BCI Rule 36 Directory UI    ├──────────────┴─────────────►│ • Gate BV Real-Browser Audit  │
    │ • UPI Tech Fee Checkout       │                             │ • DPDP Privacy Compliance     │
    │ • eCourts 16-Char CNR Sync    │                             │ • Security SAST & Pen-Test    │
    └───────────────────────────────┘                             └───────────────────────────────┘
```

### Detailed Phase Breakdown

#### Phase 0: Foundations, Governance & Planning Gate (COMPLETED)
* Deliverables:
  * Complete PRD with BDD acceptance criteria (`docs/prd/PRD-LegalConnect-Operating-System.md`).
  * Indian LegalTech Competitive Analysis (`docs/market/competitive-analysis.md`).
  * System Architecture & Topology (`docs/architecture/product-architecture.md`).
  * CaseGraph Ontological Design (`docs/architecture/casegraph-design.md`).
  * Case Solver & AI Guardrails Specification (`docs/architecture/case-solver-and-ai-guardrails.md`).
  * Authoritative Sources & Regulatory Readiness Architecture (`docs/legal/authoritative-sources-and-regulations.md`).
  * Security Model & DPDP Act Readiness (`docs/security/security-model-and-dpdp-readiness.md`).
  * UX Architecture & Multi-Viewport Specifications (`docs/ui/ux-architecture.md`).
  * Frozen Contracts: `contracts/schema.sql`, `contracts/api.yaml`, `contracts/types.ts`.

#### Phase 1: Core Intake, Matter Hub & Multilingual Engine
* **Assigned Agents:** Product, Frontend, Backend, Database.
* **Scope:**
  * Execute PostgreSQL migrations from `contracts/schema.sql`.
  * Implement Multilingual NLP Intake Service (Kannada, Hindi, English).
  * Build Standalone DPDP Consent Collector and cryptographic storage.
  * Build Client Intake Wizard and Matter Hub Timeline UI.

#### Phase 2: Persistent CaseGraph Engine & Evidence Vault
* **Assigned Agents:** Architect, Database, Backend, Frontend.
* **Scope:**
  * Implement CaseGraph topological storage and recursive CTE graph query engine.
  * Implement streaming SHA-256 cryptographic digest engine on document upload.
  * Implement automated PDF generation for **BSA 2023 Section 63 Schedule Part A & Part B Certificates**.
  * Build interactive CaseGraph UI Explorer and Document Vault interface.

#### Phase 3: Evidence-Grounded Case Solver Reasoning Pipeline
* **Assigned Agents:** AI/ML, Backend, QA.
* **Scope:**
  * Ingest and index India Code central statutes and colonial-to-2024 concordance table.
  * Implement statutory ingredient decomposition for high-frequency claims (NI Act 138, Wages, Tenancy, Consumer).
  * Build Limitation Act calculator with countdown tracking.
  * Implement Zero-Hallucination Citation Verification Filter against e-SCR database.
  * Build Case Brief Dossier interface with UPL disclaimers.

#### Phase 4: BCI Rule 36 Advocate SaaS, Payments & eCourts Sync
* **Assigned Agents:** Frontend, Backend, DevOps.
* **Scope:**
  * Build BCI Rule 36-compliant Advocate Directory (purely factual, zero star ratings, zero sponsored ranks).
  * Build Advocate Chamber SaaS Docket and calendar view.
  * Integrate UPI platform technology fee payment flow (₹99+ GST) with complete fee segregation.
  * Build eCourts 16-character CNR tracker worker.

#### Phase 5: Production Hardening, Quality Gate BV & Deployment
* **Assigned Agents:** QA, Security, DevOps, UI/UX.
* **Scope:**
  * Full real-browser verification (Gate BV) across Desktop (1280x800), Tablet (768x1024), and Mobile (375x667).
  * 0 uncaught console errors verification.
  * DPDP 2023 compliance audit (Data Principal rights portal, consent revocation, data erasure).
  * Secret scanning, SAST, and container deployment scripts.

---

## 2. Worktree Isolation Strategy

Per CalmStacks core operating principles, feature development will never occur directly on `main`. Each autonomous agent operates in an isolated Git worktree:

| Agent Role | Isolated Worktree Directory | Git Feature Branch | Allowed Scope |
| :--- | :--- | :--- | :--- |
| **Frontend Agent** | `.worktrees/legalconnect-frontend/` | `feature/legalconnect-frontend` | `frontend/`, `web/`, `apps/web/` |
| **Backend Agent** | `.worktrees/legalconnect-backend/` | `feature/legalconnect-backend` | `backend/`, `server/`, `services/` |
| **AI/ML Agent** | `.worktrees/legalconnect-aiml/` | `feature/legalconnect-aiml` | `ai/`, `ml/`, `evals/` |
| **Database Agent** | (Direct branch in root) | `feature/legalconnect-database` | `database/`, `contracts/schema.sql` |
| **DevOps Agent** | (Direct branch in root) | `feature/legalconnect-devops` | `deploy/`, `Dockerfile`, `docker-compose.yml` |

---

## 3. Formal Multi-Agent Quality Gates

Every stage of development must pass a rigorous, non-bypassable quality gate before proceeding to subsequent stages:

```
[PLANNING GATE]
  ├── Gate G-1: Requirements & PRD Approval (PASSED)
  └── Gate G-2: System Architecture & Frozen Contracts (PASSED)
         │
         ▼
[IMPLEMENTATION GATE]
  ├── Gate G-3: Security, Privacy & Regulatory Audit (BCI Rule 36 & DPDP Act 2023)
  ├── Gate G-4: Automated Unit, Integration & Contract Testing
  └── Gate BV: Real-Browser Verification (Chrome, Multi-Viewport, Zero Console Errors)
         │
         ▼
[RELEASE GATE]
  └── Gate G-6: Production Deployment & Model-Failure Resilience
```

### Detailed Gate Verification Criteria

#### Gate G-1: Requirements & PRD Approval
* **Verifier:** Product Agent & Lead Orchestrator.
* **Checklist:**
  * [x] Clear problem definition grounded in Indian legal reality.
  * [x] Detailed user personas (Litigant, Advocate, SME).
  * [x] BDD acceptance criteria (Given/When/Then) for every user story.
  * [x] Explicit in-scope and out-of-scope boundaries.
  * [x] Zero fabricated metrics.

#### Gate G-2: Architecture & Frozen Contracts
* **Verifier:** Architect Agent & Database Agent.
* **Checklist:**
  * [x] System topology and component boundaries documented.
  * [x] Relational PostgreSQL DDL contract created (`contracts/schema.sql`).
  * [x] OpenAPI 3.1 specification validated (`contracts/api.yaml`).
  * [x] Shared TypeScript interfaces generated (`contracts/types.ts`).
  * [x] Contract verification script (`Test-Contracts.ps1`) passes.

#### Gate G-3: Security, Regulatory & DPDP Audit
* **Verifier:** Security Agent.
* **Checklist:**
  * [ ] 100% BCI Rule 36 compliance: Factual advocate profiles only, zero star ratings, zero lead selling.
  * [ ] Platform fee segregation: ₹99+ software tech fee completely separate from advocate fees.
  * [ ] DPDP Act 2023 readiness: Standalone multilingual consent notice, immutable consent logging, Data Principal rights portal.
  * [ ] BSA 2023 Section 63 compliance: SHA-256 cryptographic digest on upload, dual-signatory Schedule Part A/B certificate generator.
  * [ ] Static application security testing (SAST) zero high/critical vulnerabilities.

#### Gate G-4: Automated Testing Suite
* **Verifier:** QA Agent.
* **Checklist:**
  * [ ] Unit test code coverage $\ge 85\%$ on business logic and Case Solver rules.
  * [ ] API contract testing matching OpenAPI schema.
  * [ ] Cryptographic hash integrity tests (verifying SHA-256 tamper detection).
  * [ ] Limitation Act calculation unit tests covering core civil and criminal statutes.

#### Gate BV: Real-Browser Verification (Mandatory Quality Gate)
* **Verifier:** QA Agent & Frontend Agent (via `skills/browser-verification`).
* **Checklist:**
  * [ ] Application launched on local test server (HTTP 200 readiness).
  * [ ] Real Google Chrome browser automation executed across full end-to-end user journeys.
  * [ ] **Zero-Console-Error Policy:** 0 uncaught runtime exceptions (`TypeError`, `ReferenceError`), 0 unhandled promise rejections, 0 broken asset 404s.
  * [ ] **Multi-Viewport Layout Verification:**
    * Desktop ($1280 \times 800$): No horizontal scrollbar (`scrollWidth <= innerWidth`).
    * Tablet ($768 \times 1024$): No horizontal scrollbar.
    * Mobile ($375 \times 667$): No horizontal scrollbar; touch controls accessible.
  * [ ] Visual evidence screenshots captured and saved to `docs/reports/browser/evidence/`.
  * [ ] Machine-readable report generated at `docs/reports/browser/browser-verification-report.json`.

#### Gate G-6: Production Deployment & Model Recovery
* **Verifier:** DevOps Agent & Lead Orchestrator.
* **Checklist:**
  * [ ] Docker container build succeeds with zero CVEs in base images.
  * [ ] Automated model-failure recovery policies validated (`Test-ModelRecovery.ps1` & `Test-ModelRecoverySimulation.ps1`).
  * [ ] Health check endpoint (`/health`) returns HTTP 200.
