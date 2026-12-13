# EV-0409 | Inspect existing recovery outcome (read-only)

EV-0408 prior invocation outcome UNKNOWN. Latest repeat was refused at existing start marker. Do not delete markers or execute any prior launcher. Run this inspection only from primary clone Administrator PowerShell. No tests, cleanup, installs or native effects. Return JSON (including missing or incomplete evidence). Original handoff retained at [EV-0408](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/65559aa821adc7033e27910ce4d1dffa03abb8a0/docs/implementation/P4_V16_PLATFORM_VERIFICATION_HANDOFF.md).

```powershell
$ErrorActionPreference = 'Stop'
git -c http.version=HTTP/1.1 fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$p = 'research/probes/p4_v16_platform_recovery/inspect.ps1'
$rev = git log -1 --format=%H origin/main -- $p
if ($LASTEXITCODE -ne 0 -or $rev -notmatch '^[0-9a-f]{40}$') { throw 'REVISION_UNAVAILABLE' }
$ref = $rev + ':' + $p
$pin = git rev-parse $ref
if ($LASTEXITCODE -ne 0 -or $pin -cne '3a6db1232bc3dee9fc29983625f50d2bc6b4cafd') { throw 'INSPECTOR_PIN' }
$source = git show $ref
if ($LASTEXITCODE -ne 0) { throw 'INSPECTOR_READ' }
& ([scriptblock]::Create(($source -join [char]10)))
```
