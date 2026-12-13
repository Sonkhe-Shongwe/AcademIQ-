# EV-0375 | Corrected compile recovery (ADR-052 adopted)

APPROVED, PREPARED, not issued. Owner adopted exact EV-0374 recovery under ADR-052. Execute once; no replay. The previous EV-0372 batch remains consumed. [Recovery proposal](P4_ANE_TARGET_PROPOSAL_CURRENT.md).

One fresh bounded corrected recovery, under all ADR-051 safeguards, with no replay of EV-0372. Revalidate the prior exact 44/44 gate using original WSL binding, receipt, six suite receipts and log hashes, original Windows archive hash, owner receipt, compile diagnostic and absence of display/compiled artifact; fail closed on mismatch. Reuse unchanged core/workspace/WinForms/supervisor/test pins and existing pinned runtime; no repeated tests if admission passes. Compile isolated presenter once with explicit existing inbox System.Core.dll reference, retain compiler monitor and diagnostic codes, then at most two generic app-owned popups in one interactive session driven by distinct disposable v16 reminders, presentation/closure, mutation fence, restart no replay, exact Windows direct child and bridge exit, owner observation, 350000000-byte ceiling and 500000000-byte reserve, bounded target five minutes. New private attempt directories only; no overwrite or automatic retry. R0, no SDK, new dependencies, installations, settings/UAC/account/startup/task/service changes, production, CI, P5, A7 or release. Original FX-14/15, fully terminated-process and ordinary-user obligations remain open. Explicit owner approval recorded under ADR-052; only this pinned macro is admitted.

Current admitted command. No manual editing; preserves both previous and new attempts.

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
$runnerPath = 'research/probes/p4_ane_recovery/run.py'
$rev = '37c995fb531dc4cdfd6b2cf8096e6f04f10b51ff'
if ($LASTEXITCODE -ne 0 -or $rev -notmatch '^[0-9a-f]{40}$') { throw 'REVISION_UNAVAILABLE' }
$parent = git -C $root rev-parse "$rev^"
if ($LASTEXITCODE -ne 0 -or $parent -cne 'ca2c08f2030da57160f2b3f62a71970a69ce21e3') { throw 'REVISION_MISMATCH' }
$pin = git -C $root rev-parse "${rev}:$runnerPath"
if ($LASTEXITCODE -ne 0 -or $pin -cne '0a962ca7dc5de8a8d2be0d6bbfe1156ebb828160') { throw 'RUNNER_PIN' }
$work = Join-Path $local 'p4-ane-0374'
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
$paths = @('src/portable/core','src/portable/workspace','docs/implementation/A5_REQUEST_SCHEMAS.json','tests/portable/ane_wire_presenter.test.cjs','tests/portable/ane_presentation_host.test.cjs','tests/portable/ane_owned_process_wire.test.cjs','tests/portable/ane_presentation_workspace_http.test.cjs','tests/portable/ane_workspace_http.test.cjs','tests/portable/ane_desktop_profile_http.test.cjs','tests/portable/custom_windows_fixture.cjs','src/native/ane_presenter/Popup.cs','src/native/ane_presenter/Supervisor.cs','research/probes/p4_ane_recovery/prepare.ps1','research/probes/p4_ane_recovery/target.cjs',$runnerPath)
git -C $root archive --format=zip "--output=$archive" $rev -- @paths
if ($LASTEXITCODE -ne 0) { throw 'ARCHIVE_FAILED' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($archive)
try {
 [IO.Compression.ZipFileExtensions]::ExtractToFile($zip.GetEntry($runnerPath),$runner,$false)
 foreach ($n in @('src/native/ane_presenter/Popup.cs','src/native/ane_presenter/Supervisor.cs','research/probes/p4_ane_recovery/prepare.ps1')) {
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
Write-Host 'Watch for two AcademIQ synthetic reminders. Dismiss each if visible; they also close automatically. No settings changes.'
$result = wsl.exe -d Ubuntu-24.04 --exec python3 -S -B $b $a $rev $winPs
$exitCode = $LASTEXITCODE
[void]($result | ConvertFrom-Json)
$parsed = $result | ConvertFrom-Json
$observed = $null
if ($parsed.status -eq 'COMPLETE') {
 $answer = Read-Host 'How many distinct AcademIQ popups did you personally see? Enter 0, 1, 2, or U (uncertain)'
 if ($answer -in @('0','1','2')) { $observed = [int]$answer }
}
$receipt = [ordered]@{exitCode=$exitCode;result=$parsed;ownerObservedPopupCount=$observed}
$json = $receipt | ConvertTo-Json -Depth 8 -Compress
[IO.File]::WriteAllText((Join-Path $work 'receipt.json'),$json,[Text.Encoding]::UTF8)
$json
$json | Set-Clipboard
}
```

Expected COMPLETE with reusedGate.verifiedChecks=44, testsExecutedThisRun=0, TARGET_COMPLETE, two distinct popups, resource and cleanup proof, actual owner-observed count 2. No replay on STOP. [Live state](../../CONTINUATION_STATE.json).
