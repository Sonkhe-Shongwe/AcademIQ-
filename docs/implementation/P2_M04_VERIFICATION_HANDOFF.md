# P2-M04 | EV-0204 bounded verification handoff

ADR-024 existing permitted synthetic scope. FX-08/P2-C02 original criteria unchanged. Use the exact commit containing EV-0204 and tools/diagnostics/p2_m04_handoff.py, never an arbitrary HEAD. The runner binds its own Git blob and parent b96f16e28e20fe71bcfe1af4baa6bda08a9a4db7, 60 exact source/test/schema pins, private previously verified runner primitives, Node v22.16.0 / SQLite 3.49.1 / Linux and existing browser package/readiness pins. m204 and b204 are new one-use attempt IDs; historical m191/b198 consumed. Run m204 first; browser b204 only after complete m204 receipt is reviewed. No owner checkout/reset, installation, CI, deletion, force push, raw-log upload or user data. Administrator PowerShell in the existing primary clone; existing non-root Ubuntu-24.04 companion.

## Fixed scope

| Group | Suites | Expected checks |
|---|---:|---:|
| Core/recovery | 19 | 290 |
| HTTP | 5 | 102 |
| Browser | 5 | 73 |
| Total | 29 | 465 |

409 earlier affected checks rerun because shared SQLite/backup/activation/transaction/renderer modules changed; 56 new cases. No unrelated native, diagnostics framework or unchanged nonaffected suites. Smoke checks separate from product count. Source pin inventory lives in fixed runner, exact test markers retained. Cross-module real HTTP (two module endpoints), keyboard independent-to-module confirmation, original M03 split/effort/postpone/archive/restore and M04 DAG/reopen/replay/assessment independence included. No acceptance credit until actual evidence reconciled.

## Owner command (core/HTTP only)

From Administrator PowerShell at the existing primary clone, substitute the verified EV-0204 containing commit for REVISION. No working-tree checkout required.

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
New-Item -ItemType Directory -Force $dir | Out-Null
$runner = Join-Path $dir 'p2_m04_handoff.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':tools/diagnostics/p2_m04_handoff.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner core-http $rev
```

Expected COMPLETE 392/392, 24 suites, 60 pins. Separate 30s mapping bound and fixed suite/host budgets from previously proven primitive; any STOP, partial or mismatch: preserve attempt and report public JSON/screenshot, do not rerun. No claim that new runner was executed or full environment verified. Browser only after review: runner mode browser at same revision uses verified m204 source and receipts. Expected 73/73; no browser action requested yet. Keep all private raw evidence local.
