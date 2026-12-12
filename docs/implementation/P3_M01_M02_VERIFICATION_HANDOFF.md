# P3 M01/M02 | EV-0237 fixed portable verification handoff

ADR-024 portable synthetic, TG04. One-use attempt m237 using existing private WSL Ubuntu-24.04 and exact Node 22.16.0/SQLite 3.49.1; no setup replay or install. Source parent a350b52a6411f3209d640ebe440e0f4ef0f9fd6c; use exact containing EV-0237 commit. 69 source pins. 9 planning suites / 133 checks (112 prior distinct isolated, 18 SQLite and 3 cryptographic/UTF-8 pending); 21 selected affected core regressions / 349 checks (prior accepted storage/recovery/academic/assessment/task/overview store and command/time contracts). Total 30 suites / 482 scheduled, separate smoke. No browser/native work, no full TG04/FX-10 acceptance inference. No product source changes. Source inspection only of new fixed runner; actual Python/Node/SQLite unexecuted here. Any stop preserves evidence; no automatic retry.

## Owner action (Administrator PowerShell, existing primary clone)

Use exact EV-0237 containing commit for REVISION. Do not checkout, reset or delete local work.

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
New-Item -ItemType Directory -Force $dir | Out-Null
$runner = Join-Path $dir 'p3_m02_handoff.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':tools/diagnostics/p3_m02_handoff.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner core $rev
```

Expected COMPLETE 482/482 if every suite passes; budget/first-failure stops are legitimate. Share only final sanitized JSON summary or screenshot, never raw logs or private source data. Actual results and decisive failures must be reconciled before M01/M02 acceptance and M03. Reviewed cutoff/preference semantics, snapshot cost, target benchmarks and broader integration remain open. R0, no CI, native replay, installs, private transfer, release or A7.
