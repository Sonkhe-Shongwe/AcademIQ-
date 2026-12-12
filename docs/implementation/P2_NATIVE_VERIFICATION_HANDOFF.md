# P2 native | EV-0217 keyboard-only continuation

[EV-0217](../evidence/2026-12-12-EV-0217-p2-target-build-pass.md) target-001 COMPLETE, 13/13 tests, SQL preflight and offline build passed. Build consumed; no rebuild. Administrator PowerShell, primary clone. Use exact EV-0217 containing revision.

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
$runner = Join-Path $dir 'p2_target_keyboard.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':research/probes/p2_native/finish_keyboard.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner --revision $rev
```

Two actual Windows launches on one fixed synthetic fixture. Follow prompts. On each, check 1 overdue, 1 today, 2 upcoming, 2 follow-up, 1 completed history; use Tab/Shift+Tab and Enter for group navigation and Refresh overview, then Alt+F4 when refresh completes. Confirm only if observed. Second window reopens same fixture. Expected P2_TARGET_KEYBOARD_RESULT COMPLETE, restartPreserved true, two ownerKeyboardConfirmed true, immutableReadback and sidecarsAbsentBeforeAndAfter true in both. No automatic replay on STOP. No private raw logs, installs, release or broader authority. Original build handoff historical at 99da3925f9fed4b8d2f2389d6fe1f9135f581d54.
