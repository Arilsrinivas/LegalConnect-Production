<#
.SYNOPSIS
    Validates browser verification infrastructure, agent skills, report schemas,
    and execution proof across the CalmStacks Agent Factory.
.PARAMETER ReportPath
    Optional path to a specific browser-verification-report.json file to validate.
    Defaults to validating the canonical template if omitted.
.EXAMPLE
    .\scripts\validation\Test-BrowserVerification.ps1
.EXAMPLE
    .\scripts\validation\Test-BrowserVerification.ps1 -ReportPath "docs/reports/browser/browser-verification-report.template.json"
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $false)]
    [string]$ReportPath
)

$ErrorActionPreference = "Stop"

Write-Host "==> CalmStacks Agent Factory: Validating Browser Verification Quality Gate" -ForegroundColor Cyan

$errorsCount = 0
$warningsCount = 0

# ---------------------------------------------------------
# Check 1: Browser Verification Skill
# ---------------------------------------------------------
$skillDir = ".agents/skills/browser-verification"
$skillFile = Join-Path $skillDir "SKILL.md"

if (-not (Test-Path $skillDir -PathType Container)) {
    Write-Host "    [FAIL] Missing browser verification skill directory: $skillDir" -ForegroundColor Red
    $errorsCount++
} elseif (-not (Test-Path $skillFile -PathType Leaf)) {
    Write-Host "    [FAIL] Missing SKILL.md in: $skillDir" -ForegroundColor Red
    $errorsCount++
} else {
    $skillRaw = Get-Content $skillFile -Raw
    if ($skillRaw -notmatch "(?s)^---\r?\n(.*?)\r?\n---\r?\n(.*)$") {
        Write-Host "    [FAIL] [browser-verification/SKILL.md] Missing or malformed YAML frontmatter" -ForegroundColor Red
        $errorsCount++
    } else {
        $frontmatter = $matches[1]
        $body = $matches[2]
        $name = if ($frontmatter -match "name:\s*([a-zA-Z0-9_\-]+)") { $matches[1].Trim() } else { $null }
        $desc = if ($frontmatter -match "description:\s*(.+)") { $matches[1].Trim() } else { $null }

        if ($name -ne "browser-verification") {
            Write-Host "    [FAIL] Skill name in frontmatter must be 'browser-verification' (got '$name')" -ForegroundColor Red
            $errorsCount++
        }
        if (-not $desc -or $desc.Length -lt 20) {
            Write-Host "    [FAIL] Skill description missing or shorter than 20 chars" -ForegroundColor Red
            $errorsCount++
        }
        if ($body.Trim().Length -lt 50) {
            Write-Host "    [FAIL] Skill body is unusually short (<50 chars)" -ForegroundColor Red
            $errorsCount++
        }
        if ($body -notmatch "Chrome|Browser Subagent") {
            Write-Host "    [FAIL] Skill body must mention Chrome or Browser Subagent" -ForegroundColor Red
            $errorsCount++
        }
        if ($errorsCount -eq 0) {
            Write-Host "    [OK] Skill 'browser-verification' verified." -ForegroundColor Green
        }
    }
}

# ---------------------------------------------------------
# Check 2: Registry & Agent Specs Alignment
# ---------------------------------------------------------
$registryPath = ".agents/registry.json"
if (-not (Test-Path $registryPath)) {
    Write-Host "    [FAIL] Missing $registryPath" -ForegroundColor Red
    $errorsCount++
} else {
    $reg = Get-Content $registryPath -Raw | ConvertFrom-Json
    $frontendAgent = $reg.agents | Where-Object { $_.id -eq "frontend" }
    $qaAgent = $reg.agents | Where-Object { $_.id -eq "qa" }

    if (-not $frontendAgent -or ($frontendAgent.skills -notcontains "skills/browser-verification")) {
        Write-Host "    [FAIL] Frontend Agent in registry.json missing 'skills/browser-verification'" -ForegroundColor Red
        $errorsCount++
    } else {
        Write-Host "    [OK] Frontend Agent in registry.json configured with 'skills/browser-verification'." -ForegroundColor Green
    }

    if (-not $qaAgent -or ($qaAgent.skills -notcontains "skills/browser-verification")) {
        Write-Host "    [FAIL] QA Agent in registry.json missing 'skills/browser-verification'" -ForegroundColor Red
        $errorsCount++
    } else {
        Write-Host "    [OK] QA Agent in registry.json configured with 'skills/browser-verification'." -ForegroundColor Green
    }
}

