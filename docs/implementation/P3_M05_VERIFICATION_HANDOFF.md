# P3-M05 | EV-0256 bounded runtime handoff

Source parent 8ca807b022a1b010cba954bbbffb634d010eddd0. Existing private Ubuntu-24.04 WSL, pinned Node 22.16.0/SQLite 3.49.1, existing Chromium/Playwright only. No installs/CI/native expansion. One-use m256 core-http (462 checks across 32 suites), then b256 browser (93 across 7); 105 exact source/test pins. Core/HTTP complete receipt reconciled before browser execution; no replay. Existing unchanged isolated scheduling and benchmark evidence retained at exact historical pins, not re-executed or added to passing count. New actual store, HTTP and browser cases and affected legacy integrations included. Budgets core 300s, browser 420s, host 600s per stage, WSL 360/480s. First stopped suite preserved. No new runtime pass claimed.

## Owner action
Administrator PowerShell in existing primary clone. Use containing EV-0256 revision from response. First core-http only.

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
$runner = Join-Path $dir 'p3_m05_handoff.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':tools/diagnostics/p3_m05_handoff.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner core-http $rev
```

Expected COMPLETE 462/462. Clipboard: `Get-Content -Raw .academiq-local\diagnostics\m256\result.json | Set-Clipboard`. Share sanitized result; do not rerun if stopped. Browser stage after successful result: `python -I -S -B $runner browser $rev`; clipboard from b256/result.json. Expected 93/93. Actual browser fixture and runner not executed here. Preference contract proposal awaits disposition; M05 acceptance adjudication remains separate, full TG04/native/A7 held.
