# CalmStacks Project Template

A reusable starting point for software projects developed with the **CalmStacks Agent Factory** multi-agent orchestration architecture.

## Overview

This repository provides a standardized multi-agent engineering workspace designed for autonomous and collaborative AI agent development. It includes structured agent roles, skills runbooks, contract templates, worktree management, validation suites, model-failure recovery mechanisms, and architectural guidelines.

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
