# CalmStacks Agent Factory: Real-Browser Verification Architecture & Quality Gate

## Executive Summary
This document specifies the **Mandatory Real-Browser Verification Architecture** for the CalmStacks Agent Factory.

In CalmStacks, code compilation, linting passes, and headless unit tests (e.g. Jest with jsdom) are necessary but **insufficient** for user-facing applications. Real layout rendering, viewport constraints, browser event loops, hydration timings, CSS styling cascades, and client-side JavaScript execution can only be reliably validated inside a **real web browser**.

Every UI application developed within the factory must pass **Quality Gate BV (Browser Verification Gate)** before any merge into the integration or `main` branches is permitted.

---

## 1. Architectural Placement & The Quality Gate Hierarchy

The Browser Verification Gate (**Gate BV** / **Gate 3B**) sits directly at the culmination of client-side implementation and QA verification:

```mermaid
flowchart TD
    subgraph Stage3 ["Stage 3: Implementation in Worktrees"]
        FE["Frontend Agent\n(.worktrees/<feat>-frontend)"]
        BE["Backend Agent\n(.worktrees/<feat>-backend)"]
    end

    subgraph Gate1 ["Gate 1: Self-Audit"]
        FE --> FECheck["Typecheck, Linter & Unit Tests"]
        BE --> BECheck["Typecheck, Linter & Unit Tests"]
    end

    subgraph Stage4 ["Stage 4: Integration Verification"]
        FECheck --> IntBranch["Integration Branch (feature/<feat>)"]
        BECheck --> IntBranch
        
        IntBranch --> Gate3A["Gate 3A: Contract & API Verification"]
        IntBranch --> GateBV["Gate BV: Real-Browser Verification Gate\n(Antigravity Browser Subagent / Chrome)"]
        IntBranch --> Gate3C["Gate 3C: Security & SAST Audit"]
    end

    GateBV --> Check{"Gate BV Passed?\n- All flows pass\n- 0 console errors\n- Screenshots saved"}
    Check -- Yes --> Gate4["Gate 4: Anti-Fabrication & Evidence Audit"]
    Check -- No (<= 3 retries) --> RouteDefect["Auto-route failure logs & screenshots\nto .worktrees/<feat>-frontend/"]
    RouteDefect --> FE
    Check -- No (> 3 retries) --> GateG5["Escalate to Gate G-5 (Exhausted Fix Loop)"]

    Gate4 --> Stage5["Stage 5: DevOps & Merge to main"]
```

### The Factory Quality Gate Matrix

| Quality Gate | Phase | Verification Scope | Responsible Agent / Tool | Mandatory for UI? |
| :--- | :---: | :--- | :--- | :---: |
| **Gate 1: Self-Audit** | Stage 3 | Local unit tests, type checks, linting inside worktree | Frontend / Backend / AIML | Yes |
| **Gate 2: Contract Conformance** | Stage 1 & 3 | Strict conformance to `contracts/api.yaml`, SQL schema | Architect / Backend / QA | Yes |
| **Gate 3A: Integration & Contract Tests** | Stage 4 | Live endpoint validation and cross-service tests | QA Agent | Yes |
| **Gate BV: Browser Verification** | Stage 4 | **Real Chrome browser journey, responsive, 0 console errors, screenshots** | **Browser Subagent / QA** | **MANDATORY** |
| **Gate 3C: Security Review** | Stage 4 | SAST, secret scanning, dependency CVE audit | Security Agent | Yes |
| **Gate 4: Anti-Fabrication Check** | Stage 5 | Verification that all logs, tests, and screenshots exist on disk | Lead Orchestrator | Yes |
| **Gate 5: Merge to Main** | Stage 5 | Master build validation and worktree teardown | Lead Orchestrator | Yes |

---

## 2. Antigravity Browser Subagent & Chrome Automation

The CalmStacks Agent Factory leverages the **Antigravity Browser Subagent** operating against a real Google Chrome instance to execute browser verification:

1. **Deterministic Session Management**:
   - The subagent opens a clean browser session against the target local server (`http://localhost:<port>`).
   - Browser cookies, local storage, and caches are clean for every test suite run to prevent state leakage.
2. **Asynchronous Polling & Readiness**:
   - The subagent waits for the application development server to return HTTP 200 before launching browser interactions.
   - Waits for DOM hydration and network idle to ensure realistic user journey timing.
3. **Interactive Control**:
   - Dispatches native mouse clicks, keyboard input, select changes, and navigation events.
   - Verifies visual component visibility and DOM text assertions.

---

## 3. The Four Core Verification Pillars

