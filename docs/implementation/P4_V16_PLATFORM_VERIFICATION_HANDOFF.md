# EV-0406 | Scoped v16 and affected regression verification

PREPARED not ISSUED. Existing ADR-024/050 synthetic no-effect scope. Run once from the primary clone in 64-bit Administrator Windows PowerShell, using the existing private Ubuntu-24.04 environment. No installs, native compile, Windows presentation effects, CI, settings or production changes. Expected 14 PASS suites and 156 checks (four new, 152 affected regression); nativeFixturePassed false. Preserve STOP or missing receipt; do not replay.

```powershell
$ErrorActionPreference = 'Stop'
git -c http.version=HTTP/1.1 fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$p = 'research/probes/p4_v16_platform/launch.ps1'
$rev = git log -1 --format=%H origin/main -- $p
if ($LASTEXITCODE -ne 0 -or $rev -notmatch '^[0-9a-f]{40}$') { throw 'REVISION_UNAVAILABLE' }
$ref = "${rev}:$p"
$pin = git rev-parse $ref
if ($LASTEXITCODE -ne 0 -or $pin -cne '46d563257104229c79f60cbce7afefbdb57596b6') { throw 'LAUNCHER_PIN' }
$source = git show $ref
if ($LASTEXITCODE -ne 0) { throw 'LAUNCHER_READ' }
& ([scriptblock]::Create(($source -join "`n")))
```

Return terminal JSON. Private raw evidence retained; no native acceptance credit. [Live state](../../CONTINUATION_STATE.json) governs.
