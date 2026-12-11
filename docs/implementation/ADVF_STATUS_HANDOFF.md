# ADVF | EV-0164 bounded status-only handoff

Use only while admitted by live state. No active AcademIQ build/test. Administrator PowerShell in existing primary clone. No original preflight replay, product tests, checkout reset, installation or upload. Verify directories are ordinary non-reparse paths. If either status-0164 attempt exists, do not rerun; report existing allowlisted result or unresolved state. The bridge stages seven exact files from EV-0163; private companion runner-0163 must not already exist.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    $dir = '.academiq-local/diagnostics'
    $expected = '3e68b55ec13d0310fb38039f02bdd0a7087ad261'
    if (Test-Path "$dir/status-0164") {
        throw 'Existing status attempt; report its receipt, do not rerun'
    }
    git check-ignore -q "$dir/status_bridge.py"
    if ($LASTEXITCODE -ne 0) { throw 'Workspace not ignored' }
    $runner = Join-Path (Get-Location).Path "$dir/status_bridge.py"
    if (-not (Test-Path $runner)) {
        $blob = Invoke-RestMethod -TimeoutSec 20 -Uri "https://api.github.com/repos/Sonkhe-Shongwe/AcademIQ-/git/blobs/$expected"
        $file = [IO.File]::Open($runner, 'CreateNew')
        try {
            $bytes = [Convert]::FromBase64String($blob.content)
            $file.Write($bytes, 0, $bytes.Length)
        } finally { $file.Dispose() }
    }
    if ((git hash-object --no-filters $runner) -ne $expected) {
        throw 'Integrity check failed'
    }
    python -I -S -B $runner status
}
```

Expected (not observed): `{"status":"READY_FOR_OWNER_REVIEW","retained":92,"remainingChecks":269,"launched":0,"toolPins":7}`. Return only JSON or sanitized stop stage/code. Existing local logs remain private. Bridge scheduling 150s, WSL call up to 80s, bootstrap 20s; host output limit after buffering and cross-platform process custody not proven. On timeout do not retry; reconcile actual receipt/process custody first. Success does not admit product execution: review status then verify targeted self-tests and bounded run dispatch. See [EV-0164](../evidence/2026-12-11-EV-0164-diagnostic-status-handoff.md).
