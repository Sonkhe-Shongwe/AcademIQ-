# EV-0408 | Guarded resume of unstarted recovery

Original EV-0407 launcher stopped at WSL_PATH before Python. Do not replay original launcher or remove the existing private attempt. New bridge reuses its exact archive and runner, confirms no prior Linux attempt, and invokes recovery only after verified path and source checks. PREPARED not ISSUED; existing ADR-024/050 synthetic no-effect scope. Run once from primary clone in Administrator Windows PowerShell. No installations, Windows notification effects or cleanup. STOP/missing receipt requires reconciliation.

```powershell
$ErrorActionPreference = 'Stop'
git -c http.version=HTTP/1.1 fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$p = 'research/probes/p4_v16_platform_recovery/resume.ps1'
$rev = git log -1 --format=%H origin/main -- $p
if ($LASTEXITCODE -ne 0 -or $rev -notmatch '^[0-9a-f]{40}$') { throw 'REVISION_UNAVAILABLE' }
$ref = $rev + ':' + $p
$pin = git rev-parse $ref
if ($LASTEXITCODE -ne 0 -or $pin -cne '80493a55888db9595dd7e97274a6088575ea8e03') { throw 'LAUNCHER_PIN' }
$source = git show $ref
if ($LASTEXITCODE -ne 0) { throw 'LAUNCHER_READ' }
& ([scriptblock]::Create(($source -join [char]10)))
```

Expected stage RECOVERY_RETURNED with result COMPLETE, 45 retained, 107 new, 152 total, nativeFixturePassed false. Return terminal JSON. Original [handoff](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/37730c73c216005c43963d673fd7f35d76e69506/docs/implementation/P4_V16_PLATFORM_VERIFICATION_HANDOFF.md) retained; [EV-0408](../evidence/2026-12-13-EV-0408-wsl-path-bridge-recovery.md).
