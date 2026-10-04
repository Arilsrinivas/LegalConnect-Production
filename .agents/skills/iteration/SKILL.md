---
name: iteration
description: Orchestrates the complete end-to-end software development lifecycle loop from requirements through research, planning, implementation, automated testing, browser verification, security review, bug-fixing, re-testing, code review, and final commit. Enforces iterative remediation when failures occur. Use to guide full feature delivery cycles.
---

# Iteration Skill

## Overview
This skill operationalizes the core CalmStacks engineering cycle:
```
REQUIREMENT -> RESEARCH -> PLAN -> IMPLEMENT -> TEST -> BROWSER VERIFY -> SECURITY REVIEW -> FIX -> RE-TEST -> REVIEW -> COMMIT
```
No feature is considered complete merely because it compiles or runs without immediate errors. Any verified failure must be remediated and the affected verification gates repeated.

---

## The 11-Stage Iteration Lifecycle

```mermaid
flowchart TD
    Req["1. REQUIREMENT"] --> Res["2. RESEARCH"]
    Res --> Plan["3. PLAN"]
    Plan --> Imp["4. IMPLEMENT (Worktree)"]
    Imp --> Test["5. TEST"]
    Test --> BVer["6. BROWSER VERIFY"]
    BVer --> Sec["7. SECURITY REVIEW"]
    
    Sec --> Gate{"Defects Found?"}
    Gate -- Yes --> Fix["8. FIX (Worktree)"]
    Fix --> ReTest["9. RE-TEST"]
    ReTest --> Gate
    
    Gate -- No --> Rev["10. REVIEW (DoD)"]
    Rev --> Com["11. COMMIT & MERGE"]
```

---

## Stage-by-Stage Operational Directives

### 1. REQUIREMENT
- Understand user intent, acceptance criteria, and edge cases.
- Product Agent produces `docs/prd/<feature>.prd.md`.

### 2. RESEARCH
- Explore existing codebase, architectures, and dependencies.
- Inspect contracts in `contracts/`.

### 3. PLAN
- Author technical plan or ADR.
- Establish contracts (OpenAPI, SQL schemas, shared types) and freeze them.

### 4. IMPLEMENT
- Provision isolated Git worktree: `.\scripts\worktree\New-Worktree.ps1`.
- Worker agents write minimal, focused, strongly-typed code.

### 5. TEST
- Execute automated unit and integration tests.
- Record real command outputs and test logs. Zero fabricated passes.

### 6. BROWSER VERIFY (Mandatory Quality Gate: Gate BV)
- **Mandatory Quality Gate for UI**: For every user-facing feature, real-browser verification using Chrome and the Antigravity Browser Subagent (`skills/browser-verification`) is non-negotiable.
- **Protocol**:
  1. Start application server and poll readiness (HTTP 200).
  2. Launch Google Chrome via Antigravity Browser Subagent.
  3. Execute full end-to-end user workflows matching PRD acceptance criteria.
  4. Inspect console logs: enforce **0 uncaught runtime exceptions**, 0 unhandled promise rejections, and 0 broken asset 404s.
  5. Validate responsive layouts across Desktop (1280x800), Tablet (768x1024), and Mobile (375x667) viewports, ensuring zero horizontal scrollbars.
  6. Capture timestamped visual evidence screenshots in `docs/reports/browser/evidence/`.
  7. Generate machine-readable `docs/reports/browser/browser-verification-report.json`.

### 7. SECURITY REVIEW
- Execute SAST, secret scanning, dependency audit, and authorization checks.
- Document any security findings in `docs/reports/security/`.

### 8. FIX (Remediation & Recovery)
- **Stage 8A: Code Defect Remediation**: When any test, browser flow, or security audit fails:
  - Isolate the root cause using stack traces, failing browser selectors, and failure screenshots (`docs/reports/browser/evidence/failure-*.png`).
  - Route the defect payload back to the responsible worker agent's worktree (`.worktrees/<feature>-frontend/` for UI defects).
  - Implement a targeted fix in the worker agent's worktree.
  - Do NOT disable or bypass failing tests or ignore console errors.
- **Stage 8B: Model Failure Recovery Loop**: When subagent invocation fails due to transient infrastructure errors (HTTP 503, model capacity exhaustion, transport disconnections):
  - Do NOT alter task requirements, prompt instructions, or worktree scope.
  - Execute bounded retries (up to `max_model_retries` = 2) on the primary model.
  - Automatically fall back to the secondary model (e.g. `pro`) if the primary model remains unavailable.
  - Preserve worktree, branch, files, and existing handoff context (`docs/architecture/model-recovery.md`).
  - Escalate to Gate G-6 only if all retry and fallback model options are exhausted.

### 9. RE-TEST (Mandatory Re-Verification)
- Re-run all failed tests and affected regression suites.
- Loop back through Stages 5, 6, and 7 until all verification checks pass cleanly.

### 10. REVIEW (DoD Clearance)
- Lead Orchestrator evaluates the handoff against the Definition of Done.
- Verify adherence to `AGENTS.md` and the No Fabricated Results rule.
- For UI applications, verify that Gate BV passed, visual screenshots exist on disk, console error count is 0, and `Test-BrowserVerification.ps1` passes cleanly.

### 11. COMMIT & INTEGRATION
- Commit clean, focused diffs with conventional commit messages.
- Tear down temporary worktrees via `.\scripts\worktree\Remove-Worktree.ps1`.
- Fast-forward or merge into integration/main branch.

