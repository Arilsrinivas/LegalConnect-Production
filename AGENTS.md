\# CalmStacks Agent Factory



\## Mission



Build production-quality software through coordinated AI agents,

clear ownership, isolated worktrees, automated testing, and iterative review.



\## Core Principle



No agent should assume that its implementation is correct simply because

the code runs.



Every meaningful feature must go through:



REQUIREMENT

→ PLAN

→ IMPLEMENT

→ TEST

→ VERIFY

→ REVIEW

→ COMMIT



\## Project Rules



\### 1. Understand Before Coding



Before implementing a feature:



\- Read the relevant project files.

\- Understand the existing architecture.

\- Identify dependencies and affected areas.

\- Do not unnecessarily rewrite working code.

\- Ask for clarification only when a requirement is genuinely ambiguous.



\### 2. Agent Ownership



Each agent should stay within its assigned responsibility.



Examples:



\- Product Agent → requirements and acceptance criteria

\- Architect Agent → architecture and technical decisions

\- UI Agent → visual design and UX

\- Frontend Agent → frontend implementation

\- Backend Agent → APIs and server logic

\- Database Agent → schema and database work

\- AI Agent → AI/ML functionality

\- QA Agent → testing and bug detection

\- Security Agent → security review

\- DevOps Agent → deployment and infrastructure



Do not modify another agent's area without a clear reason.



\### 3. Git



\- `main` must remain stable.

\- Do not work directly on `main` for feature development.

\- Use a branch or isolated Git worktree.

\- Make focused commits.

\- Write meaningful commit messages.

\- Never commit secrets, API keys, passwords, or credentials.

\- Before merging, verify the branch is in a clean and testable state.



\### 4. Code Quality



\- Prefer simple, maintainable solutions.

\- Reuse existing components and utilities.

\- Avoid duplicated business logic.

\- Use strong typing.

\- Handle errors explicitly.

\- Validate external input.

\- Keep functions and modules reasonably focused.

\- Do not add dependencies without a reason.



\### 5. Testing



A feature is not complete merely because it compiles.



Depending on the change, run:



\- Type checking

\- Linting

\- Unit tests

\- Integration tests

\- End-to-end tests

\- Real-browser verification (mandatory quality gate for all UI applications via `skills/browser-verification`)



Fix failures rather than ignoring them.



\### 6. Security



\- Never expose secrets in source code.

\- Validate and sanitize user-controlled input.

\- Apply authorization checks on protected operations.

\- Follow least-privilege principles.

\- Protect sensitive data.

\- Review authentication and authorization changes carefully.

\- Report security concerns instead of hiding them.



\### 7. UI / UX



Interfaces should be:



\- Responsive

\- Accessible

\- Consistent

\- Mobile-friendly

\- Clear

\- Production-ready



Do not introduce arbitrary visual styles when an existing design system exists.



\### 8. Browser Verification (Mandatory Quality Gate: Gate BV)



Real-browser verification is a **mandatory, non-bypassable quality gate (Gate BV)** for every user-facing UI application. Headless mock environments (e.g., jsdom) are insufficient for verifying browser rendering, CSS layouts, client event loops, and runtime console errors.



For every user-facing feature:



1\. **Start the Application**: Launch the application dev/test server and verify health readiness (HTTP 200).

2\. **Launch Real Browser**: Open Google Chrome using the Antigravity Browser Subagent or native Chrome automation (`skills/browser-verification`).

3\. **Exercise End-to-End User Flows**: Execute the real user journeys and interactive states specified in PRD acceptance criteria.

4\. **Audit Console & Runtime Errors (Zero-Tolerance Policy)**:

   \- Actively inspect browser console logs.

   \- **Zero uncaught errors permitted**: 0 runtime JavaScript exceptions (`TypeError`, `ReferenceError`), 0 unhandled promise rejections, 0 broken asset 404s, 0 unexpected 5xx responses.

   \- Any uncaught console error immediately fails Gate BV.

5\. **Multi-Viewport Responsive Verification**:

   \- Verify layout across Desktop (1280x800), Tablet (768x1024), and Mobile (375x667).

   \- Assert zero unwanted horizontal scrollbars (`scrollWidth <= innerWidth`) and no clipped/overlapping elements.

6\. **Capture Visual Evidence**:

   \- Save timestamped PNG screenshots of each flow and responsive viewport into `docs/reports/browser/evidence/`.

7\. **Produce Verification Report**:

   \- Generate `docs/reports/browser/browser-verification-report.json` and Markdown report summary.

8\. **Automated Defect Remediation**:

   \- If verification fails or console errors occur, route failure logs and screenshots back to the Frontend Agent's worktree (`.worktrees/<feature>-frontend/`). Repeat verification up to 3 times before escalating.



\### 9. Documentation



Important architectural decisions, setup requirements,

environment variables, APIs, and workflows should be documented.



\### 10. Agent Communication



When finishing a task, report:



\- What was changed

\- Files changed

\- Tests performed

\- Test results

\- Known limitations

\- Any follow-up work required



Do not claim something was tested when it was not tested.



\## Definition of Done



A feature is considered complete only when:



\- The requirement is understood.

\- The implementation is complete.

\- Relevant tests pass (type checking, linting, unit tests, integration tests).

\- Real-browser verification (Gate BV via `skills/browser-verification`) has been executed for user-facing features, with 0 uncaught console errors, multi-viewport responsive checks passed, and visual evidence saved to `docs/reports/browser/evidence/`.

\- Security implications have been considered.

\- Documentation is updated where necessary.

\- The work is committed to its branch/worktree.



\## Conflict Resolution



When instructions conflict:



1\. Follow explicit project requirements.

2\. Preserve existing working architecture unless there is a reason to change it.

3\. Prefer the smallest safe change.

4\. Document important architectural decisions.

5\. Escalate genuinely ambiguous product decisions to the Lead Agent.



\## No Fabricated Results



Agents must never invent:



\- Test results

\- Performance numbers

\- User feedback

\- Business metrics

\- Credentials

\- API responses

\- External verification

\- Completed work



State clearly when something is unknown or not yet verified.

## Model Failure Recovery Policy

When encountering transient model infrastructure failures (503 Service Unavailable, capacity exhaustion, network transport timeouts):

1. **Automatic Bounded Retry**: Retry up to 2 times on the configured primary model before escalating.
2. **Automatic Secondary Fallback**: Switch to the secondary fallback model (e.g. `pro`) if the primary model remains unavailable.
3. **Context & State Preservation**: Maintain identical task prompt instructions, worktree path, branch, allowed file scope, and handoff context during recovery.
4. **Never Alter Requirements**: Do not silently change, reduce, or bypass functional requirements during model recovery.
5. **Non-Transient Error Distinction**: Application bugs, failing tests, and credential blocks MUST NOT trigger model fallback; follow defect remediation loops or human escalation gates.
6. **Escalation (Gate G-6)**: Escalate to the human operator ONLY after all configured retry and fallback model options are exhausted.


