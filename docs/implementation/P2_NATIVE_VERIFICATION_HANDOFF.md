# P2 native | EV-0220 reconciled keyboard continuation

Prior failure.json is legitimate evidence. Preserve it. New runner checks receipt binding and no old process; no build or input prompts. Administrator PowerShell, primary clone, exact containing revision for REVISION.

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$runner = Join-Path (Get-Location) '.academiq-local\diagnostics\p2_target_keyboard_v3.py'
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':research/probes/p2_native/finish_keyboard_reconciled.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner --revision $rev
```

Two windows automatically in sequence. In each check 1/1/2/2 triage, 1 completed history, Future before Later, unknown official deadline and past personal target with PENDING status, completed task excluded. Tab/Shift+Tab, Enter group navigation and Refresh overview; Alt+F4 after refresh. Report final result plus honest keyboard observations in both windows. On STOP preserve output and files. No acceptance from machine completion alone. [EV-0220](../evidence/2026-12-12-EV-0220-p2-keyboard-reconciled.md).
