# ADVF | Canonical bounded owner preflight

**Historical execution instruction:** EV-0160 records owner-observed READY_FOR_REVIEW with expected counts and OWNER_PROVENANCE_REQUIRED. Do not execute this block again. Next owner confirmation of original unmodified EV-0153 and EV-0154 logs, then adjudication and execution adapter verification. Live state governs.

Live routing: [CONTINUATION_STATE.json](../../CONTINUATION_STATE.json). Execute only while the exact EV-0158 preflight is the admitted next action. The audit EV-0159 changes documentation only; bridge pin and attempt identity are unchanged. This replaces duplicated chat instructions, not the original historical receipts. Do not repeat if either host or WSL preflight-0158 already exists; report its result or unresolved status instead. No active AcademIQ build/test when starting. No product tests, installations, global changes, checkout reset, CI activation, upload or native replay.

Run the following block once in Administrator PowerShell in the owner-designated AcademIQ primary clone. Verify paths are ordinary directories, not symlinks/junctions or reparse points; use only the existing ignored local workspace. No owner documents.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    $dir = '.academiq-local/diagnostics'
    $expected = 'ebbbcece751b5b7ddc7caefd33b254f11dfc0cb8'

    git check-ignore -q "$dir/bridge.py"
    if ($LASTEXITCODE -ne 0) {
        throw 'Workspace not ignored'
    }

    New-Item -ItemType Directory -Path $dir -Force | Out-Null
    $runner = Join-Path (Get-Location).Path "$dir/bridge.py"

    if (-not (Test-Path $runner)) {
        $blob = Invoke-RestMethod -TimeoutSec 20 -Uri "https://api.github.com/repos/Sonkhe-Shongwe/AcademIQ-/git/blobs/$expected"
        $file = [IO.File]::Open($runner, 'CreateNew')
        try {
            $bytes = [Convert]::FromBase64String($blob.content)
            $file.Write($bytes, 0, $bytes.Length)
        } finally {
            $file.Dispose()
        }
    }

    if ((git hash-object --no-filters $runner) -ne $expected) {
        throw 'Integrity check failed'
    }

    python -B $runner preflight
}
```

The exact bridge stages five existing pinned diagnostic files from EV-0157; one bounded source-only fetch is allowed if that commit is missing. Host scheduling budget 150s, WSL 65s; bootstrap download has its own 20s bound. Actual Windows/WSL timing and process termination not independently proven. Existing WSL non-root private companion only. Full raw logs stay local under .academiq-local/diagnostics/preflight-0158 and companion diagnostics/preflight-0158. Earlier handoff logs and source unchanged. No claim that local or off-device custody has been verified.

Expected candidate report (not observed):

```json
{"status":"READY_FOR_REVIEW","selfTests":27,"sourcePins":37,"candidateRetained":92,"remainingChecks":269,"provenance":"OWNER_PROVENANCE_REQUIRED"}
```

Return the single JSON result or sanitized stop stage/code; no raw log upload. If an attempt already exists, read its existing result.json without modifying it and report only the allowlisted fields; absent receipt means unresolved, not permission to retry. A timeout means process custody unknown; do not retry or terminate unrelated processes. Candidate 92 is subject to review of original reports and provenance, not formal acceptance. Even a successful preflight does not authorize remaining product test execution until reconciled and execution adapter ready. [EV-0158](../evidence/2026-12-11-EV-0158-diagnostic-bridge.md) preserves exact bridge evidence; [policy](DIAGNOSTIC_FRAMEWORK_CURRENT.md) governs limits. This handoff is a documentation-only consolidation, not a new execution attempt.
