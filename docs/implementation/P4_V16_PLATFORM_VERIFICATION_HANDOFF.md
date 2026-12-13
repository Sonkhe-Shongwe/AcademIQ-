# EV-0407 | Resume affected v16 regression without replay

Original EV-0406 STOP is consumed, no rerun. Eight PASS suites (35 checks) and custody script exit 0/one TAP file pass. Corrected count 152. Recovery validates original private logs and exact custody markers to retain 45 checks, then runs only five unexecuted suites (107 checks). PREPARED not ISSUED; existing ADR-024/050 synthetic no-effect scope. Run once from primary clone in Administrator Windows PowerShell. No installs, native compile, Windows notification effects, CI or source checkout mutation. Preserve STOP or absent receipt, no replay.

```powershell
$ErrorActionPreference = 'Stop'
git -c http.version=HTTP/1.1 fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$p = 'research/probes/p4_v16_platform_recovery/launch.ps1'
$rev = git log -1 --format=%H origin/main -- $p
if ($LASTEXITCODE -ne 0 -or $rev -notmatch '^[0-9a-f]{40}$') { throw 'REVISION_UNAVAILABLE' }
$ref = "${rev}:$p"
$pin = git rev-parse $ref
if ($LASTEXITCODE -ne 0 -or $pin -cne 'a70541cfdcf9a65a95eb8d84a42147c45191717a') { throw 'LAUNCHER_PIN' }
$source = git show $ref
if ($LASTEXITCODE -ne 0) { throw 'LAUNCHER_READ' }
& ([scriptblock]::Create(($source -join "`n")))
```

Expected COMPLETE, retainedChecks 45, newChecks 107, totalChecks 152, nativeFixturePassed false. Return terminal JSON. Original [handoff](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0f79e1e51a0ecd1fd7f4554738c311ed29671e1c/docs/implementation/P4_V16_PLATFORM_VERIFICATION_HANDOFF.md) and raw logs retained. [EV-0407](../evidence/2026-12-13-EV-0407-v16-regression-count-reconciliation.md).
