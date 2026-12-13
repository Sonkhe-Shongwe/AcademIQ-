# EV-0369 | ANE reusable presentation verification

PREPARED, not issued. One no-effect batch in existing private Ubuntu-24.04 runtime under ADR-024/050. Four suites, 33 checks: wire 13, lifecycle 13, new actual v16 HTTP 3, retained ANE HTTP 4. No Windows helper compilation, process launch, desktop effects, native SDK, installs, startup or settings changes. Real presentation candidate remains held. No manual UI observation. Do not replay consumed earlier batches. Run once from designated primary clone in Administrator Windows PowerShell; no checkout changes. Return existing terminal JSON, including STOP; do not rerun on interruption.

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
$runnerPath = 'research/probes/p4_ane_presentation/run.py'
$rev = git -C $root log -1 --format=%H origin/main -- $runnerPath
if ($LASTEXITCODE -ne 0 -or $rev -notmatch '^[0-9a-f]{40}$') { throw 'REVISION_UNAVAILABLE' }
$parent = git -C $root rev-parse "$rev^"
if ($LASTEXITCODE -ne 0 -or $parent -cne '8ec5afa209a37eaaa74c652ea153f3ee7209e329') { throw 'REVISION_MISMATCH' }
$pin = git -C $root rev-parse "${rev}:$runnerPath"
if ($LASTEXITCODE -ne 0 -or $pin -cne '1230293ee4b2596d11bfbd0ca41a76a3a3c05ebb') { throw 'RUNNER_PIN' }
$work = Join-Path $local 'p4-ane-0369'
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
$paths = @('src/portable/core','src/portable/workspace','docs/implementation/A5_REQUEST_SCHEMAS.json','tests/portable/ane_wire_presenter.test.cjs','tests/portable/ane_presentation_host.test.cjs','tests/portable/ane_presentation_workspace_http.test.cjs','tests/portable/ane_workspace_http.test.cjs',$runnerPath)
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

Expected COMPLETE, four suites PASS 33/33, outer exit 0, nativeFixturePassed false. If STOP, preserve receipt and diagnose first failure. Actual target effects require separate applicable authority. [Live state](../../CONTINUATION_STATE.json) controls next action.
