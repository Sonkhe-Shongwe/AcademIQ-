# EV-0387 | ANE-08 bounded tray verification (ADR-055)

**APPROVED, PREPARED, not ISSUED.** Exact EV-0386 source 2b9702de60aea941c686ece7cd6e75b2b24ca2f3; [proposal](P4_ANE_TRAY_TARGET_PROPOSAL_CURRENT.md), [decision](../ENGINEERING_DECISIONS_CURRENT.md#adr-055--bounded-ane-08-tray-verification-adopted-2026-12-13). Execute once only in 64-bit Administrator Windows PowerShell from the primary clone. Use the [launcher](../../research/probes/p4_ane_tray/launch.ps1) from this admitted checkpoint; no reset, merge, checkout, installation or new dependencies. Preserve prior local artifacts and unpublished work. The single local launch is required for actual desktop/WSL access and human perception.

When the synthetic verification window opens, close it with X to hide, dismiss popup 1, reopen via the AcademIQ tray icon/menu, close again, dismiss popup 2, choose Exit AcademIQ from the tray menu. Icon may be in tray overflow. Answer three observation questions truthfully. No settings changes. Return the final JSON (copied to clipboard). On STOP or missing result, preserve attempt and report exact output; no replay. Expected 38/38 affected gate, target TARGET_COMPLETE, clean resource/settlement proof, two personally observed popups, tray icon and reopening confirmed. ANE-08 credit only after reconciliation. Elevated synthetic verification is not ordinary-user or full P4 proof.

```powershell
& {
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
$runnerPath = 'research/probes/p4_ane_tray/run.py'
$rev = '2b9702de60aea941c686ece7cd6e75b2b24ca2f3'
if ($LASTEXITCODE -ne 0 -or $rev -notmatch '^[0-9a-f]{40}$') { throw 'REVISION_UNAVAILABLE' }
$parent = git -C $root rev-parse "$rev^"
if ($LASTEXITCODE -ne 0 -or $parent -cne '17f0137fb3835012c4e83d8d5d6ad9b05e979aac') { throw 'REVISION_MISMATCH' }
$pin = git -C $root rev-parse "${rev}:$runnerPath"
if ($LASTEXITCODE -ne 0 -or $pin -cne '6ca33500a3cc5947766cce2ae4f76f2240d8eba3') { throw 'RUNNER_PIN' }
$work = Join-Path $local 'p4-ane-0386'
if (Test-Path -LiteralPath $work) { throw 'ATTEMPT_EXISTS_NO_REPLAY' }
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
$paths = @('src/portable/core','src/portable/workspace','docs/implementation/A5_REQUEST_SCHEMAS.json','tests/portable/ane_tray_transport.test.cjs','tests/portable/ane_background_session.test.cjs','tests/portable/ane_background_workspace_http.test.cjs','tests/portable/ane_presentation_workspace_http.test.cjs','tests/portable/ane_workspace_http.test.cjs','tests/portable/ane_desktop_profile_http.test.cjs','tests/portable/custom_windows_fixture.cjs','research/probes/p4_ane_tray/prepare.ps1','research/probes/p4_ane_tray/target.cjs','research/probes/p4_ane_startup_recovery/readiness.cjs','src/native/ane_presenter/Popup.cs','src/native/ane_presenter/Supervisor.cs','src/native/ane_presenter/TraySurface.cs','src/native/ane_presenter/TrayMailbox.cs',$runnerPath)
git -C $root archive --format=zip "--output=$archive" $rev -- @paths
if ($LASTEXITCODE -ne 0) { throw 'ARCHIVE_FAILED' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($archive)
try {
 [IO.Compression.ZipFileExtensions]::ExtractToFile($zip.GetEntry($runnerPath),$runner,$false)
 foreach ($n in @('src/native/ane_presenter/Popup.cs','src/native/ane_presenter/Supervisor.cs','src/native/ane_presenter/TraySurface.cs','src/native/ane_presenter/TrayMailbox.cs','research/probes/p4_ane_tray/prepare.ps1')) {
  $dest = Join-Path $work ($n.Replace('/','\'))
  [void][IO.Directory]::CreateDirectory((Split-Path -Parent $dest))
  [IO.Compression.ZipFileExtensions]::ExtractToFile($zip.GetEntry($n),$dest,$false)
 }
} finally { $zip.Dispose() }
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
$winPs = Convert-AnePath (Join-Path $env:windir 'System32\WindowsPowerShell\v1.0\powershell.exe')
# Parse the exact Python runner without executing it, then enter the one approved attempt.
wsl.exe -d Ubuntu-24.04 --exec python3 -S -B -c "import sys; compile(open(sys.argv[1],'rb').read(),sys.argv[1],'exec')" $b
if ($LASTEXITCODE -ne 0) { throw 'RUNNER_SYNTAX' }
$start = [ordered]@{operation='EV-0387-ANE08';revision=$rev;status='INVOCATION_BOUNDARY';utc=[DateTime]::UtcNow.ToString('o')}
$sf = [IO.File]::Open((Join-Path $work 'invocation.json'),[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::Read)
try { $bytes=[Text.Encoding]::UTF8.GetBytes(($start|ConvertTo-Json -Compress));$sf.Write($bytes,0,$bytes.Length);$sf.Flush($true) } finally { $sf.Dispose() }
Write-Host 'After the synthetic AcademIQ window appears: close it (X) to hide; dismiss popup 1; reopen from AcademIQ tray icon/menu; close it again; dismiss popup 2; choose Exit AcademIQ from the tray menu. The icon may be in the tray overflow. No Windows settings changes.'
$result = wsl.exe -d Ubuntu-24.04 --exec python3 -S -B $b $a $rev $winPs
$exitCode = $LASTEXITCODE
[IO.File]::WriteAllText((Join-Path $work 'runner.stdout'),($result -join "`n"),[Text.Encoding]::UTF8)
$parsed = $null
try { $parsed = ($result -join "`n") | ConvertFrom-Json -ErrorAction Stop } catch { throw 'TERMINAL_RECEIPT_UNKNOWN_NO_REPLAY' }
$observed = $null; $tray = $null; $reopen = $null
if ($parsed.status -eq 'COMPLETE') {
 $answer = Read-Host 'How many distinct AcademIQ popups did you personally see? 0, 1, 2 or U'
 if ($answer -in @('0','1','2')) { $observed = [int]$answer }
 $answer = Read-Host 'Did you personally see the AcademIQ tray icon while the window was hidden? Y, N or U'
 if ($answer -in @('Y','N')) { $tray = ($answer -eq 'Y') }
 $answer = Read-Host 'Did the AcademIQ window visibly reopen from the tray menu/icon? Y, N or U'
 if ($answer -in @('Y','N')) { $reopen = ($answer -eq 'Y') }
}
$receipt = [ordered]@{exitCode=$exitCode;result=$parsed;ownerObservedPopupCount=$observed;ownerObservedTrayIcon=$tray;ownerObservedReopen=$reopen}
$json = $receipt | ConvertTo-Json -Depth 10 -Compress
$rf = [IO.File]::Open((Join-Path $work 'receipt.json'),[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::Read)
try { $bytes=[Text.Encoding]::UTF8.GetBytes($json);$rf.Write($bytes,0,$bytes.Length);$rf.Flush($true) } finally { $rf.Dispose() }
$json
$json | Set-Clipboard
}
```
