# EV-0414 | Affected platform background and host regression

PREPARED not ISSUED. Run once from primary clone in Administrator Windows PowerShell, using the existing private Ubuntu-24.04 Node runtime. No native build, notification effects, dependency acquisition, installs, settings, CI or production. Nine suites, 31 expected checks, including one new platform background case; unaffected storage suites excluded. Preserve STOP or missing receipt; do not replay or delete existing attempts. Windows path conversion performed inside WSL. Raw logs retained in private workspace.

```powershell
$ErrorActionPreference = 'Stop'
git -c http.version=HTTP/1.1 fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$p = 'research/probes/p4_ane_full_platform/launch.ps1'
$rev = git log -1 --format=%H origin/main -- $p
if ($LASTEXITCODE -ne 0 -or $rev -notmatch '^[0-9a-f]{40}$') { throw 'REVISION_UNAVAILABLE' }
$ref = $rev + ':' + $p
$pin = git rev-parse $ref
if ($LASTEXITCODE -ne 0 -or $pin -cne '50b62473d966d5cba476b75f79e10a2efd15d439') { throw 'LAUNCHER_PIN' }
$source = git show $ref
if ($LASTEXITCODE -ne 0) { throw 'LAUNCHER_READ' }
& ([scriptblock]::Create(($source -join [char]10)))
```

Return terminal JSON. Expected COMPLETE with nine PASS suites, 31 checks total, nativeFixturePassed false. This does not establish native acceptance. [Evidence](../evidence/2026-12-14-EV-0414-platform-background-acceptance-scenario.md).
