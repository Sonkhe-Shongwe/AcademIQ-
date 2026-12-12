# P3 | TG04 remaining reference-target benchmark

Status: owner explicitly approved 2026-12-12, ADR-034 / EV-0264; w264 stopped NODE_LICENCE_MISSING before workloads; w265 COMPLETE 6/6 EV-0266; ADR-034 purpose fulfilled, no replay. EV-0263: C06.1 and integrated preference route passed 630/630 owner-observed in existing WSL/Chromium. Original FX-10/11/12 portable checks and M01–M05 verified. TG04 target benchmark is still missing. Existing ADR-031/032 grants consumed; do not expand native application or replay earlier tests.

## Approved minimal remaining action

Authorize a read-only preflight of an already installed, rights-cleared Windows Node runtime and available memory, then run a bounded isolated synthetic TG04 benchmark on the Windows reference host only if the exact runtime is suitable and the resource reserve can be maintained. Administrator PowerShell in existing primary clone, ignored .academiq-local only. No install/download, network service, configuration change, production data, native application changes, CI, paid services, release or A7. If no suitable runtime exists, stop and report the specific prerequisite for owner disposition. WSL alone is not Windows-target evidence.

Reuse the six historical paired workloads from tests/portable/planning_benchmark.test.cjs (1/5/10 modules, feasible/overloaded, splits, locks, dependencies and buffers), same trusted context, independent validator and objective. Compare deterministic baseline and bounded comparison on identical inputs, preserve digests/shortfall, record wall-clock time, private bytes above ready-state, actual samples and available headroom. Windows sampler must use actual process private bytes rather than /proc; record sampling limitations and runtime identity; no fabricated threshold or claim of continuous peak. Record ordinary concurrent and idle observations if safe without changing user settings, deny work below reserve. Existing P0 approved 500 MB reserve/one heavy job; specialist envelope and broader integrated thresholds not automatically established by microbenchmark. No replay of unrelated tests, no optional external solver or new dependency. Exact worker and runner prepared EV-0264; actual Windows results not yet obtained.

After benchmark, independently adjudicate applicable P3 evidence against original requirements and retain broader TG04/AC/F/native/ordinary-user/release obligations without silent waiver. Package closure and P4 progression are separate evidence-based decisions. R0.

## EV-0264 execution handoff

Use existing Administrator PowerShell in primary clone. No install, no checkout/reset. Stage the exact containing EV-0264 revision from response; runner checks parent and published ancestry, origin identity, exact bytes and ignored one-use path. Nine source/test pins, eight identical to EV-0252 successful benchmark (initial comparison against older EV-0243 pins detected four later legitimate changes; no product change). Existing Windows Node v24.22.0 (EV-0047 inventory) or v22.16.0 only; fresh win32 x64/version, local licence marker/digest and executable hash preflight. Stop if unsuitable. No full licence/release clearance implied. Existing Python standard library only. One ambient concurrent session, not separately controlled idle comparison; no settings change. 1 GB available before child, 500 MB reserve sampled during work, <500 MB incremental private cap as conservative stop guards. Windows GetProcessMemoryInfo PrivateUsage and GlobalMemoryStatusEx; sample lower bound, no continuous high-water claim. Ten calls per method per pair, six pairs (120 calls), one child at a time; per-child 15-second measurement deadline, bounded exit, 180-second batch admission deadline. Wall time and call time distinct. Self-test actual Windows sampler before execution. Worker JS syntax checked; Python runner and Windows-specific runtime not independently executed or Python-compiled here. Stop on failure, retain results, no blind replay.

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
$runner = Join-Path $dir 'p3_tg04_windows.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':tools/diagnostics/p3_tg04_windows.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner $rev
```

Expected COMPLETE 6/6; clipboard `Get-Content -Raw .academiq-local\diagnostics\w264\result.json | Set-Clipboard`. If bootstrap fails before receipt, share terminal stop code; do not rerun. If runtime missing, report prerequisite; no new install authority. R0.

## EV-0265 causal recovery (current handoff)

w264 consumed: NODE_LICENCE_MISSING, zero pairs. No workloads or memory sampler executed. Prior receipt and files retained. New w265 runner matches installed Windows x64 executable SHA-256 to exact upstream v24.22.0 or v22.16.0 release metadata and corresponding versioned licence evidence before execution. No adjacent licence-file requirement, no download; fail closed if binary not matched. PGP not independently verified; internal-use evidence only. All nine benchmark pins and resource safeguards unchanged. Old w264 instructions above historical; do not replay. [Evidence](../evidence/2026-12-12-EV-0265-p3-tg04-licence-preflight-recovery.md).

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
$runner = Join-Path $dir 'p3_tg04_windows_resume.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':tools/diagnostics/p3_tg04_windows_resume.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner $rev
```

Expected COMPLETE 6/6; clipboard `Get-Content -Raw .academiq-local\diagnostics\w265\result.json | Set-Clipboard`. If bootstrap stops before receipt, share terminal code. No repeat of w264, portable tests or new installation. R0.

## EV-0266 completion

w265 COMPLETE 6/6, 120 reported calls, exact nine pins, Windows x64 Node v24.22.0, max 48.305 ms, sampled incremental private max 12992512 bytes, minimum available 1185574912 bytes. [Closure evidence](../evidence/2026-12-12-EV-0266-p3-bounded-closure.md). All commands above historical, no replay. ADR-034 purpose fulfilled. Broader full TG04 remains open; P3 bounded delivery accepted, P4 portable next. No owner-local action pending.
