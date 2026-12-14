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
$runnerPath = 'research/probes/p4_ane_full_platform/run.py'
$rev = git -C $root log -1 --format=%H origin/main -- $runnerPath
if ($LASTEXITCODE -ne 0 -or $rev -notmatch '^[0-9a-f]{40}$') { throw 'REVISION_UNAVAILABLE' }
$parent = git -C $root rev-parse "$rev^"
if ($LASTEXITCODE -ne 0 -or $parent -cne 'f0b006a94dde039f029e658ad0009ac9bd9e4db5') { throw 'REVISION_MISMATCH' }
$pin = git -C $root rev-parse "${rev}:$runnerPath"
if ($LASTEXITCODE -ne 0 -or $pin -cne '315f668d31dc7d01a64a182aeb6803e305dfe325') { throw 'RUNNER_PIN' }
$work = Join-Path $local 'p4-ane-0414'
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
$paths = @('src/portable/core','src/portable/workspace','docs/implementation/A5_REQUEST_SCHEMAS.json','src/native/p0_store/src/ane_journal_schema.sql','tests/portable/ane_platform_workspace_http.test.cjs','tests/portable/ane_background_workspace_http.test.cjs','tests/portable/ane_desktop_profile_http.test.cjs','tests/portable/ane_typed_workspace_http.test.cjs','tests/portable/ane_presentation_workspace_http.test.cjs','tests/portable/ane_workspace_http.test.cjs','tests/portable/custom_delivery_http.test.cjs','tests/portable/custom_windows_http.test.cjs','tests/portable/custom_reusable_http.test.cjs','tests/portable/reminder_workspace_fixture.cjs','tests/portable/custom_windows_fixture.cjs','tests/portable/ane_owned_journal_worker.fixture.cjs','research/probes/p4_ane_full_platform/scenario.cjs',$runnerPath)
git -C $root archive --format=zip "--output=$archive" $rev -- @paths
if ($LASTEXITCODE -ne 0) { throw 'ARCHIVE_FAILED' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($archive)
try { [IO.Compression.ZipFileExtensions]::ExtractToFile($zip.GetEntry($runnerPath),$runner,$false) } finally { $zip.Dispose() }
$actual = git -C $root hash-object --no-filters $runner
if ($LASTEXITCODE -ne 0 -or $actual -cne $pin) { throw 'RUNNER_PIN' }
$payload = [Convert]::ToBase64String([IO.File]::ReadAllBytes($runner))
$a = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([IO.Path]::GetFullPath($archive)))
$code = "import base64;RUNNER_BYTES=base64.b64decode('$payload');exec(compile(RUNNER_BYTES,'<pinned-runner>','exec'))"
$rows = @(wsl.exe -d Ubuntu-24.04 --exec python3 -S -B -c $code $a $rev)
$exitCode = $LASTEXITCODE
[IO.File]::WriteAllLines((Join-Path $work 'terminal.stdout'),[string[]]$rows)
$lines = @($rows | Where-Object { $_ -is [string] -and $_.StartsWith('{"status":') })
if ($lines.Count -ne 1) { throw 'RECEIPT_MISSING_NO_REPLAY' }
$result = $lines[0] | ConvertFrom-Json
if ($result.status -notin @('COMPLETE','STOP') -or ($exitCode -eq 0) -ne ($result.status -eq 'COMPLETE')) { throw 'RECEIPT_INVALID' }
$receipt = [ordered]@{exitCode=$exitCode;result=$result}
$json = $receipt | ConvertTo-Json -Depth 8 -Compress
$f = [IO.File]::Open((Join-Path $work 'receipt.json'),[IO.FileMode]::CreateNew)
try { $bytes = [Text.Encoding]::UTF8.GetBytes($json); $f.Write($bytes,0,$bytes.Length); $f.Flush($true) } finally { $f.Dispose() }
$json
