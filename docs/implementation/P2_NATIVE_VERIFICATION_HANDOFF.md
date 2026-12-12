# P2 native | EV-0216 build and test handoff

ADR-032 bounded FX-09 target only. Existing exact P0/P1 rights-reviewed locks/cache, no installation. Source 0e2c80fbdd3ddc37c9db9adb1b8ebd1466dbeeed; 39 tracked blob pins, two exact private locks, 252 desktop / 20 standalone selected dependency nodes expected. New isolated .academiq-local/p2-native/target-001 only. No previous attempt replay. SQL in-memory preflight, offline metadata and actual archive/unpacked content checks, 12 store tests, 1 desktop JSON test, offline debug executable build; no launch. Historical README case alias requires exact reviewed bytes and same file, no cache repair.

Run in Administrator PowerShell at existing primary clone. Substitute verified EV-0216 containing commit for REVISION.

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
New-Item -ItemType Directory -Force $dir | Out-Null
$runner = Join-Path $dir 'p2_target_build.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':research/probes/p2_native/build_target.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner --revision $rev
```

Expected P2_TARGET_BUILD_RESULT status COMPLETE, nativeTests 12, desktopTests 1, sqlPreflight passed, trackedSourcePins 39, desktopRegistryPackages 252, storeRegistryPackages 20 and executable SHA256. Report public summary or screenshot only. If STOP preserve attempt and return result, no automatic replay, install or manual launch. On complete reconcile before manual actual Windows keyboard journey, closed immutable SQLite readback and explicit reopen on same exact binary. No native acceptance credit before evidence. Runner adapted from proven P1 primitives, not executed or Python-compiled here; local tool/cache/rights state unknown until preflight. R0, no broad TG05, ordinary user, release or A7 inference.
