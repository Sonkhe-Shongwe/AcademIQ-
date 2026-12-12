# P2-M05 | EV-0209 fixed portable verification handoff

Under ADR-024 only. Original FX-09/P2-C03 portable+target requirement unchanged. No native or installed route authorized by this handoff. Source parent e23b7a5c07cf3eeabf99b459ad28f5ebcc775306, exact containing EV-0209 revision, 67 pins and existing private WSL tooling. One-use m209 then b209 only after receipt review. m204/b204 consumed; no replay.

| Group | Suites | Checks |
| --- | ---: | ---: |
| Core/recovery | 21 | 300 |
| HTTP | 6 | 110 |
| Browser | 6 | 80 |
| Total executable | 33 | 490 |

39 new and 451 affected checks; 14 earlier self-contained dependency policy checks retained at identical three dependency/test pins (EV-0206, EV-0204). Combined coverage inventory 504, but only 490 scheduled for execution, no duplicate credit. Separate smoke tests. Existing bounded runtime and fail-closed result reconciliation. UTC date fixture freezes date selection and stops if runtime crosses midnight. No product source changes.

## Owner action: core/HTTP only

Administrator PowerShell, existing primary clone. Substitute exact verified EV-0209 containing commit for REVISION. Do not checkout/reset.

```powershell
$rev = 'REVISION'
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$dir = Join-Path (Get-Location) '.academiq-local\diagnostics'
New-Item -ItemType Directory -Force $dir | Out-Null
$runner = Join-Path $dir 'p2_m05_handoff.py'
if (Test-Path $runner) { throw 'RUNNER_EXISTS' }
python -c "import subprocess,sys; from pathlib import Path; b=subprocess.check_output(['git','show',sys.argv[1]+':tools/diagnostics/p2_m05_handoff.py']); p=Path(sys.argv[2]); f=p.open('xb'); f.write(b); f.close()" $rev $runner
if ($LASTEXITCODE -ne 0) { throw 'STAGING_FAILED' }
python -I -S -B $runner core-http $rev
```

Expected COMPLETE 410/410, 27 suites, 67 pins. Report public JSON or screenshot; preserve any stop and no automatic retry. Browser b209 expected 80/80 across 6 suites; not yet admitted. No global install, CI, private transfer, release or native expansion. Runner uses previously proven M04 primitives; new runner and Python test source not compiled/executed in connector. Local unpublished work unknown. R0.

After portable result, independently reconcile FX-09 target route and obtain applicable bounded authority if required; ADR-031 FX-06 grant consumed. No target pass inferred from WSL/browser.
