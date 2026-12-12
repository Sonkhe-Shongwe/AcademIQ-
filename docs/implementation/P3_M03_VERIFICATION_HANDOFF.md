# P3-M03 | EV-0242 focused runtime handoff

Fixed one-use m242, ADR-024 portable synthetic scope. Parent 0e48c23b852a99094933d5a11dee46a4f4555ce6. 13 source pins; 5 functional suites / 90 checks (18 context, 33 validator, 3 production digest, 21 allocator, 15 comparison), plus six paired synthetic benchmark checks, total 96. No replay of the 482 verified EV-0239 checks except affected context/validator/digest. Exact existing private Node 22.16.0/SQLite 3.49.1, non-root Ubuntu-24.04; same pinned receipt primitives. No installs or global changes.

Benchmark: six fixtures, 1/5/10 modules feasible/overloaded, 120 minutes/module, 20-minute locks, 2-minute buffer, split/contiguous work and dependencies. Each baseline/comparison runs in separate child using same input digest, 10 repeats, stable results, independent validation. Wall time includes candidate generation and validation plus metric computation/serialization in benchmark evaluation, not context construction or child startup. Mean/max observed call microseconds; peak process RSS bytes (includes runtime/context), sampled incremental private bytes above ready-state baseline from Linux smaps_rollup (2 ms nominal sampling, lower bound, null if unsupported). Not a continuous private-memory high-water mark or native target benchmark. Report objective metrics, allocation/shortfall and strategy; no exact optimizer proof. Six fixture pairs passed isolated V8 with test digest; real measurement pending. No formal credit before result.

## Owner action

Administrator PowerShell, existing primary clone. Use exact containing EV-0242 revision:

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
$runner = Join-Path $dir 'p3_m03_handoff.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':tools/diagnostics/p3_m03_handoff.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner core $rev
```

Expected COMPLETE 96/96, six benchmark rows. Share final sanitized JSON (text preferred) or screenshot; do not share raw logs or private data. First stop preserved; no blind replay. Runner Python and child orchestration not executed in connector; original m237 runner and pinned primitives already exercised. Reviewed cutoff/preference admission and full TG04 remain open. No A7/native/release authority.
