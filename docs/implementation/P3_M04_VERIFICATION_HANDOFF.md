# P3-M04 | EV-0251 selective runtime resume

m249 stopped after 37/580 owner-observed complete checks. Final integration case has a definite incorrect restoration version expectation; corrected test only. See [EV-0251](../evidence/2026-12-12-EV-0251-p3-m04-restore-fixture-correction.md). New one-use m251 retains 37 through original receipt reconciliation, executes remaining 543 checks (34 suites), 82 exact pins, six benchmark pairs. No replay of m248 or m249. Existing private WSL and tools only.

## Owner action
Administrator PowerShell in existing primary clone; exact containing EV-0251 revision supplied in response.

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
$runner = Join-Path $dir 'p3_m04_resume.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':tools/diagnostics/p3_m04_resume.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner core $rev
```

Expected COMPLETE, passed 543, retainedChecks 37, combinedPassed 580, remainingChecks 0. For clipboard after execution: Get-Content -Raw .academiq-local\diagnostics\m251\result.json | Set-Clipboard. Share only sanitized result, no raw logs. If stopped, preserve attempt and inspect first error, no rerun. Actual runner and corrected integration remain unexecuted by connector.
