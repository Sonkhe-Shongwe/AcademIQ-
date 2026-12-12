# P2 native | EV-0222 one reopen only

Prior OPEN, STATUS and EXIT markers confirmed; missing extra status refresh. First window retained. No new fixture or build. Administrator PowerShell in primary clone; substitute exact containing revision.

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$runner = Join-Path (Get-Location) '.academiq-local\diagnostics\p2_target_reopen_only.py'
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':research/probes/p2_native/finish_reopen_only.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner --revision $rev
```

One window only. Press Enter on focused Refresh overview (orange outline), verify groups with keyboard, return to Refresh and press Enter; after verified private store status, Alt+F4. Expected P2_TARGET_KEYBOARD_RESULT COMPLETE, firstWindowRetained true, restartPreserved true, ownerObservationPending true. Confirm actual keyboard observations separately. Preserve STOP. No new installations, rebuild or full replay. [EV-0222](../evidence/2026-12-12-EV-0222-p2-reopen-refresh-handoff.md).
