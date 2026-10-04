---
name: browser-verification
description: Performs real-browser verification of web user interfaces using the Antigravity Browser Subagent and Chrome. Verifies end-to-end user journeys, DOM elements, console error logs, responsive layouts, and captures visual evidence artifacts. Use during Stage 6 of feature delivery or QA quality gates.
---

# Browser Verification Skill

## Overview
This skill operationalizes **Mandatory Real-Browser Verification** (Quality Gate **Gate BV** / **Gate 3B**) for all user-facing web applications in the CalmStacks Agent Factory.

A feature is never considered complete simply because unit tests compile or pass in simulated environments (like jsdom). Real rendering engines uncover issues that mock DOM environments miss:
- CSS layout breakage, element clipping, and unwanted horizontal scroll.
- Browser-specific event handling and async timing bugs.
- Uncaught runtime JavaScript exceptions in browser contexts.
- Broken asset paths (404s) and failed API requests.
- Hydration mismatches in SSR/SSG frameworks.

Every user-facing UI application must execute real-browser verification against Chrome via the Antigravity Browser Subagent, capture visual screenshot evidence in `docs/reports/browser/evidence/`, verify zero console errors, and generate a standardized verification report.

---

## Operating Protocol: The 7-Step Verification Cycle

```mermaid
flowchart TD
    Start["1. App Server Startup & Readiness Check"] --> Nav["2. Launch Chrome & Navigate Target URL"]
    Nav --> View["3. Multi-Viewport & Responsive Audit"]
    View --> Flow["4. Execute User Journeys & Interactions"]
    Flow --> Console["5. Inspect Console Logs (Zero-Error Gate)"]
    Console --> Evidence["6. Capture Screenshots in docs/reports/browser/evidence/"]
    Evidence --> Report["7. Generate browser-verification-report.json"]
    
    Report --> Check{"Defects / Errors Detected?"}
    Check -- Yes --> Defect["Route Failure Details to Frontend Worktree"]
    Defect --> Fix["Frontend Agent Fixes Code & Retests"]
    Fix --> Start
    Check -- No --> SignOff["Gate BV Passed - Sign Off for DevOps / Merge"]
```

---

### Step 1: Application Server Startup & Health Readiness
1. **Launch Dev/Test Server**: Start the local application server in the background (e.g., `npm run dev`, `vite`, `next dev`, or `docker compose up web`).
2. **Poll Readiness**: Wait for an HTTP 200 response on the target port before invoking the browser:
   ```powershell
   # Example PowerShell readiness polling
   $ready = $false
   $attempts = 0
   while (-not $ready -and $attempts -lt 30) {
       try {
           $res = Invoke-WebRequest -Uri "http://localhost:3000" -UseBasicParsing -TimeoutSec 2
           if ($res.StatusCode -eq 200) { $ready = $true }
       } catch {
           Start-Sleep -Seconds 1
           $attempts++
       }
   }
   ```
3. Never launch the browser against an unverified or failing server port.

---

### Step 2: Launch Chrome & Navigate to Target URL
1. Utilize the **Antigravity Browser Subagent** or local Chrome instance.
2. Direct the browser to the application base route or specific feature URL.
3. Wait for network idle and complete DOM hydration before executing assertions.

---

### Step 3: Multi-Viewport & Responsive Audit
Verify application layout across three mandatory viewport dimensions:
1. **Desktop (1280 x 800)**:
   - Verify primary multi-column layouts, header navigation, modals, and tables.
   - Assert zero horizontal page scroll (`document.documentElement.scrollWidth <= window.innerWidth`).
2. **Tablet (768 x 1024)**:
   - Verify adaptive layout, collapsible sidebars, and medium-screen breakpoints.
   - Confirm touch targets are reasonably spaced.
3. **Mobile (375 x 667)**:
   - Verify single-column layouts, hamburger or mobile navigation menus, and readable typography without horizontal overflow.

Capture a screenshot for each required viewport dimension.

---

### Step 4: Execute User Journeys & Interactions
Execute real user workflows specified in the Product Agent's PRD acceptance criteria:
1. **DOM Navigation & Element Selection**: Click navigation links, buttons, tabs, and pagination controls.
2. **Form Interaction**: Fill text inputs, dropdowns, checkboxes, and radio buttons with representative valid and invalid test data.
3. **Dynamic State Updates**: Assert that client-side state updates correctly without full page reload unless expected.
4. **Interactive States**: Verify loading spinners, disabled button states during submission, success banners, and error feedback elements.

---

### Step 5: Active Console Log & Network Audit (Zero Error Mandate)
Every browser run must actively monitor and inspect the browser console log stream:
1. **Strict Zero-Error Policy**:
   - Total uncaught errors allowed: **0**.
   - Total unhandled promise rejections allowed: **0**.
   - Any runtime exception (`TypeError`, `ReferenceError`, `Uncaught Invariant Violation`, etc.) causes an **immediate quality gate failure**.
2. **Network Request Auditing**:
   - Check for unexpected HTTP 4xx or 5xx responses on internal API calls.
   - Check for broken static assets (404 on CSS, images, icons, or JavaScript bundles).
3. Record all console messages in the verification report.

---

### Step 6: Visual Evidence Capture
Save real visual evidence artifacts to disk:
1. **Directory**: `docs/reports/browser/evidence/`
2. **Naming Convention**: `<feature>-<flow_id>-<step_number>-<viewport>.png`
   - Example: `auth-flow001-step01-desktop.png`
   - Example: `checkout-flow002-step03-mobile.png`
3. **Failure Capture**: If a step fails, immediately capture a failure screenshot:
   - Example: `failure-flow001-step02.png`

---

### Step 7: Standardized Report Generation
1. Write the machine-readable JSON report to:
   `docs/reports/browser/browser-verification-report.json`
   (conforming to `docs/reports/browser/browser-verification-report.template.json`).
2. Write or update the Markdown summary report:
   `docs/reports/browser/browser-verification-report.md`.
3. If all flows pass with 0 console errors, mark the report status as `PASSED`. Otherwise mark as `FAILED`.

---

## Defect Remediation & Retry Protocol
When browser verification fails:
1. **Defect Capture**:
   - Capture failure screenshot, failing DOM selector, expected vs. actual behavior, and full console error stack trace.
2. **Targeted Routing to Worktree**:
   - Route the defect package back to the Frontend Agent operating in `.worktrees/<feature>-frontend/`.
   - Never attempt to patch production files directly on `main` or skip failing browser checks.
3. **Worker Repair**:
   - The Frontend Agent investigates the root cause, applies the fix, and runs local unit/type checks.
4. **Re-Verification**:
   - The QA Agent / Browser Subagent repeats the browser verification suite.
5. **Bounded Loop**:
   - Up to 3 automated remediation cycles are permitted.
   - If defects persist beyond 3 attempts, escalate to **Gate G-5 (Exhausted Fix Loop)**.

---

## Anti-Fabrication Guarantees (Rule 10 & Core Principle)
- Agents must **never** claim browser verification occurred without launching a real browser session.
- Screenshot files referenced in reports must physically exist in `docs/reports/browser/evidence/` with non-zero file sizes.
- Simulated DOM environments (jsdom/happy-dom) do NOT count as browser verification.
- All timestamps, URLs, and console log streams must reflect actual execution.
