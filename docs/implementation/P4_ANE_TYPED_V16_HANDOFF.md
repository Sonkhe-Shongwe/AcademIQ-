# EV-0401 | Affected typed v16 verification

PREPARED not ISSUED. Existing ADR-024/050 no-effect synthetic scope. Run once from the primary clone in 64-bit Administrator Windows PowerShell. Existing private Ubuntu-24.04 runtime, no installs, new dependencies, native compile, Windows presentation, CI, settings, production or checkout mutation. Preserve STOP or missing receipt; do not replay. Expected six PASS suites, 22 checks, outer exit 0, nativeFixturePassed false. No actual Windows acceptance credit.

```powershell
$ErrorActionPreference = 'Stop'
git -c http.version=HTTP/1.1 fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$p = 'research/probes/p4_ane_typed_v16/launch.ps1'
$rev = git log -1 --format=%H origin/main -- $p
if ($LASTEXITCODE -ne 0 -or $rev -notmatch '^[0-9a-f]{40}$') { throw 'REVISION_UNAVAILABLE' }
$ref = "${rev}:$p"
$pin = git rev-parse $ref
if ($LASTEXITCODE -ne 0 -or $pin -cne 'f33e61ef63612718572df6448c6e09e6b99d6cb7') { throw 'LAUNCHER_PIN' }
$source = git show $ref
if ($LASTEXITCODE -ne 0) { throw 'LAUNCHER_READ' }
& ([scriptblock]::Create(($source -join "`n")))
```

Return terminal JSON. Launcher verifies exact parent, runner blob, archive trees, existing runtime and exclusive attempt. Existing source and raw evidence preserved. [Live state](../../CONTINUATION_STATE.json) governs.
