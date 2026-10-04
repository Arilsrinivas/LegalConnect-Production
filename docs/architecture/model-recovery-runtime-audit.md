# CalmStacks Agent Factory: Model-Failure Recovery Runtime Implementation Audit

## Executive Summary
This document delivers a comprehensive runtime implementation audit of the **Model-Failure Recovery System** in the CalmStacks Agent Factory.

The audit evaluates whether the declarative configuration (`primary_model`, `secondary_model`, `max_model_retries` in `.agents/registry.json`) is coupled to real runtime subagent execution, traces the actual execution path, assesses what is implemented versus what is configuration/documentation, executes a deterministic local simulation, and identifies remaining architectural gaps.

---

## 1. Actual Execution Path

Tracing the end-to-end execution path from the Lead Agent through subagent invocation and recovery:

```
+-----------------------------------------------------------------------------------------+
|                                1. Lead Agent Orchestrator                               |
|   - Operates as the root LLM reasoning and planning agent in the Antigravity session.  |
|   - Selects subagent task, prompt, role, and passes parameters to `invoke_subagent`.    |
+-----------------------------------------------------------------------------------------+
                                             |
                                             v
+-----------------------------------------------------------------------------------------+
|                                2. Subagent Invocation Tool                              |
|   - Calls Antigravity native host tool: `invoke_subagent`                               |
|   - Arguments: `Model`, `Prompt`, `Role`, `TypeName`, `Workspace`                       |
|   - NOTE: Tool accepts `Model: "inherit" | "flash" | "pro"` as a direct parameter.     |
|   - Does NOT parse `registry.json` internally; model parameter is passed by the caller. |
+-----------------------------------------------------------------------------------------+
                                             |
                                             v
+-----------------------------------------------------------------------------------------+
|                               3. Host Execution & Failure Event                         |
|   - Antigravity platform attempts subagent spawn using the requested model.             |
|   - If model capacity is exhausted, host aborts subagent and emits `<SYSTEM_MESSAGE>`   |
|     e.g., `UNAVAILABLE (code 503): No capacity available for model ... on the server`   |
+-----------------------------------------------------------------------------------------+
                                             |
                                             v
+-----------------------------------------------------------------------------------------+
|                              4. Lead Agent Failure Interception                         |
|   - `<SYSTEM_MESSAGE>` arrives in Lead Agent context window via reactive event wakeup.   |
|   - Lead Agent LLM parses the message, identifies the 503 error code and capacity text. |
+-----------------------------------------------------------------------------------------+
                                             |
                                             v
+-----------------------------------------------------------------------------------------+
|                        5. Model Selection & Fallback Transition                         |
|   - Current Mechanism: Guided by `AGENTS.md` and `docs/architecture/model-recovery.md`, |
|     the Lead Agent LLM re-invokes the subagent with updated parameters.                 |
|   - With helper `Resolve-ModelRecoveryAction.ps1`, this decision can now be evaluated  |
|     programmatically and deterministically from `registry.json`.                        |
+-----------------------------------------------------------------------------------------+
                                             |
                                             v
+-----------------------------------------------------------------------------------------+
|                              6. Resumed Task Execution                                  |
|   - Subagent is relaunched with `Model: "pro"` on the identical worktree and branch.    |
|   - Previous partial progress, Git state, and task requirements are preserved.          |
+-----------------------------------------------------------------------------------------+
```

---

## 2. What Is Implemented vs. What Is Configuration/Documentation

### A. What Is Implemented & Functioning
1. **Live Cognitive/Agentic Recovery (Verified in Real Execution)**:
   - In earlier runs within this session, `backend_agent`, `aiml_agent`, and `frontend_agent` encountered live `503 No capacity available` failures on `gemini-3.6-flash-high`.
   - The Lead Agent successfully intercepted the error notices, executed bounded retries, transitioned to `Model: "pro"`, and completed Stage 3 without human intervention.
   - Context, worktrees (`.worktrees/taskboard-*`), and task requirements remained completely intact.
2. **Deterministic Action Resolver (`scripts/orchestration/Resolve-ModelRecoveryAction.ps1`)**:
   - A programmatic PowerShell module that loads `.agents/registry.json`, parses error strings, tracks retry counters, and outputs structured JSON decisions (`RETRY_PRIMARY`, `FALLBACK_SECONDARY`, `ESCALATE_GATE_G6`, `ROUTE_DEFECT_OR_GATE`).
3. **Deterministic Simulation Suite (`scripts/validation/Test-ModelRecoverySimulation.ps1`)**:
   - An offline test harness validating state transitions, bounded counters, and non-transient error segregation without generating external network traffic.
4. **Structural & Schema Validation (`scripts/validation/Test-ModelRecovery.ps1`)**:
   - Validates that all 10 agent specifications and registry entries maintain required fallback attributes.

