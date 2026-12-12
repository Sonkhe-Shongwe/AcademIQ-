# P3 | EV-0261 approved preference verification

Owner explicitly approved EV-0255 preference contract on 2026-12-12. Optional per-plan fields implemented; no new operation, default persistence, migration or authority beyond existing ADR-024. Prior 555/555 at EV-0260 retained historically, no replay of m256/b256/b259. Affected current-pin regression batch: m261 core-http 535 checks/34 suites, then b261 browser 95 checks/7 suites after read-only reconciliation. 105 pins; unchanged pure solver/benchmark evidence retained. Shared request schema affects command boundary and existing command integrations; rerun affected profiles, plus new preference tests. No installations or new environment.

Administrator PowerShell in existing primary clone, use exact containing EV-0261 revision from response:

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
$runner = Join-Path $dir 'p3_preference_handoff.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':tools/diagnostics/p3_preference_handoff.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner core-http $rev
```

Expected COMPLETE 535/535. Clipboard: `Get-Content -Raw .academiq-local\diagnostics\m261\result.json | Set-Clipboard`. Share sanitized result. Browser stage only after successful reconciliation: `python -I -S -B $runner browser $rev` (b261 result.json, 95/95). Preserve any stop. No blind replay. Runner and actual fixtures not executed here. No new acceptance credit or native target authorization. R0.
