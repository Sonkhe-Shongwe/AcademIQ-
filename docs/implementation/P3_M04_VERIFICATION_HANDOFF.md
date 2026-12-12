# P3-M04 | EV-0249 corrected runtime handoff

m248 consumed: owner-observed SUITE_STOP, planning_session_delta exit 0, REPORT_INVALID, zero credited, 580 remaining; 82 pins and self-test passed. Root cause: native node:test TAP output was configured as JSON, incompatible with existing core parser. Corrected test reporting only (synchronous PASS lines + P3_SESSION_DELTA_PASSED marker); exact unchanged product blob and corrected test blob exercised in actual Node 22.16.0, 11/11 passed, marker/count matched. No owner runtime credit until new receipt. Preserve m248 unchanged.

One-use m249, same 38 suites/580 checks/82 pins and six paired benchmarks; no previous suite credited, no threshold change, same existing private WSL and pinned receipt tools. New runner and attempt names, same limits as EV-0248. No new installation or native authority. Original instructions retained in EV-0248 parent.

## Owner action
Administrator PowerShell, existing primary clone, exact EV-0249 containing commit provided in response.

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
$runner = Join-Path $dir 'p3_m04_retry.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':tools/diagnostics/p3_m04_retry.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner core $rev
```

Expected COMPLETE 580/580. Share sanitized final JSON or screenshot only. If stopped preserve first failure; no blind replay. Read-only result: Get-Content .academiq-local\diagnostics\m249\result.json. Actual integrated SQLite and WSL orchestration remain pending. R0.