### B. What Is Only Configuration / Documentation
1. **`registry.json` Attributes (`primary_model`, `secondary_model`, `max_model_retries`)**:
   - The Antigravity host platform itself (the binary running `invoke_subagent`) is an external host API. It does **not** natively inspect `.agents/registry.json`.
   - Therefore, `registry.json` is a **declarative contract and reference store** used by the Lead Agent and orchestration scripts, not an automatic kernel hook in the Antigravity engine.
2. **`AGENTS.md` & `docs/architecture/model-recovery.md`**:
   - Authoritative policy documents providing the behavioural constraints and decision matrix for the Lead Orchestrator.

---

## 3. Simulation Method & Execution Results

To verify the state machine deterministically without inducing live service outages, a dedicated simulation test was implemented in `scripts/validation/Test-ModelRecoverySimulation.ps1`.

### Simulation Test Cases:
1. **Registry Lookup**: Confirmed extraction of `primary_model` (`inherit`), `secondary_model` (`pro`), and `max_model_retries` (`2`) for agent entries.
2. **Transient 503 Lifecycle**: Simulated consecutive 503 capacity errors, testing primary retry 1, primary retry 2, and automatic fallback transition to `pro`.
3. **Context & Worktree Preservation**: Verified that prompt text, worktree path, branch name, and scope array are preserved without mutation across all transitions.
4. **Non-Transient Error Discrimination**: Tested that application test assertion failures (`Jest: expected 200 received 500`) and missing credentials (`Missing JWT_SECRET`) do NOT trigger model fallback and instead route to defect or credential escalation handlers.
5. **Full Infrastructure Outage -> Gate G-6 Escalation**: Simulated persistent 503 errors across both primary and secondary model attempts, confirming immediate escalation to Gate G-6 upon exhaustion.

### Actual Simulation Test Output:
```powershell
==> CalmStacks Agent Factory: Model-Failure Recovery Runtime Simulation

-- Test 1: Registry Lookup for Backend Agent --
    [PASS] Backend Agent has Primary Model defined
    [PASS] Backend Agent has Secondary Model defined
    [PASS] Backend Agent has Max Retries = 2

-- Test 2: Transient 503 Capacity Unavailable Lifecycle --
    [PASS] First 503 triggers retry on primary model
    [PASS] Second 503 triggers second retry on primary model
    [PASS] Third 503 switches to secondary model 'pro'

-- Test 3: Context & Worktree Preservation Check --
    [PASS] Task prompt preserved identically
    [PASS] Worktree path preserved identically
    [PASS] Branch preserved identically
    [PASS] File scope preserved identically

-- Test 4: Non-Transient Error Discrimination --
    [PASS] Test failure does NOT trigger model fallback
    [PASS] Credential error does NOT trigger model fallback

-- Test 5: Full Infrastructure Outage -> Gate G-6 Escalation --
    [PASS] Exhaustion of both models triggers Gate G-6 Escalation

========================================================
 Simulation Results: 13 Passed, 0 Failed
========================================================
```

---

## 4. Remaining Gaps & Proposed Architecture

| Component | Current State | Remaining Gap | Proposed Smallest Implementation |
| :--- | :--- | :--- | :--- |
| **`invoke_subagent` Tool** | External Antigravity IDE tool. Does not read repository JSON configs. | The IDE does not provide a pre-invocation middleware hook in the repo. | The Lead Agent explicitly invokes `scripts/orchestration/Resolve-ModelRecoveryAction.ps1` or uses its output when handling system notices. |
| **Failure Notification** | Injected into Lead Agent context window as `<SYSTEM_MESSAGE>`. | Dependent on Lead Agent recognizing transient error patterns. | Use regex pattern matching in `Resolve-ModelRecoveryAction.ps1` to eliminate ambiguity. |
| **Retry Counter State** | Kept in conversation memory during turn. | Ephemeral to the active conversation turn. | Persist retry state in `docs/handoffs/<agent>-recovery.json` for long-running workflows across restarts. |

---

## 5. Audit Conclusion

1. **Reality of Model Recovery**: The system has **demonstrated live model-failure recovery** in actual project builds (switching from `gemini-3.6-flash-high` to `pro` during Stage 3).
2. **Nature of Implementation**: The recovery mechanism currently operates at the **Lead Orchestrator layer** (cognitive policy enforcement backed by `AGENTS.md` and `docs/architecture/model-recovery.md`), augmented by the newly added deterministic helper `scripts/orchestration/Resolve-ModelRecoveryAction.ps1`.
3. **No False Claims**: Configuration in `registry.json` alone does not cause the Antigravity host to automatically switch models; the Lead Agent or its orchestration scripts must explicitly provide `Model: "pro"` in the `invoke_subagent` tool call.
