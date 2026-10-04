# CalmStacks Agent Factory: Automatic Model-Failure Recovery Policy

## Executive Summary
This document specifies the generic **Automatic Model-Failure Recovery Policy** for the CalmStacks Agent Factory. 

When an autonomous agent or subagent experiences a transient model infrastructure failure (such as HTTP 503, model capacity exhaustion, or transport disconnections), the Lead Orchestrator and agent runtime automatically execute bounded retries and model fallback transitions without human intervention, preserving all task instructions, worktree paths, branch states, and handoff contexts.

---

## 1. Failure Taxonomy & Classification

The agent factory distinguishes between **transient model infrastructure failures** (which trigger automated model recovery) and **non-transient errors** (which follow defect fix loops or human escalation gates).

### A. Transient Model Infrastructure Failures (RETRYABLE & ELIGIBLE FOR MODEL FALLBACK)
The following error signatures are classified as transient infrastructure failures:
1. **HTTP 503 / Service Unavailable**: API server overloaded or temporary outage.
2. **Capacity Exhaustion**: `UNAVAILABLE (code 503): No capacity available for model <model_name> on the server`.
3. **Rate Limits / HTTP 429**: Temporary rate limit or quota bottleneck with retry-after header.
4. **Transport & Network Disconnections**: Socket hang-ups, connection reset by peer, or transient gRPC/HTTP timeouts during subagent invocation.
5. **Backend Model Crash / 500 Internal Error**: Transient server-side model inference failures.

### B. Non-Transient Errors (NON-RETRYABLE VIA MODEL FALLBACK)
Model failure recovery MUST NOT be triggered for the following error types:
1. **Code & Test Assertion Failures**: Failing unit, integration, or E2E tests (handled by the Stage 4 Automated Bug Fix Loop in `skills/iteration`).
2. **Syntax / Type Errors**: TypeScript compilation errors or linter failures.
3. **Product & Business Ambiguity**: Missing or contradictory user requirements (handled by Gate G-1 Escalation).
4. **Missing Credentials & Secrets**: Unset environment variables or missing API keys (handled by Gate G-2 Escalation).
5. **Permission & Access Denied**: File system or OS permission errors.
6. **Destructive Operations**: Requests to drop databases or delete branches (handled by Gate G-3 Escalation).

---

## 2. Bounded Retry & Model Fallback Protocol

When a subagent invocation fails due to a transient model infrastructure error:

```
+-------------------------------------------------------------------------------+
|                       Transient Model Error Detected (503/Capacity)            |
+-------------------------------------------------------------------------------+
                                       |
                                       v
                     Attempt Immediate Bounded Retry (Attempt 1-2)
                     using Primary Model (e.g., 'inherit' / 'flash')
                                       |
                     +-----------------+-----------------+
                     |                                   |
                  Success                             Failure
                     |                                   |
                     v                                   v
             Continue Execution              Switch to Secondary Model
                                                    (e.g., 'pro')
                                                         |
                                       +-----------------+-----------------+
                                       |                                   |
                                    Success                             Failure
                                       |                                   |
                                       v                                   v
                               Continue Execution               Escalate Gate G-6
                                                             (Model Exhaustion)
```

### Protocol Steps:
1. **Step 1: Bounded Primary Model Retry**:
   - The orchestrator retries the task up to `max_model_retries` (default: 2 attempts) using the configured `primary_model`.
   - Exponential backoff wait (e.g., 2s, 5s) between retries.
2. **Step 2: Automatic Secondary Model Fallback**:
   - If the primary model remains unavailable after bounded retries, the orchestrator automatically re-invokes the subagent using the configured `secondary_model` (e.g. falling back from `flash`/`inherit` to `pro`).
3. **Step 3: State & Context Preservation Mandate**:
   During retry and fallback execution, the orchestrator MUST preserve:
   - **Task Instructions**: Exact prompt content and acceptance criteria without modification.
   - **Worktree Directory**: Same isolated `.worktrees/<feature>-<agent>/` directory.
   - **Git Branch**: Same `feature/<feature>/<agent>` branch.
   - **Scope Allowed**: Same file path permissions defined in `.agents/registry.json`.
   - **Handoff Context**: Existing partial handoff files in `docs/handoffs/`.
4. **Step 4: Immutability Constraint**:
   The orchestrator MUST NEVER silently alter, reduce, or simplify the task's functional requirements during model recovery.

---

## 3. Agent Fallback Matrix

Configured model fallback mappings in `.agents/registry.json`:

| Agent Role | Stage | Primary Model | Secondary Fallback Model | Max Retries | Worktree Isolated? |
| :--- | :---: | :--- | :--- | :---: | :---: |
| **Product Agent** | 1A | `inherit` | `pro` | 2 | No |
| **Architect Agent** | 1B | `inherit` | `pro` | 2 | No |
| **UI/UX Agent** | 2A | `inherit` | `pro` | 2 | No |
| **Database Agent** | 2B | `inherit` | `pro` | 2 | No |
| **Frontend Agent** | 3A | `inherit` | `pro` | 2 | Yes |
| **Backend Agent** | 3B | `inherit` | `pro` | 2 | Yes |
| **AI/ML Agent** | 3C | `inherit` | `pro` | 2 | Yes |
| **QA Agent** | 4A | `inherit` | `pro` | 2 | No |
| **Security Agent** | 4B | `inherit` | `pro` | 2 | No |
| **DevOps Agent** | 5 | `inherit` | `pro` | 2 | No |

---

## 4. Human Escalation Gate (Gate G-6)

The Lead Orchestrator MUST escalate to the human user if and ONLY if:
1. All bounded retries on the `primary_model` have been exhausted.
2. All attempts on the `secondary_model` have failed due to transient infrastructure unavailability.

### Escalation Format (Gate G-6):
```markdown
> [!CAUTION]
> **GATE G-6 ESCALATION: MODEL RECOVERY EXHAUSTED**
> - **Agent**: Backend Agent (`backend_agent`)
> - **Worktree**: `.worktrees/taskboard-backend`
> - **Primary Model**: `inherit` (Failed 2 retries - 503 Capacity Unavailable)
> - **Secondary Model**: `pro` (Failed 2 retries - 503 Capacity Unavailable)
> - **Status**: Preserved worktree and state. Pending human retry signal or model selection.
```

---

## 5. Verification & Test Plan

### Test Plan Objectives:
Validate that the Agent Factory registry, custom agent definitions, workspace skills, and orchestration docs correctly specify model-failure recovery rules without syntax or logic gaps.

### Executable Validation Script:
`scripts/validation/Test-ModelRecovery.ps1`

### Validation Criteria:
1. **Registry Verification**: Every entry in `.agents/registry.json` specifies `primary_model`, `secondary_model`, and `max_model_retries`.
2. **Agent Specs Verification**: All 10 `.agents/agents/*.md` definitions reference Model Failure Recovery rules.
3. **Skill Verification**: `.agents/skills/iteration/SKILL.md` includes the Model Failure Recovery Loop (Stage 8B).
4. **Policy Coherence**: `AGENTS.md`, `autonomous-orchestration.md`, and `one-prompt-autonomous-build.md` contain aligned Gate G-6 definitions.
