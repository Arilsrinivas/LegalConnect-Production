# Agent Handoff Report: [Task ID / Epic Name]

## Metadata
- **Agent**: [e.g., Backend Agent]
- **Branch**: [e.g., feature/auth/backend]
- **Worktree**: [e.g., .worktrees/auth-backend]
- **Date/Timestamp**: [ISO 8601]
- **Status**: [READY_FOR_REVIEW | BLOCKED | IN_PROGRESS]

---

## 1. What Was Changed
- [Bullet points of architectural or logic modifications]

## 2. Files Changed
- **Created**:
  - `path/to/file1`
- **Modified**:
  - `path/to/file2`
- **Deleted**:
  - `None`

## 3. Contracts Consumed & Produced
- **Consumed**: `contracts/api.yaml#EndpointName`
- **Produced**: `None`

## 4. Verification & Testing Proof (Zero Fabrication Rule)
- **Type Checking**: [Command run and exit code / result]
- **Linting**: [Command run and exit code / result]
- **Tests Performed**: [Exact test command, e.g. `pytest tests/auth -v`]
- **Test Results**: [Total tests, passed, failed, duration]
- **Log Reference**: [Link to committed or generated log file]
- **Browser Verification Gate (Mandatory for UI Applications)**:
  - **Required**: [Yes | No]
  - **Verified via Chrome/Browser Subagent**: [Yes | N/A]
  - **Tested Viewports**: [Desktop 1280x800, Tablet 768x1024, Mobile 375x667]
  - **Console Errors Count**: [0 (Zero Tolerance)]
  - **Evidence Directory**: [`docs/reports/browser/evidence/`]
  - **Browser Report Path**: [`docs/reports/browser/browser-verification-report.json`]

## 5. Known Limitations & Technical Debt
- [Any edge cases, temporary mocks, or scale limitations]

## 6. Required Downstream Actions
- [What the next agent (QA, Frontend, DevOps) needs to do next]