# Check agent spec files
$feSpec = ".agents/agents/frontend.md"
$qaSpec = ".agents/agents/qa.md"

if (Test-Path $feSpec) {
    $feContent = Get-Content $feSpec -Raw
    if ($feContent -notmatch "skills/browser-verification") {
        Write-Host "    [FAIL] $feSpec missing 'skills/browser-verification' in frontmatter" -ForegroundColor Red
        $errorsCount++
    } else {
        Write-Host "    [OK] $feSpec has 'skills/browser-verification' assigned." -ForegroundColor Green
    }
} else {
    Write-Host "    [FAIL] Missing $feSpec" -ForegroundColor Red
    $errorsCount++
}

if (Test-Path $qaSpec) {
    $qaContent = Get-Content $qaSpec -Raw
    if ($qaContent -notmatch "skills/browser-verification") {
        Write-Host "    [FAIL] $qaSpec missing 'skills/browser-verification' in frontmatter" -ForegroundColor Red
        $errorsCount++
    } else {
        Write-Host "    [OK] $qaSpec has 'skills/browser-verification' assigned." -ForegroundColor Green
    }
} else {
    Write-Host "    [FAIL] Missing $qaSpec" -ForegroundColor Red
    $errorsCount++
}

# ---------------------------------------------------------
# Check 3: Architecture Documentation
# ---------------------------------------------------------
$archDoc = "docs/architecture/browser-verification.md"
if (-not (Test-Path $archDoc)) {
    Write-Host "    [FAIL] Missing architecture document: $archDoc" -ForegroundColor Red
    $errorsCount++
} else {
    $archContent = Get-Content $archDoc -Raw
    if ($archContent -notmatch "Gate BV|Browser Verification Gate") {
        Write-Host "    [FAIL] $archDoc missing Gate BV / Browser Verification Gate definition" -ForegroundColor Red
        $errorsCount++
    }
    if ($archContent -notmatch "Zero-Console-Error|0 uncaught") {
        Write-Host "    [FAIL] $archDoc missing Zero-Console-Error policy" -ForegroundColor Red
        $errorsCount++
    }
    if ($archContent -notmatch "Antigravity Browser Subagent|Chrome") {
        Write-Host "    [FAIL] $archDoc missing Browser Subagent / Chrome integration details" -ForegroundColor Red
        $errorsCount++
    }
    Write-Host "    [OK] $archDoc verified with Gate BV, Zero-Console-Error, and Chrome integration." -ForegroundColor Green
}

$promptTemplate = "docs/architecture/browser-verification-prompt-template.md"
if (-not (Test-Path $promptTemplate)) {
    Write-Host "    [FAIL] Missing reusable prompt template: $promptTemplate" -ForegroundColor Red
    $errorsCount++
} else {
    Write-Host "    [OK] Reusable browser verification prompt template verified." -ForegroundColor Green
}

# ---------------------------------------------------------
# Check 4: Evidence Directory & Report Templates
# ---------------------------------------------------------
$evidenceDir = "docs/reports/browser/evidence"
if (-not (Test-Path $evidenceDir -PathType Container)) {
    Write-Host "    [FAIL] Missing browser evidence directory: $evidenceDir" -ForegroundColor Red
    $errorsCount++
} else {
    Write-Host "    [OK] Browser evidence directory exists: $evidenceDir" -ForegroundColor Green
}

$reportTemplateJson = "docs/reports/browser/browser-verification-report.template.json"
if (-not (Test-Path $reportTemplateJson)) {
    Write-Host "    [FAIL] Missing browser verification report template: $reportTemplateJson" -ForegroundColor Red
    $errorsCount++
} else {
    Write-Host "    [OK] Browser verification report template JSON verified." -ForegroundColor Green
}

