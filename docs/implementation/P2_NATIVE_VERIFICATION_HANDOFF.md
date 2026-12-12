# P2 native | EV-0218 noninteractive keyboard recovery

[EV-0218](../evidence/2026-12-12-EV-0218-p2-keyboard-input-recovery.md): EV-0217 readiness prompt interrupted before launch; retain original files. No rebuild. Existing 13 native tests and 39 source pins retained. Use Administrator PowerShell in primary clone, old affected terminal/process closed. Exact containing commit for REVISION.

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
$runner = Join-Path $dir 'p2_target_keyboard_v2.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':research/probes/p2_native/finish_keyboard_noninteractive.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner --revision $rev
```

No YES/NO terminal input. First window opens automatically after reconciliation. Use Tab/Shift+Tab, Enter for four groups and Refresh overview. Verify counts 1/1/2/2, history 1, Future before Later, Unknown assessment official Unknown, past personal target and PENDING status; completed task absent. Close Alt+F4 after successful refresh. Second opens automatically on successful readback; repeat. Report result and whether both windows actually met all keyboard observations; no inferred or automatic owner confirmation. Expected P2_TARGET_KEYBOARD_RESULT COMPLETE, restartPreserved true, ownerObservationPending true, both immutable readbacks and sidecars absent. If STOP report; no automatic replay, repair, deletion, install or rebuild. If prior process remains or old fixture is not empty, preflight stops before launch. R0, ADR-032 bounded, no broader authority.
