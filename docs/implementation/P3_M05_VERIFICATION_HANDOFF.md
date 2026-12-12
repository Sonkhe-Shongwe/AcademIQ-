# P3-M05 | EV-0259 browser-only corrected handoff

m256 COMPLETE 462/462 retained; b256 consumed, eight diagnostic PASS lines and failed broad missed-state selector, no formal browser credit. [EV-0259](../evidence/2026-12-12-EV-0259-p3-m05-browser-selector-correction.md): isolated actual Chromium reproduces 3 erroneous matches versus 1 corrected. Only browser fixture changed among 105 pins. b259 browser-only reconciles prior m256 and b256 receipts read-only, executes 93 browser checks across seven suites. No replay of either prior attempt, no product change.

Administrator PowerShell in existing primary clone, exact containing EV-0259 revision from response:

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
$runner = Join-Path $dir 'p3_m05_browser_resume.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':tools/diagnostics/p3_m05_browser_resume.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner browser $rev
```

Expected COMPLETE 93/93; clipboard `Get-Content -Raw .academiq-local\diagnostics\b259\result.json | Set-Clipboard`. Preserve stops, no blind replay. Runner/full fixture runtime pending; no preference schema or authority change. R0.
