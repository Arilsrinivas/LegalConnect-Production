# Browser Verification Report: [Feature Name / Task ID]

## Executive Summary
- **Application**: [e.g., CalmStacks Web App]
- **Target URL**: [e.g., http://localhost:3000]
- **Browser Engine**: Chrome (Antigravity Browser Subagent)
- **Timestamp**: [ISO 8601 Timestamp]
- **Verification Status**: [PASSED | FAILED]
- **Quality Gate (Gate BV)**: [PASSED | BLOCKED]

---

## 1. Metric Summary

| Metric | Result | Target / Threshold | Status |
| :--- | :---: | :---: | :---: |
| **Total User Flows Tested** | [N] | >= 1 | [OK / FAIL] |
| **Passed User Flows** | [N] | 100% | [OK / FAIL] |
| **Failed User Flows** | [0] | 0 | [OK / FAIL] |
| **Uncaught Console Errors** | [0] | **0 (Zero Tolerance)** | [OK / FAIL] |
| **Console Warnings** | [N] | Informational | [INFO] |
| **Visual Evidence Captured** | [N screenshots] | >= 1 per flow/viewport | [OK / FAIL] |
| **Tested Breakpoints** | Desktop, Tablet, Mobile | All 3 Required | [OK / FAIL] |

---

## 2. Tested Viewports & Breakpoints

| Viewport Name | Dimensions | Responsive Layout Check | Overflow Check | Visual Artifact |
| :--- | :---: | :---: | :---: | :--- |
| **Desktop** | 1280 x 800 | Normal multi-column layout | No horizontal scroll | `docs/reports/browser/evidence/...-desktop.png` |
| **Tablet** | 768 x 1024 | Adaptive layout, folded sidebars | No horizontal scroll | `docs/reports/browser/evidence/...-tablet.png` |
| **Mobile** | 375 x 667 | Single column, mobile navigation | No horizontal scroll | `docs/reports/browser/evidence/...-mobile.png` |

---

## 3. User Flow Verification Details

### Flow 1: [User Journey Name]
- **Status**: [PASSED | FAILED]
- **Objective**: [Brief description of what this flow verifies]

| Step # | Action | Target / Selector | Expected Outcome | Actual Result | Status | Screenshot Link |
| :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| 1 | Navigate | `/` | Page loads, DOM ready | Page rendered in [X]ms | PASSED | [View Screenshot](evidence/flow1-step1.png) |
| 2 | Click | `[data-testid='btn-action']` | State updates | Modal displayed | PASSED | [View Screenshot](evidence/flow1-step2.png) |
| 3 | Input | `input[name='search']` | Filtered list updates | List updated dynamically | PASSED | [View Screenshot](evidence/flow1-step3.png) |

---

## 4. Console Log & Runtime Error Inspection

```
[CONSOLE LOG DUMP]
Timestamp            Level    Source    Message
--------------------------------------------------------------------------------
2026-10-04 12:00:01  INFO     App       Application initialized
2026-10-04 12:00:02  INFO     Router    Route transition: / -> /dashboard
--------------------------------------------------------------------------------
Total Uncaught Errors: 0
Total Unhandled Promise Rejections: 0
```

> [!IMPORTANT]
> **Zero Console Error Mandate**: If any uncaught JavaScript error, React/Vue error boundary trip, or 4xx/5xx network failure appears in the browser console, the Browser Verification Quality Gate is immediately FAILED.

---

## 5. Visual Evidence Artifacts

The following visual artifacts have been captured and saved to disk:
1. `docs/reports/browser/evidence/flow001-step01-desktop.png` - Initial page render at 1280x800
2. `docs/reports/browser/evidence/flow001-step02-desktop.png` - Post-interaction view
3. `docs/reports/browser/evidence/flow001-step03-mobile.png` - Mobile viewport layout at 375x667

---

## 6. Defect Remediation & Downstream Actions
- **Defects Detected**: [None / List of issues]
- **Responsible Agent**: [Frontend Agent / N/A]
- **Sign-off**: QA Agent / Browser Subagent verified.
