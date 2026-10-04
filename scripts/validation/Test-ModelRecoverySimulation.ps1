<#
.SYNOPSIS
    Deterministic simulation test of the CalmStacks Model-Failure Recovery state machine.
.DESCRIPTION
    Validates runtime decision logic:
    - Transient error detection (503 / capacity unavailable)
    - Primary model bounded retry logic
    - Fallback model selection from registry.json
    - Context & worktree preservation
    - Non-transient error discrimination (test failures / credential errors)
    - Gate G-6 escalation on exhaustion
.EXAMPLE
    .\scripts\validation\Test-ModelRecoverySimulation.ps1
#>
[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"

Write-Host "==> CalmStacks Agent Factory: Model-Failure Recovery Runtime Simulation" -ForegroundColor Cyan

$registryPath = ".agents/registry.json"
if (-not (Test-Path $registryPath)) {
    Write-Error "Registry file not found at $registryPath"
    exit 1
}

$registry = Get-Content $registryPath -Raw | ConvertFrom-Json
$testPasses = 0
$testFailures = 0

function Assert-Condition($description, $condition) {
    if ($condition) {
        Write-Host "    [PASS] $description" -ForegroundColor Green
        $script:testPasses++
    } else {
        Write-Host "    [FAIL] $description" -ForegroundColor Red
        $script:testFailures++
    }
}

# State Machine Class for Model Recovery
class ModelRecoveryStateMachine {
    [string]$AgentId
    [string]$PrimaryModel
    [string]$SecondaryModel
    [int]$MaxRetries
    [string]$CurrentModel
    [int]$CurrentRetries
    [string]$State
    [hashtable]$PreservedContext

    ModelRecoveryStateMachine([string]$agentId, [string]$primary, [string]$secondary, [int]$maxRetries, [hashtable]$context) {
        $this.AgentId = $agentId
        $this.PrimaryModel = $primary
        $this.SecondaryModel = $secondary
        $this.MaxRetries = $maxRetries
        $this.CurrentModel = $primary
        $this.CurrentRetries = 0
        $this.State = "READY"
        $this.PreservedContext = $context
    }

    [hashtable] ProcessEvent([string]$errorType, [string]$errorMessage) {
        $isTransient = ($errorType -eq "503" -or $errorMessage -match "capacity available" -or $errorType -eq "429" -or $errorType -eq "TRANSPORT_TIMEOUT")
        
        # Check non-transient error segregation
        if (-not $isTransient) {
            $this.State = "NON_TRANSIENT_ERROR"
            return @{
                Action = "ROUTE_DEFECT_OR_GATE"
                Reason = "Error is not a transient infrastructure failure ($errorType)"
                Model = $this.CurrentModel
                State = $this.State
            }
        }

        # Handle transient failure on primary model
        if ($this.CurrentModel -eq $this.PrimaryModel) {
            if ($this.CurrentRetries -lt $this.MaxRetries) {
                $this.CurrentRetries++
                $this.State = "RETRYING_PRIMARY"
                return @{
                    Action = "RETRY_PRIMARY"
                    Model = $this.PrimaryModel
                    Attempt = $this.CurrentRetries
                    State = $this.State
                }
            } else {
                # Primary retries exhausted, switch to secondary model
                $this.CurrentModel = $this.SecondaryModel
                $this.CurrentRetries = 0
                $this.State = "FALLBACK_SECONDARY"
                return @{
                    Action = "FALLBACK_SECONDARY"
                    Model = $this.SecondaryModel
                    Attempt = 1
                    State = $this.State
                }
            }
        }

        # Handle transient failure on secondary model
        if ($this.CurrentModel -eq $this.SecondaryModel) {
            if ($this.CurrentRetries -lt $this.MaxRetries) {
                $this.CurrentRetries++
                $this.State = "RETRYING_SECONDARY"
                return @{
                    Action = "RETRY_SECONDARY"
                    Model = $this.SecondaryModel
                    Attempt = $this.CurrentRetries
                    State = $this.State
                }
            } else {
                # Both models exhausted
                $this.State = "GATE_G6_EXHAUSTED"
                return @{
                    Action = "ESCALATE_GATE_G6"
                    Reason = "All retry and fallback model recovery options exhausted"
                    State = $this.State
                }
            }
        }

        return @{ Action = "UNKNOWN"; State = $this.State }
    }
}

# Test Scenario 1: Verify registry configuration extraction
Write-Host "`n-- Test 1: Registry Lookup for Backend Agent --" -ForegroundColor Yellow
$backendAgent = $registry.agents | Where-Object { $_.id -eq "backend" }
Assert-Condition "Backend Agent has Primary Model defined" ($backendAgent.primary_model -eq "inherit")
Assert-Condition "Backend Agent has Secondary Model defined" ($backendAgent.secondary_model -eq "pro")
Assert-Condition "Backend Agent has Max Retries = 2" ($backendAgent.max_model_retries -eq 2)

# Test Scenario 2: Simulate 503 Capacity Unavailable Lifecycle
Write-Host "`n-- Test 2: Transient 503 Capacity Unavailable Lifecycle --" -ForegroundColor Yellow
$initialContext = @{
    Prompt = "Implement /api/tasks endpoints"
    Worktree = ".worktrees/taskboard-backend"
    Branch = "feature/taskboard/backend"
    Scope = @("backend/", "server/")
}

$sm = [ModelRecoveryStateMachine]::new("backend", $backendAgent.primary_model, $backendAgent.secondary_model, $backendAgent.max_model_retries, $initialContext)

# Event 1: First 503
$res1 = $sm.ProcessEvent("503", "UNAVAILABLE (code 503): No capacity available for model gemini-3.6-flash-high")
Assert-Condition "First 503 triggers retry on primary model" ($res1.Action -eq "RETRY_PRIMARY" -and $res1.Model -eq "inherit" -and $res1.Attempt -eq 1)

# Event 2: Second 503
$res2 = $sm.ProcessEvent("503", "UNAVAILABLE (code 503): No capacity available for model gemini-3.6-flash-high")
Assert-Condition "Second 503 triggers second retry on primary model" ($res2.Action -eq "RETRY_PRIMARY" -and $res2.Model -eq "inherit" -and $res2.Attempt -eq 2)

# Event 3: Third 503 (Primary exhausted -> Fallback to Secondary 'pro')
$res3 = $sm.ProcessEvent("503", "UNAVAILABLE (code 503): No capacity available for model gemini-3.6-flash-high")
Assert-Condition "Third 503 switches to secondary model 'pro'" ($res3.Action -eq "FALLBACK_SECONDARY" -and $res3.Model -eq "pro")

# Test Scenario 3: Context Preservation Guarantee
Write-Host "`n-- Test 3: Context & Worktree Preservation Check --" -ForegroundColor Yellow
Assert-Condition "Task prompt preserved identically" ($sm.PreservedContext.Prompt -eq $initialContext.Prompt)
Assert-Condition "Worktree path preserved identically" ($sm.PreservedContext.Worktree -eq $initialContext.Worktree)
Assert-Condition "Branch preserved identically" ($sm.PreservedContext.Branch -eq $initialContext.Branch)
Assert-Condition "File scope preserved identically" ($sm.PreservedContext.Scope[0] -eq $initialContext.Scope[0])

# Test Scenario 4: Non-Transient Error Discrimination
Write-Host "`n-- Test 4: Non-Transient Error Discrimination --" -ForegroundColor Yellow
$smNonTransient = [ModelRecoveryStateMachine]::new("backend", "inherit", "pro", 2, $initialContext)
$resTestFail = $smNonTransient.ProcessEvent("TEST_ASSERTION_FAILURE", "Jest: expected 200 received 500")
Assert-Condition "Test failure does NOT trigger model fallback" ($resTestFail.Action -eq "ROUTE_DEFECT_OR_GATE" -and $resTestFail.State -eq "NON_TRANSIENT_ERROR")

$resAuthFail = $smNonTransient.ProcessEvent("MISSING_CREDENTIALS", "Missing JWT_SECRET in environment")
Assert-Condition "Credential error does NOT trigger model fallback" ($resAuthFail.Action -eq "ROUTE_DEFECT_OR_GATE")

# Test Scenario 5: Exhaustion -> Gate G-6 Escalation
Write-Host "`n-- Test 5: Full Infrastructure Outage -> Gate G-6 Escalation --" -ForegroundColor Yellow
$smExhaust = [ModelRecoveryStateMachine]::new("backend", "inherit", "pro", 2, $initialContext)
# Primary retries (1, 2)
$null = $smExhaust.ProcessEvent("503", "capacity unavailable")
$null = $smExhaust.ProcessEvent("503", "capacity unavailable")
# Switch to secondary
$null = $smExhaust.ProcessEvent("503", "capacity unavailable")
# Secondary retries (1, 2)
$null = $smExhaust.ProcessEvent("503", "secondary capacity unavailable")
$null = $smExhaust.ProcessEvent("503", "secondary capacity unavailable")
# Final failure on secondary
$resG6 = $smExhaust.ProcessEvent("503", "secondary capacity unavailable")
Assert-Condition "Exhaustion of both models triggers Gate G-6 Escalation" ($resG6.Action -eq "ESCALATE_GATE_G6" -and $resG6.State -eq "GATE_G6_EXHAUSTED")

Write-Host "`n========================================================" -ForegroundColor Cyan
$resultColor = if ($testFailures -eq 0) { "Green" } else { "Red" }
Write-Host " Simulation Results: $testPasses Passed, $testFailures Failed" -ForegroundColor $resultColor
Write-Host "========================================================`n"

if ($testFailures -gt 0) {
    Write-Error "Model recovery runtime simulation failed!"
    exit 1
}
