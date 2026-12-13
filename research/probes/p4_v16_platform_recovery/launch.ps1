$ErrorActionPreference = 'Stop'
if ($PSVersionTable.PSEdition -ne 'Desktop' -or -not [Environment]::Is64BitProcess -or -not ([Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'ADMIN_WINDOWS_POWERSHELL_X64_REQUIRED' }
$root = git rev-parse --show-toplevel
if ($LASTEXITCODE -ne 0 -or -not $root) { throw 'PRIMARY_CLONE_REQUIRED' }
$origin = git -C $root remote get-url origin
if ($LASTEXITCODE -ne 0 -or $origin -notin @('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git')) { throw 'REPOSITORY_MISMATCH' }
$local = Join-Path $root '.academiq-local'
$i = [IO.DirectoryInfo]::new($local)
while ($null -ne $i) { if (-not $i.Exists -or ($i.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'UNSAFE_CUSTODY' }; $i = $i.Parent }
git -C $root -c http.version=HTTP/1.1 fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$runnerPath = 'research/probes/p4_v16_platform_recovery/run.py'
$rev = git -C $root log -1 --format=%H origin/main -- $runnerPath
if ($LASTEXITCODE -ne 0 -or $rev -notmatch '^[0-9a-f]{40}$') { throw 'REVISION_UNAVAILABLE' }
$parent = git -C $root rev-parse "$rev^"
if ($LASTEXITCODE -ne 0 -or $parent -cne '0f79e1e51a0ecd1fd7f4554738c311ed29671e1c') { throw 'REVISION_MISMATCH' }
$pin = git -C $root rev-parse "${rev}:$runnerPath"
if ($LASTEXITCODE -ne 0 -or $pin -cne '6bd42316a50399f132f1f7a3deecb0b9867f81ba') { throw 'RUNNER_PIN' }
$work = Join-Path $local 'p4-ane-0407'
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
$paths = @('src/portable/core','src/portable/workspace','docs/implementation/A5_REQUEST_SCHEMAS.json','src/native/p0_store/src/ane_journal_schema.sql','tests/portable/ane_platform_workspace_http.test.cjs','tests/portable/ane_typed_workspace_http.test.cjs','tests/portable/ane_presentation_workspace_http.test.cjs','tests/portable/ane_workspace_http.test.cjs','tests/portable/custom_delivery_http.test.cjs','tests/portable/custom_windows_http.test.cjs','tests/portable/custom_reusable_http.test.cjs','tests/portable/session_reminder_activation.test.cjs','tests/portable/session_reminder_custody.test.cjs','tests/portable/storage_guards.test.cjs','tests/portable/file_custody.test.cjs','tests/portable/private_backup.test.cjs','tests/portable/restore_staging.test.cjs','tests/portable/academic_activation.test.cjs','tests/portable/reminder_workspace_fixture.cjs','tests/portable/custom_windows_fixture.cjs','tests/portable/ane_owned_journal_worker.fixture.cjs',$runnerPath)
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
