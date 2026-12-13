# EV-0366 | ANE integration verification handoff

PREPARED, not issued. One no-effect batch under ADR-024 and ADR-050, using the existing private Ubuntu-24.04 runtime and Node/SQLite pins. No new installs, network services, Windows effects, production data or settings changes. No manual browser interaction. Four new actual v16/HTTP ANE journeys and 23 affected regression assertions (27 total); exact 20/20 Node policy suite already passed agent-local, not replayed. Preserve existing profiles, journals and original FX-14/15. No acceptance credit from simulated delivery.

Run only from the designated primary clone in Administrator Windows PowerShell, once. Fetch without merge/checkout; pinned archive and runner; fresh ignored Windows and existing private WSL custody. Runner is adapted from consumed EV-0328 with changed source pins, suite selection and fresh attempt ID; do not replay EV-0328. Return compact receipt/exit, even on STOP; do not rerun if interrupted or missing receipt.

```powershell
$ErrorActionPreference = 'Stop'
if ($PSVersionTable.PSEdition -ne 'Desktop' -or -not [Environment]::Is64BitProcess -or -not ([Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'ADMIN_WINDOWS_POWERSHELL_X64_REQUIRED' }
$root = git rev-parse --show-toplevel
if ($LASTEXITCODE -ne 0 -or -not $root) { throw 'PRIMARY_CLONE_REQUIRED' }
$origin = git -C $root remote get-url origin
if ($LASTEXITCODE -ne 0 -or $origin -notin @('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git')) { throw 'REPOSITORY_MISMATCH' }
$local = Join-Path $root '.academiq-local'
$i = [IO.DirectoryInfo]::new($local)
while ($null -ne $i) { if (-not $i.Exists -or ($i.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'UNSAFE_CUSTODY' }; $i = $i.Parent }
git -C $root fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$runnerPath = 'research/probes/p4_ane_integration/run.py'
$rev = git -C $root log -1 --format=%H origin/main -- $runnerPath
if ($LASTEXITCODE -ne 0 -or $rev -notmatch '^[0-9a-f]{40}$') { throw 'REVISION_UNAVAILABLE' }
$parent = git -C $root rev-parse "$rev^"
if ($LASTEXITCODE -ne 0 -or $parent -cne '9e6c867b15e55a4e572ec06ad4c1d9c615c483d5') { throw 'REVISION_MISMATCH' }
$pin = git -C $root rev-parse "${rev}:$runnerPath"
if ($LASTEXITCODE -ne 0 -or $pin -cne '33de5b1b5530421b5fea563ae7f39620c6b358a1') { throw 'RUNNER_PIN' }
$work = Join-Path $local 'p4-ane-0366'
try { [void][IO.File]::GetAttributes($work); throw 'ATTEMPT_EXISTS' } catch [IO.FileNotFoundException] {}
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
$acl = [Security.AccessControl.DirectorySecurity]::new()
$acl.SetAccessRuleProtection($true,$false)
$acl.SetOwner($sid)
foreach ($id in @($sid.Value,'S-1-5-18','S-1-5-32-544')) {
    $rule = [Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new($id),'FullControl','ContainerInherit,ObjectInherit','None','Allow')
    $acl.AddAccessRule($rule)
}
[void][IO.Directory]::CreateDirectory($work,$acl)
if (-not (Get-Acl -LiteralPath $work).AreAccessRulesProtected) { throw 'ATTEMPT_ACL' }
$archive = Join-Path $work 'source.zip'
$runner = Join-Path $work 'run.py'
$paths = @('src/portable/core','src/portable/workspace','docs/implementation/A5_REQUEST_SCHEMAS.json','tests/portable/ane_workspace_http.test.cjs','tests/portable/custom_delivery_http.test.cjs','tests/portable/custom_delivery_ui.test.cjs','tests/portable/integrated_workspace_http.test.cjs','tests/portable/reminder_workspace_fixture.cjs','tests/portable/custom_windows_fixture.cjs','tests/portable/custom_windows_http.test.cjs','tests/portable/custom_reusable_http.test.cjs',$runnerPath)
git -C $root archive --format=zip "--output=$archive" $rev -- @paths
if ($LASTEXITCODE -ne 0) { throw 'ARCHIVE_FAILED' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($archive)
try { [IO.Compression.ZipFileExtensions]::ExtractToFile($zip.GetEntry($runnerPath),$runner,$false) } finally { $zip.Dispose() }
$actual = git -C $root hash-object --no-filters $runner
if ($LASTEXITCODE -ne 0 -or $actual -cne $pin) { throw 'RUNNER_PIN' }
function Convert-AnePath([string]$p) {
    $u = wsl.exe -d Ubuntu-24.04 --exec wslpath -a -u $p
    if ($LASTEXITCODE -ne 0 -or $u -isnot [string] -or -not $u.StartsWith('/')) { throw 'WSL_PATH' }
    $back = wsl.exe -d Ubuntu-24.04 --exec wslpath -w $u
    if ($LASTEXITCODE -ne 0 -or $back -ine $p) { throw 'WSL_PATH_ROUNDTRIP' }
    wsl.exe -d Ubuntu-24.04 --exec test -f $u
    if ($LASTEXITCODE -ne 0) { throw 'WSL_FILE_MISSING' }
    return $u
}
$a = Convert-AnePath $archive
$b = Convert-AnePath $runner
$result = wsl.exe -d Ubuntu-24.04 --exec python3 -S -B $b $a $rev
$exitCode = $LASTEXITCODE
[void]($result | ConvertFrom-Json)
$receipt = [ordered]@{exitCode=$exitCode;result=($result | ConvertFrom-Json)}
$json = $receipt | ConvertTo-Json -Depth 8 -Compress
[IO.File]::WriteAllText((Join-Path $work 'receipt.json'),$json,[Text.Encoding]::UTF8)
$json
$json | Set-Clipboard
```

Expected COMPLETE with all six suites PASS (4+10+4+1+5+3=27), exitCode 0, nativeFixturePassed false. On STOP preserve actual receipt and diagnose the first failure. Actual desktop/ordinary-user delivery remains separate. Live [state](../../CONTINUATION_STATE.json) controls admission, [ANE architecture](P4_ANE_ARCHITECTURE_CURRENT.md) controls direction.
