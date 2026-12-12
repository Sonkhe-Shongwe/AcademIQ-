# P3-M04 | EV-0248 pinned runtime handoff

One-use m248, ADR-024 portable synthetic only. Source parent 90fa260e08c17c3dcb92d270fa16cf9eb07231aa. 82 exact source/test pins, 38 suites, 580 planned checks (includes affected reruns, not distinct new credit). New M04 cases first: 11 session delta, 7 history protection, 10 proposal, 9 events, 12 actual proposal-store. Workload-store recovery and production digest, solver and paired benchmark, then remaining previously bound affected P3/P2/P1 core suites. Existing non-root private Ubuntu-24.04 Node 22.16.0/SQLite 3.49.1, existing pinned receipt tools. 300-second execution budget, 350-second WSL wall bound, 480-second host staging/run ceiling; justified broad affected import/dispatch surface. No reinstallation, CI, new companion, raw upload or private data. First stop/budget checkpoint retained; do not rerun m248.

Original FX-12 exact S1 08:00–08:30 completed, S2 09:00–09:30 locked, S3 10:00–10:30 missed. Actual store suite includes cancellation, atomic rollback injected before receipt, acceptance, same-key replay across restart, stale versions, scope, session events, explicit earlier personal target without changing official date, preference injection denied, sealed restore and controller route. No claim until owner observation. Benchmarks use EV-0242 methodology, same six pairs and bounded scalar report; no continuous private peak or native inference.

## Owner action

Administrator PowerShell in existing primary clone. Use exact containing EV-0248 commit supplied in continuation response (not the source parent). If m248 already exists, retrieve its result instead of launching again.

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
$runner = Join-Path $dir 'p3_m04_handoff.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':tools/diagnostics/p3_m04_handoff.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner core $rev
```

Expected COMPLETE 580/580, 38 suites, six benchmark rows. Share final sanitized JSON only (or screenshot). If stopped, report result and first failed suite, no blind retry. Read-only retrieval: `Get-Content .academiq-local\diagnostics\m248\result.json`. Python orchestration not executed in connector, inherited tested runner logic; real checks pending. Actual FX-12 adjudication follows. M05 and user-facing preference/cutoff policy and manual placement/locking remain open. No A7/native/release authority.