```
+-----------------------------------------------------------------------------------+
|                        4 Pillars of Browser Verification                          |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|  1. End-to-End User Journeys          2. Zero-Console-Error Policy                |
|     - PRD acceptance criteria            - Exactly 0 uncaught exceptions          |
|     - Positive & negative states         - 0 unhandled promise rejections         |
|     - Interactive state transitions      - 0 broken asset 404s                    |
|                                                                                   |
|  3. Multi-Viewport Responsive Matrix  4. Visual Evidence Standards                |
|     - Desktop: 1280 x 800                - Real PNG screenshots saved to disk     |
|     - Tablet:  768 x 1024                - Saved to docs/reports/browser/evidence/|
|     - Mobile:  375 x 667                 - Standardized report JSON & Markdown    |
+-----------------------------------------------------------------------------------+
```

### Pillar 1: End-to-End User Journeys
The browser session must execute the primary user workflows specified in the Product Agent's PRD:
- Page load and core element rendering.
- Interactive component updates (filtering, sorting, toggling modals, expanding menus).
- Form inputs, validation errors, and submission success states.
- Client-side routing transitions.

### Pillar 2: Zero-Console-Error Policy
A web application is considered defective if it emits uncaught runtime exceptions during ordinary usage:
- **Tolerance**: EXACTLY `0` uncaught JavaScript errors.
- **Monitored Streams**: `console.error`, window `onerror`, `unhandledrejection` events.
- **Asset Integrity**: Zero 404 errors for CSS stylesheets, font files, images, or script chunks.
- Any uncaught console exception trips Gate BV and immediately triggers defect remediation.

### Pillar 3: Multi-Viewport Responsive Matrix
Every UI application must be validated against three canonical viewport sizes:
1. **Desktop (`1280 x 800`)**: Full layout desktop view. Verifies multi-column grids, desktop navigation bars, and modals.
2. **Tablet (`768 x 1024`)**: Medium screen portrait view. Verifies adaptive column wrapping and collapsible sidebars.
3. **Mobile (`375 x 667`)**: Standard mobile viewport. Verifies single-column layouts, mobile hamburger menus, touch target ergonomics, and **zero horizontal overflow** (`scrollWidth <= innerWidth`).

### Pillar 4: Visual Evidence Standards
Every browser verification run must save real visual proof to disk:
- **Location**: `docs/reports/browser/evidence/`
- **Format**: PNG images (`<feature>-<flow>-<step>-<viewport>.png`).
- **Failure Capture**: If a step or assertion fails, a screenshot must be saved as `failure-<flow>-<step>.png` along with DOM context.

---

## 4. Standardized Reporting Architecture

Every verification run produces a standardized machine-readable report:
- **File**: `docs/reports/browser/browser-verification-report.json`
- **Schema Template**: `docs/reports/browser/browser-verification-report.template.json`
- **Markdown Summary**: `docs/reports/browser/browser-verification-report.md` (or `BROWSER_VERIFICATION_TEMPLATE.md`)

### Mandatory JSON Schema Fields
- `task_id`: The identifier for the task or epic under verification.
- `app_name`: Generic application name.
- `target_url`: The verified URL (e.g. `http://localhost:3000`).
- `timestamp`: ISO 8601 execution timestamp.
- `status`: `"PASSED"` or `"FAILED"`.
- `summary`: Object containing `total_flows`, `passed_flows`, `failed_flows`, `total_screenshots`, `console_errors_count`.
- `tested_viewports`: Array of tested dimensions with status.
- `flows`: Detailed step-by-step log of executed user journeys.
- `console_log_summary`: Captured errors and warnings.
- `evidence_dir`: Relative path to screenshot storage (`docs/reports/browser/evidence/`).

---

## 5. Automated Defect Remediation & Model Recovery

### Automated Defect Routing
When Gate BV fails:
1. The Browser Subagent / QA Agent records:
   - Failing flow ID and step number.
   - Expected outcome vs. actual DOM state.
   - Console error log dump and stack trace.
   - Path to failure screenshot in `docs/reports/browser/evidence/`.
2. The Lead Orchestrator routes the defect package to the Frontend Agent's isolated worktree (`.worktrees/<feature>-frontend/`).
3. The Frontend Agent resolves the issue without touching other domains.
4. The QA Agent / Browser Subagent repeats the browser verification run.
5. Up to **3 automated attempts** are allowed before escalating to **Gate G-5**.

### Model Failure Recovery During Browser Verification
If the Browser Subagent invocation encounters transient model infrastructure failures (503 Service Unavailable, rate limits, transport drops):
1. The orchestrator retries up to 2 times on the primary model.
2. If unavailable, falls back to the secondary model (`pro`).
3. Preserves all verification targets, URL parameters, and evidence output directories.
4. Functional requirements and zero-console-error standards are **never altered or lowered**.

---

## 6. Anti-Fabrication Guarantees (Rule 10 & Definition of Done)

In accordance with `AGENTS.md` and the **No Fabricated Results** rule:
- Verification reports claiming `"PASSED"` without actual screenshot files physically present on disk are rejected by `Test-BrowserVerification.ps1`.
- Simulated environments (e.g. headless jsdom) do NOT satisfy Gate BV.
- Fabricated console logs or mock test runs constitute a critical factory violation.
