<#
.SYNOPSIS
    Evaluates subagent execution errors against registry.json and outputs deterministic model recovery actions.
.PARAMETER AgentId
    The ID of the agent (e.g., frontend, backend, aiml).
.PARAMETER CurrentModel
    The model currently attempted ('inherit', 'flash', 'pro').
.PARAMETER AttemptCount
    The current retry count for this model tier.
.PARAMETER ErrorMessage
    The error message or system notice string.
.OUTPUTS
    JSON string with Action, TargetModel, NextAttempt, and PreservedContext instructions.
.EXAMPLE
    .\scripts\orchestration\Resolve-ModelRecoveryAction.ps1 -AgentId "backend" -CurrentModel "inherit" -AttemptCount 2 -ErrorMessage "UNAVAILABLE (code 503)"
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$AgentId,

    [Parameter(Mandatory = $true)]
    [string]$CurrentModel,

    [Parameter(Mandatory = $true)]
    [int]$AttemptCount,

    [Parameter(Mandatory = $true)]
    [string]$ErrorMessage
)

$ErrorActionPreference = "Stop"

$registryPath = ".agents/registry.json"
if (-not (Test-Path $registryPath)) {
    Write-Error "Registry file not found at $registryPath"
    exit 1
}

$registry = Get-Content $registryPath -Raw | ConvertFrom-Json
$agentConfig = $registry.agents | Where-Object { $_.id -eq $AgentId }

if (-not $agentConfig) {
    Write-Error "Agent ID '$AgentId' not found in registry.json"
    exit 1
}

$primary = $agentConfig.primary_model
$secondary = $agentConfig.secondary_model
$maxRetries = [int]$agentConfig.max_model_retries

# Transient failure pattern matching
$isTransient = ($ErrorMessage -match "503" -or 
                $ErrorMessage -match "capacity available" -or 
                $ErrorMessage -match "429" -or 
                $ErrorMessage -match "transport" -or 
                $ErrorMessage -match "timeout" -or 
                $ErrorMessage -match "Service Unavailable")

if (-not $isTransient) {
    @{
        Action = "ROUTE_DEFECT_OR_GATE"
        Reason = "Error does not match transient model infrastructure signatures. Route to bug fix loop or human escalation."
        TargetModel = $CurrentModel
        NextAttempt = $AttemptCount
        EscalateGate = $null
    } | ConvertTo-Json
    exit 0
}

# Primary model logic
if ($CurrentModel -eq $primary) {
    if ($AttemptCount -lt $maxRetries) {
        @{
            Action = "RETRY_PRIMARY"
            TargetModel = $primary
            NextAttempt = $AttemptCount + 1
            Reason = "Transient error detected on primary model. Bounded retry allowable."
            PreserveWorktree = $true
            PreservePrompt = $true
        } | ConvertTo-Json
        exit 0
    } else {
        @{
            Action = "FALLBACK_SECONDARY"
            TargetModel = $secondary
            NextAttempt = 1
            Reason = "Primary model retries ($maxRetries) exhausted. Transitioning to secondary model."
            PreserveWorktree = $true
            PreservePrompt = $true
        } | ConvertTo-Json
        exit 0
    }
}

# Secondary model logic
if ($CurrentModel -eq $secondary) {
    if ($AttemptCount -lt $maxRetries) {
        @{
            Action = "RETRY_SECONDARY"
            TargetModel = $secondary
            NextAttempt = $AttemptCount + 1
            Reason = "Transient error detected on secondary model. Bounded retry allowable."
            PreserveWorktree = $true
            PreservePrompt = $true
        } | ConvertTo-Json
        exit 0
    } else {
        @{
            Action = "ESCALATE_GATE_G6"
            TargetModel = $null
            NextAttempt = $AttemptCount
            Reason = "All primary retries and secondary model fallback options exhausted due to infrastructure outage."
            EscalateGate = "G-6"
        } | ConvertTo-Json
        exit 0
    }
}

# Fallback unknown state
@{
    Action = "UNKNOWN"
    TargetModel = $secondary
    NextAttempt = 1
    Reason = "Unrecognized model state ($CurrentModel). Defaulting to secondary fallback."
} | ConvertTo-Json