$reportTemplateMd = "docs/reports/browser/BROWSER_VERIFICATION_TEMPLATE.md"
if (-not (Test-Path $reportTemplateMd)) {
    Write-Host "    [FAIL] Missing browser verification markdown template: $reportTemplateMd" -ForegroundColor Red
    $errorsCount++
} else {
    Write-Host "    [OK] Browser verification markdown template verified." -ForegroundColor Green
}

# ---------------------------------------------------------
# Check 5: Iteration Workflow & AGENTS.md Compliance
# ---------------------------------------------------------
$agentsMd = "AGENTS.md"
if (Test-Path $agentsMd) {
    $agentsContent = Get-Content $agentsMd -Raw
    if ($agentsContent -notmatch "Browser Verification") {
        Write-Host "    [FAIL] $agentsMd missing Browser Verification section" -ForegroundColor Red
        $errorsCount++
    } else {
        Write-Host "    [OK] $agentsMd verified with Browser Verification section." -ForegroundColor Green
    }
}

$iterSkill = ".agents/skills/iteration/SKILL.md"
if (Test-Path $iterSkill) {
    $iterContent = Get-Content $iterSkill -Raw
    if ($iterContent -notmatch "BROWSER VERIFY" -or $iterContent -notmatch "browser-verification") {
        Write-Host "    [FAIL] $iterSkill missing BROWSER VERIFY stage or browser-verification skill reference" -ForegroundColor Red
        $errorsCount++
    } else {
        Write-Host "    [OK] $iterSkill verified with BROWSER VERIFY stage." -ForegroundColor Green
    }
}

# ---------------------------------------------------------
# Check 6: Report Schema & Logic Validation
# ---------------------------------------------------------
$targetReport = if ($ReportPath) { $ReportPath } else { $reportTemplateJson }

if (Test-Path $targetReport) {
    Write-Host "    --> Validating report file: $targetReport" -ForegroundColor Cyan
    try {
        $rep = Get-Content $targetReport -Raw | ConvertFrom-Json
        $mandFields = @("task_id", "app_name", "target_url", "timestamp", "status", "summary", "tested_viewports", "flows", "console_log_summary", "evidence_dir")
        foreach ($f in $mandFields) {
            if (-not ($rep.PSObject.Properties.Name -contains $f)) {
                Write-Host "    [FAIL] Report missing mandatory field: '$f'" -ForegroundColor Red
                $errorsCount++
            }
        }

        # Check summary logic
        if ($rep.summary) {
            $sum = $rep.summary
            if ($rep.status -eq "PASSED") {
                if ($sum.console_errors_count -ne 0) {
                    Write-Host "    [FAIL] Gate BV Violation: Status is PASSED but console_errors_count is $($sum.console_errors_count) (must be 0)" -ForegroundColor Red
                    $errorsCount++
                }
                if ($sum.failed_flows -ne 0) {
                    Write-Host "    [FAIL] Status is PASSED but failed_flows is $($sum.failed_flows)" -ForegroundColor Red
                    $errorsCount++
                }
                if ($sum.passed_flows -lt 1) {
                    Write-Host "    [FAIL] Status is PASSED but passed_flows is $($sum.passed_flows)" -ForegroundColor Red
                    $errorsCount++
                }
            }
        }

        # Check tested viewports
        if ($rep.tested_viewports) {
            $viewportNames = $rep.tested_viewports | ForEach-Object { $_.name.ToLower() }
            if (-not ($viewportNames -contains "desktop") -or -not ($viewportNames -contains "mobile")) {
                Write-Host "    [FAIL] Tested viewports must include at least 'desktop' and 'mobile'" -ForegroundColor Red
                $errorsCount++
            }
        }

        Write-Host "    [OK] Report schema and Quality Gate BV logic passed." -ForegroundColor Green
    } catch {
        Write-Host "    [FAIL] Error parsing report JSON: $_" -ForegroundColor Red
        $errorsCount++
    }
} else {
    Write-Host "    [FAIL] Specified report not found at: $targetReport" -ForegroundColor Red
    $errorsCount++
}

# ---------------------------------------------------------
# Summary
# ---------------------------------------------------------
Write-Host ""
if ($errorsCount -gt 0) {
    Write-Error "Browser Verification validation failed with $errorsCount error(s)."
    exit 1
}

Write-Host "==> Browser Verification Quality Gate validated successfully." -ForegroundColor Green
exit 0
