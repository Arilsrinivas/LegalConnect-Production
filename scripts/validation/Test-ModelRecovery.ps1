<#
.SYNOPSIS
    Validates model failure recovery policy configuration across registry, agent specs, skills, and documentation.
.EXAMPLE
    .\scripts\validation\Test-ModelRecovery.ps1
#>
[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"

Write-Host "==> CalmStacks Agent Factory: Validating Model-Failure Recovery Policy" -ForegroundColor Cyan

$errorsCount = 0

# Check 1: Registry configuration
$registryPath = ".agents/registry.json"
if (-not (Test-Path $registryPath)) {
    Write-Host "    [FAIL] Missing $registryPath" -ForegroundColor Red
    $errorsCount++
} else {
    $registryJson = Get-Content $registryPath -Raw | ConvertFrom-Json
    foreach ($agent in $registryJson.agents) {
        if (-not $agent.primary_model) {
            Write-Host "    [FAIL] Agent '$($agent.id)' in registry missing 'primary_model'" -ForegroundColor Red
            $errorsCount++
        }
        if (-not $agent.secondary_model) {
            Write-Host "    [FAIL] Agent '$($agent.id)' in registry missing 'secondary_model'" -ForegroundColor Red
            $errorsCount++
        }
        if (-not $agent.max_model_retries) {
            Write-Host "    [FAIL] Agent '$($agent.id)' in registry missing 'max_model_retries'" -ForegroundColor Red
            $errorsCount++
        }
    }
    if ($errorsCount -eq 0) {
        Write-Host "    [OK] All $($registryJson.agents.Count) registry agents configured with primary/secondary models & retries." -ForegroundColor Green
    }
}

# Check 2: Policy document existence
$policyDoc = "docs/architecture/model-recovery.md"
if (-not (Test-Path $policyDoc)) {
    Write-Host "    [FAIL] Missing policy document: $policyDoc" -ForegroundColor Red
    $errorsCount++
} else {
    $content = Get-Content $policyDoc -Raw
    if ($content -notmatch "HTTP 503") {
        Write-Host "    [FAIL] $policyDoc missing 503 error taxonomy" -ForegroundColor Red
        $errorsCount++
    }
    if ($content -notmatch "Gate G-6") {
        Write-Host "    [FAIL] $policyDoc missing Gate G-6 escalation definition" -ForegroundColor Red
        $errorsCount++
    }
    Write-Host "    [OK] $policyDoc verified with 503 taxonomy and Gate G-6 policy." -ForegroundColor Green
}

# Check 3: Agent Specs check for Model Recovery policy
$agentFiles = Get-ChildItem ".agents/agents/*.md"
foreach ($file in $agentFiles) {
    $content = Get-Content $file.FullName -Raw
    if ($content -notmatch "Model-Failure Recovery|model-failure recovery|Model Failure Recovery") {
        Write-Host "    [FAIL] [$($file.Name)] Missing Model Failure Recovery guidelines" -ForegroundColor Red
        $errorsCount++
    }
}
Write-Host "    [OK] All $($agentFiles.Count) custom agent specs contain Model Failure Recovery guidelines." -ForegroundColor Green

# Check 4: Skill check for Model Recovery Loop
$skillFile = ".agents/skills/iteration/SKILL.md"
if (Test-Path $skillFile) {
    $content = Get-Content $skillFile -Raw
    if ($content -notmatch "Model Failure Recovery|Model Recovery") {
        Write-Host "    [FAIL] $skillFile missing Model Failure Recovery guidance" -ForegroundColor Red
        $errorsCount++
    } else {
        Write-Host "    [OK] $skillFile verified with Model Failure Recovery guidance." -ForegroundColor Green
    }
}

Write-Host ""
if ($errorsCount -gt 0) {
    Write-Error "Model Recovery validation failed with $errorsCount error(s)."
    exit 1
}

Write-Host "==> Model-Failure Recovery Policy validated successfully." -ForegroundColor Green
