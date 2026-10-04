# LegalConnect: The India-First Legal Operating System

Built with the **CalmStacks Agent Factory** multi-agent orchestration architecture.

## Overview

**LegalConnect** is an India-first legal operating system that transforms legal disputes from an opaque coordination problem into a structured, evidence-grounded workflow. Grounded directly in the **LegalConnect Investor Pitch Deck**, the platform combines:
- **Multilingual Plain-Language AI Intake** (Kannada, Hindi, English).
- **Fact-Based, BCI Rule 36-Compliant Advocate Matching** (zero star ratings, zero lead selling, pure practice SaaS).
- **Persistent CaseGraph Engine** (directed property knowledge graph tracking parties, claims, facts, statutes, deadlines, and court events).
- **Evidence-Grounded Case Solver** (statutory ingredient decomposition, Limitation Act computation, and zero-hallucination citation checks against India Code and e-SCR).
- **BSA 2023 Section 63 Evidence Vault** (cryptographic SHA-256 digests and automated court-ready electronic evidence certificates).
- **In-Flow Execution** (transparent ₹99+ platform tech fee via UPI, segregated from advocate legal fees).

---

## Phase 0 Planning & Architecture Deliverables

| Specification Area | Documentation Path | Key Standard / Regulation |
| :--- | :--- | :--- |
| **Product Requirements Document (PRD)** | [`docs/prd/PRD-LegalConnect-Operating-System.md`](file:///F:/CalmStacks-Projects/LegalConnect-Production/docs/prd/PRD-LegalConnect-Operating-System.md) | BDD Gherkin Criteria, Personas, 6 Epics |
| **Competitor Analysis** | [`docs/market/competitive-analysis.md`](file:///F:/CalmStacks-Projects/LegalConnect-Production/docs/market/competitive-analysis.md) | LawRato, LegalKart, MyAdvo, Rest The Case, Vakilsearch |
| **Authoritative Sources & Regulations** | [`docs/legal/authoritative-sources-and-regulations.md`](file:///F:/CalmStacks-Projects/LegalConnect-Production/docs/legal/authoritative-sources-and-regulations.md) | India Code, e-SCR, eCourts CNR, BCI Rule 36, Madras HC 2024 |
| **Product Architecture** | [`docs/architecture/product-architecture.md`](file:///F:/CalmStacks-Projects/LegalConnect-Production/docs/architecture/product-architecture.md) | Modular Service Topology, Data Flows |
| **CaseGraph Design** | [`docs/architecture/casegraph-design.md`](file:///F:/CalmStacks-Projects/LegalConnect-Production/docs/architecture/casegraph-design.md) | 12 Node Types, 16 Edge Types, State Machine, CTE Queries |
| **Case Solver & AI Guardrails** | [`docs/architecture/case-solver-and-ai-guardrails.md`](file:///F:/CalmStacks-Projects/LegalConnect-Production/docs/architecture/case-solver-and-ai-guardrails.md) | 6-Stage Reasoning, Zero-Hallucination Policy, UPL Defense |
| **Authoritative Ingestion Pipeline** | [`docs/architecture/authoritative-source-architecture.md`](file:///F:/CalmStacks-Projects/LegalConnect-Production/docs/architecture/authoritative-source-architecture.md) | BNS/BNSS/BSA 2024 Concordance, e-SCR Ingestion |
| **Security & DPDP Readiness** | [`docs/security/security-model-and-dpdp-readiness.md`](file:///F:/CalmStacks-Projects/LegalConnect-Production/docs/security/security-model-and-dpdp-readiness.md) | DPDP Act 2023, BSA 2023 Sec 63, STRIDE, Zero-Trust |
| **UX Architecture & Design System** | [`docs/ui/ux-architecture.md`](file:///F:/CalmStacks-Projects/LegalConnect-Production/docs/ui/ux-architecture.md) | Tokens, 7 Core Screen Specs, Gate BV Multi-Viewport |
| **Implementation Plan & Quality Gates** | [`docs/planning/implementation-plan-and-quality-gates.md`](file:///F:/CalmStacks-Projects/LegalConnect-Production/docs/planning/implementation-plan-and-quality-gates.md) | Phases 0-5, Worktree Strategy, Gates G-1 to G-6 & BV |
| **Database Schema Contract** | [`contracts/schema.sql`](file:///F:/CalmStacks-Projects/LegalConnect-Production/contracts/schema.sql) | PostgreSQL 16 DDL (19 Tables, 9 Enums, Indexes) |
| **OpenAPI 3.1 Contract** | [`contracts/api.yaml`](file:///F:/CalmStacks-Projects/LegalConnect-Production/contracts/api.yaml) | Full REST Endpoints Specification |
| **TypeScript Types Contract** | [`contracts/types.ts`](file:///F:/CalmStacks-Projects/LegalConnect-Production/contracts/types.ts) | Universal Type System |
| **Planning Gate Handoff** | [`docs/handoffs/legalconnect-planning-gate-handoff.md`](file:///F:/CalmStacks-Projects/LegalConnect-Production/docs/handoffs/legalconnect-planning-gate-handoff.md) | Formal Handoff Report & Manifest |

---


## Workspace Structure

```
.
├── .agents/
│   ├── agents/          # Specialist subagent definitions (product, architect, frontend, backend, etc.)
│   ├── skills/          # Autonomous workflow skills (project-planning, implementation, iteration, code-review, browser-verification)
│   ├── specs/           # Subagent specification files for testing & validation
│   └── registry.json    # Agent registry mapping specialist subagents and model-recovery policies
├── contracts/
│   ├── README.md        # Guidelines for API, database, and type contract governance
│   └── templates/       # Standard templates for OpenAPI, SQL schema, and TypeScript types
├── docs/
│   ├── adr/             # Architecture Decision Records (ADRs)
│   ├── architecture/    # Generic orchestration, model recovery, and multi-agent topology documentation
│   ├── handoffs/        # Handoff templates for inter-agent context transfer
│   └── reports/         # Verification reports and visual screenshot evidence (docs/reports/browser/evidence/)
├── scripts/
│   ├── orchestration/   # Orchestration helpers (Resolve-ModelRecoveryAction.ps1)
│   ├── validation/      # Automated validation & simulation scripts
│   └── worktree/        # PowerShell scripts for isolated Git worktree management
├── AGENTS.md            # Multi-agent operating rules, code quality standards, and Definition of Done
└── README.md            # Project template overview
```

## Multi-Agent Infrastructure

The project template defines **10 specialist subagent roles**:

1. **Lead Orchestrator**: Overall project coordination, task decomposition, and delegation.
2. **Product Agent**: Requirements, user stories, BDD criteria, and product alignment.
3. **Architect Agent**: System architecture, component boundaries, and technology selection.
4. **UI/UX Agent**: Component design systems, user flows, and visual standards.
5. **Frontend Agent**: Client-side applications, UI components, and state management.
6. **Backend Agent**: Server APIs, domain logic, authentication, and integration.
7. **Database Agent**: Data models, migrations, query optimization, and schema integrity.
8. **AI/ML Agent**: AI service integration, prompt engineering, and model pipelines.
9. **QA Agent**: Testing strategy, automated unit/integration tests, and bug detection.
10. **Security Agent**: Security reviews, input validation, authentication auditing, and threat analysis.
11. **DevOps Agent**: CI/CD pipelines, containerization, and infrastructure configuration.

## Model Failure Recovery Policy

The template includes automatic fallback and recovery mechanisms for transient model infrastructure errors (503 Service Unavailable, 429 Rate Limits, capacity exhaustion):

- **Bounded Retries**: Up to 2 retries on the primary model (`inherit`).
- **Secondary Fallback**: Automatic failover to secondary model (`pro`).
- **Context Preservation**: Retains identical task prompt, worktree path, branch, and allowed file scope.
- **Escalation**: Gate G-6 escalation if both primary and secondary models are exhausted.

## Mandatory Real-Browser Verification Quality Gate (Gate BV)

For all user-facing web applications, the template enforces **Quality Gate BV** using Chrome and the Antigravity Browser Subagent (`skills/browser-verification`):

- **Zero Console Errors**: 0 uncaught runtime exceptions, 0 unhandled promise rejections, and 0 broken asset 404s.
- **Multi-Viewport Testing**: Validates layouts on Desktop (1280x800), Tablet (768x1024), and Mobile (375x667) without horizontal overflow.
- **Visual Evidence**: Saves timestamped screenshot evidence into `docs/reports/browser/evidence/`.
- **Machine-Readable Reports**: Generates standardized reports (`docs/reports/browser/browser-verification-report.json`).

## Standard Workflow

1. **Define Requirements**: Use the `Product Agent` to produce structured requirements and user stories.
2. **Establish Contracts**: Update templates in `contracts/` to lock down API specifications, database schemas, and shared types before coding.
3. **Isolated Worktree Execution**: Execute implementation tasks in isolated Git worktrees using `scripts/worktree/New-Worktree.ps1`.
4. **Iterative Verification & Review**: Pass implementation through automated testing, real-browser verification (`skills/browser-verification`), security checks, and code reviews (`.agents/skills/code-review`).
5. **Validation**: Run the automated test suite in `scripts/validation/` to ensure all agent specs, skills, contracts, handoffs, browser verification gates, and model-recovery policies remain compliant.

## Validation Suite

Validate project infrastructure using PowerShell scripts in `scripts/validation/`:

```powershell
# Validate agent definitions match specifications
powershell -ExecutionPolicy Bypass -File .\scripts\validation\Test-AgentSpecs.ps1

# Validate skills runbooks and format
powershell -ExecutionPolicy Bypass -File .\scripts\validation\Test-Skills.ps1

# Validate contract files and templates
powershell -ExecutionPolicy Bypass -File .\scripts\validation\Test-Contracts.ps1

# Validate handoff document formatting
powershell -ExecutionPolicy Bypass -File .\scripts\validation\Test-Handoff.ps1 -Path docs\handoffs\templates\handoff-template.json

# Validate browser verification infrastructure, skills, and report schemas
powershell -ExecutionPolicy Bypass -File .\scripts\validation\Test-BrowserVerification.ps1

# Validate model-failure recovery configuration
powershell -ExecutionPolicy Bypass -File .\scripts\validation\Test-ModelRecovery.ps1

# Run model-failure recovery runtime simulation
powershell -ExecutionPolicy Bypass -File .\scripts\validation\Test-ModelRecoverySimulation.ps1
```
