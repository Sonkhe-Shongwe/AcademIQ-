# P3 M01/M02 | EV-0238 correction and continuation

m237 consumed; owner screenshot shows 124/482 passing across eight completed suites, ninth PROCESS_FAILED exit 1. Seven PASS lines within failed suite are partial only. Node SQLite null-prototype row versus spread plain object mismatch reproduced independently in Node 22.16.0; normalize fixture readback to plain rows before strict equality, retaining all fields. Product source unchanged. See [EV-0238](../evidence/2026-12-12-EV-0238-p3-runtime-fixture-correction.md); original m237 instructions at b149a09f13186296425d8e0825e80604ffb030f8.

One-use m238: exact 69 source pins, only workload-store test changed. Reconcile prior host/WSL summaries, pins, smoke and nine receipts using existing read-only adapter (no replay); rerun failed nine-check suite and execute 21 pending regression suites, 358 scheduled, 124 retained if receipt reconciliation succeeds. Expected COMPLETE 358/358 new, combined 482/482. Do not count partial failed-suite lines separately. R0; no install, native, CI or release. Stop on first failure; preserve m237 and m238 evidence.

Administrator PowerShell in existing primary clone, substitute exact EV-0238 containing revision for REVISION:

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
$runner = Join-Path $dir 'p3_m02_resume.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':tools/diagnostics/p3_m02_resume.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner core $rev
```

Report sanitized final JSON or screenshot only. If stopped, do not rerun. New runner adapted from verified m237 path, source inspection only; no actual m238 execution yet. Reviewed cutoff/preference, performance and formal acceptance remain outstanding.
