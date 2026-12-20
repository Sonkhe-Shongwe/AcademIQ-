param(
 [ValidatePattern('^[a-z][a-z0-9-]{2,23}$')][string]$Attempt = ('nwf-' + [Guid]::NewGuid().ToString('N').Substring(0, 10)),
 [ValidatePattern('^[a-z0-9][a-z0-9-]{0,39}$')][Parameter(Mandatory=$true)][string]$BuildId,
 [ValidateSet('Awake','Sleep','Closure','Release')][string]$Mode = 'Awake',
 [switch]$Offline
)
$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
$admin = [Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $admin.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Administrator PowerShell required' }
if (-not (Test-Path -LiteralPath (Join-Path $root 'CONTINUATION_STATE.json'))) { throw 'Run from the AcademIQ primary clone' }
function ConnectedPhysicalAdapters {
 return @(Get-NetAdapter -Physical -ErrorAction Stop | Where-Object Status -eq 'Up').Count
}
if ($Offline -and (ConnectedPhysicalAdapters) -ne 0) { throw 'Disconnect networking before this offline target run.' }
$work = Join-Path $root ".academiq-local\$Attempt"
$release = Join-Path $root ".academiq-local\release-builds\$BuildId"
$app = Join-Path $work 'app'
$exe = Join-Path $app 'AcademIQ.exe'
$userData = Join-Path $work 'u'
$bridge = Join-Path $app 'app\src\portable\packaging\WinRtNotificationBridge.ps1'
$temp = Join-Path $work 'tmp'
$keyName = "AcademIQ-Native-Workflow-$Attempt"
$key = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$keyName"
if ((Test-Path -LiteralPath $work) -or (Test-Path -LiteralPath $key)) { throw 'Fresh scoped namespace required' }
$sha = [Security.Cryptography.SHA256]::Create()
$scopeData = '["' + $userData.ToUpperInvariant().Replace('\','\\') + '"]'
$hash = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($scopeData))).Replace('-','').ToLowerInvariant()
$aumid = 'AcademIQ.PerUser.Workflow.' + $hash.Substring(0,16)
$group = 'aq' + $hash.Substring(0,14)
$notificationName = 'AcademIQ Workflow Test ' + $hash.Substring(0,8)
$null = New-Item -ItemType Directory -Path $work,$temp
$result = [ordered]@{ stage='PREPARED'; administrator=$true; sourceParent=(git rev-parse HEAD); steps=[ordered]@{} }
function Save {
 $result | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $work 'receipt.json') -Encoding UTF8
}
function Check([bool]$passed, [string]$failure) { if (-not $passed) { throw $failure } }
function Start-App($name,$target,$arguments) {
 $cmd = Join-Path $work "$name.cmd"
 $stdout = Join-Path $work "$name.out"
 $stderr = Join-Path $work "$name.err"
 $exitFile = Join-Path $work "$name.exit"
 [IO.File]::WriteAllLines($cmd,@('@echo off','setlocal',('set "TEMP='+$temp+'"'),('set "TMP='+$temp+'"'),('"'+$target+'" '+$arguments+' > "'+$stdout+'" 2> "'+$stderr+'"'),('> "'+$exitFile+'" echo %errorlevel%')),[Text.Encoding]::ASCII)
 $desktop.ShellExecute("$env:SystemRoot\System32\cmd.exe",('/d /c ""'+$cmd+'""'),$work,'open',0)
}
function Wait-App($name,[int]$seconds=30) {
 $until = [DateTimeOffset]::UtcNow.AddSeconds($seconds)
 while ([DateTimeOffset]::UtcNow -lt $until) {
  $file = Join-Path $work "$name.exit"
  if (Test-Path -LiteralPath $file) {
   $value = Get-Content -Raw -LiteralPath $file
   if ($value) { Check ($value.Trim() -eq '0') "$name application exit $($value.Trim())"; return }
  }
  Start-Sleep -Milliseconds 150
 }
 throw "$name did not settle within $seconds seconds"
}
function Processes {
 Get-CimInstance Win32_Process -Filter "Name='AcademIQ.exe' OR Name='node.exe' OR Name='v16_custody_worker.exe'" -OperationTimeoutSec 5 |
  Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($app+'\',[StringComparison]::OrdinalIgnoreCase) }
}
function Stop-Workspace {
 foreach ($process in @(Processes | Sort-Object ProcessId -Descending)) { Stop-Process -Id $process.ProcessId -ErrorAction SilentlyContinue }
 $until = [DateTimeOffset]::UtcNow.AddSeconds(6)
 while (@(Processes).Count -and [DateTimeOffset]::UtcNow -lt $until) { Start-Sleep -Milliseconds 180 }
 Check (@(Processes).Count -eq 0) 'Scoped workspace processes remain'
}
function Open-Workspace($name) {
 Start-App $name $exe ('serve --no-open --dataDir "'+$userData+'"')
 $until = [DateTimeOffset]::UtcNow.AddSeconds(18)
 while ([DateTimeOffset]::UtcNow -lt $until) {
  $line = Get-Content -LiteralPath (Join-Path $work "$name.out") -ErrorAction SilentlyContinue |
    Where-Object { $_ -match '^ACADEMIQ_INSTALLED_URL=http://127\.0\.0\.1:\d+/\?overview=1$' } | Select-Object -First 1
  if ($line) { return $line.Substring('ACADEMIQ_INSTALLED_URL='.Length).Split('/')[0..2] -join '/' }
  Start-Sleep -Milliseconds 120
 }
 throw 'Installed workspace could not serve'
}
function Run-Driver($command,$origin,$extra='') {
 $script = Join-Path $root 'tests\portable\installed_reminder_workflow.cjs'
 $driver = Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList ('"'+$script+'"'),$command,$origin,('"'+(Join-Path $work 'armed.json')+'"'),('"'+$extra+'"') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $work "$command.out") -RedirectStandardError (Join-Path $work "$command.err") -PassThru
 $null = $driver.Handle
 if (-not $driver.WaitForExit(85000)) { Stop-Process -Id $driver.Id; throw "$command driver timeout" }
 if ($driver.ExitCode -ne 0) {
  $details = Get-Content -Raw -LiteralPath (Join-Path $work "$command.err") | Out-String
  throw "$command driver failed: $($details.Trim())"
 }
}
function Read-Bridge($name,$action) {
 $target = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
 Start-App $name $target ('-NoProfile -NonInteractive -File "'+$bridge+'" -Action '+$action+' -Aumid '+$aumid)
 Wait-App $name 16
 return (Get-Content -Raw -LiteralPath (Join-Path $work "$name.out") | ConvertFrom-Json)
}
function At-Due([DateTimeOffset]$Due, [int]$Seconds = 5) {
 $until = $Due.AddSeconds($Seconds)
 Check (($until - [DateTimeOffset]::UtcNow).TotalSeconds -lt 60) 'Native wait exceeded scope'
 while ([DateTimeOffset]::UtcNow -lt $until) { Start-Sleep -Milliseconds 240 }
}
function Start-ResourceSample {
 $launcher = @(Processes | Where-Object Name -eq 'AcademIQ.exe')
 Check ($launcher.Count -eq 1) 'Expected one scoped installed launcher for the resource sample'
 $script = Join-Path $root 'src\portable\core\win_mem_sampler.py'
 $sampler = Start-Process -FilePath (Get-Command python.exe).Source -ArgumentList '-B',('"'+$script+'"'),'--root',$launcher[0].ProcessId,'--interval-ms','25','--stream' -WindowStyle Hidden -RedirectStandardOutput (Join-Path $work 'resources.jsonl') -RedirectStandardError (Join-Path $work 'resources-sampler.err') -PassThru
 $null = $sampler.Handle
 return $sampler
}
function Read-ResourceSample {
 return Get-Content -LiteralPath (Join-Path $work 'resources.jsonl') | Where-Object { $_ } | ForEach-Object { $_ | ConvertFrom-Json }
}
try {
 Save
 $shell = New-Object -ComObject Shell.Application
 $location=0; $rootLocation=0; $hwnd=0
 $desktop = $shell.Windows().FindWindowSW([ref]$location,[ref]$rootLocation,8,[ref]$hwnd,1).Document.Application
 Check ($null -ne $desktop) 'Ordinary desktop shell unavailable'
 $nsis = Join-Path $root '.academiq-local\p0-native\tools\nsis-3.13-retry-002\extracted\nsis-3.13\makensis.exe'
 $nsi = Join-Path $root 'src\portable\packaging\academiq_v18_peruser.nsi'
 $icon = Join-Path $root 'assets\brand\academiq.ico'
 $installer = Join-Path $work 'AcademIQ-workflow-setup.exe'
 $stage = Join-Path $release 'stage'
 Check (Test-Path -LiteralPath (Join-Path $stage 'app\src\portable\packaging\native_reminder_delivery.cjs')) 'Release stage is missing native delivery'
 $manifest = Get-Content -Raw -LiteralPath (Join-Path $release 'release-manifest.json') | ConvertFrom-Json
 $licenseHash = $manifest.components.licenseBundleSha256
 Check ($licenseHash -cmatch '^[0-9a-f]{64}$') 'Release manifest is missing the licence bundle'
 & $nsis "/DINSTALL_ROOT=$app" "/DSTAGE_DIR=$stage" "/DAPP_VERSION=2.0.0" "/DOUTPUT_EXE=$installer" "/DUNINSTALL_KEY=$keyName" '/DDISPLAY_NAME=AcademIQ (native workflow test)' "/DICON_PATH=$icon" "/DNOTIFICATION_AUMID=$aumid" $nsi > (Join-Path $work 'nsis.log')
 Check ($LASTEXITCODE -eq 0) 'Isolated installer did not build'
 Start-App install $installer '/S'
 Wait-App install
 Check ((Get-ItemProperty -LiteralPath $key).InstallLocation -eq $app) 'Unexpected install location'
 $installedLicenseHash = (Get-FileHash -LiteralPath (Join-Path $app 'THIRD_PARTY_LICENSES.txt')).Hash.ToLowerInvariant()
 Check ($installedLicenseHash -ceq $licenseHash) 'Installed licence bundle differs from the manifest'
 $result.steps.payload = [ordered]@{ releaseInstallerSha256=$manifest.installerSha256; scopedInstallerSha256=(Get-FileHash -LiteralPath $installer).Hash.ToLowerInvariant(); installedLicenseSha256=$installedLicenseHash }
 Start-App seed $exe ('seed-and-verify-v18 --baseDir "'+$userData+'"')
 Wait-App seed 40
 $seed = Get-Content -Raw -LiteralPath (Join-Path $work 'seed.out') | ConvertFrom-Json
 Check ($seed.ok -and $seed.edgeChecked) 'Ordinary-user fixture could not seed'
 $result.steps.installed = [ordered]@{ordinaryUser=$true; edge=$true; schema=$seed.schemaUserVersion}
 $origin = Open-Workspace start
 $result.stage = 'PRODUCT_WORKFLOW'
 Save
 if ($Mode -eq 'Closure') {
  Run-Driver enable $origin
  $result.stage = 'AWAITING_WINDOWS_POLICY'
  Save
  Write-Host "Open Settings > System > Notifications. Turn off only '$notificationName'."
  $null = Read-Host 'Press Enter after the test app switch is off'
  try {
   Run-Driver denied $origin
   $denied = Get-Content -Raw -LiteralPath (Join-Path $work 'denied.out') | ConvertFrom-Json
   $snapshot = Read-Bridge denied-queue query-history
   Check ($snapshot.ok -and @($snapshot.scheduled | Where-Object { $_.tag -ceq $denied.tag -and $_.group -ceq $group }).Count -eq 0) 'Denied toast unexpectedly queued'
   $result.steps.denial = $denied | Select-Object setting,inAppAvailable,nativeAttempted,deliveryObserved,cancelledBeforeReenable
  } catch { $result.steps.denial = @{ failure = $_.Exception.Message } }
  Write-Host "Turn '$notificationName' back on. Leave other app-specific settings as they were."
  $dndBefore = Read-Host 'Enter the current Do not disturb setting, on or off'
  Check ($dndBefore -in @('on','off')) 'Expected the original Do not disturb setting'
  if ($dndBefore -eq 'off') { Write-Host 'Turn Do not disturb on for the next observation.' }
  $null = Read-Host 'Press Enter when Do not disturb is on and the test app is not a priority exception'
  try {
   Run-Driver quiet $origin
   $quiet = Get-Content -Raw -LiteralPath (Join-Path $work 'quiet.out') | ConvertFrom-Json
   Stop-Workspace
   Save
   Write-Host "Watch for the Academic reminder banner across $($quiet.dueAtUtc). AcademIQ is closed."
   At-Due ([DateTimeOffset]$quiet.dueAtUtc)
   Check (@(Processes).Count -eq 0) 'AcademIQ was resident during the quiet-hours observation'
   $banner = Read-Host 'Enter banner, no-banner, or unknown for what you saw'
   Check ($banner -in @('banner','no-banner','unknown')) 'Expected a banner observation'
   $history = Read-Bridge quiet-history query-history
   $matching = @($history.history | Where-Object { $_.tag -ceq $quiet.tag -and $_.group -ceq $group })
   $result.steps.quietHours = [ordered]@{ ownerConfirmedDoNotDisturb=$true; banner=$banner; historyAvailable=$history.ok; historyMatches=$matching.Count; residentProcessCount=0 }
  } catch { $result.steps.quietHours = @{ failure = $_.Exception.Message } }
  $restored = Read-Host "Dismiss the Academic reminder from '$notificationName' if present. Restore Do not disturb to $dndBefore, then enter restored"
  Check ($restored -eq 'restored') 'Original Do not disturb setting restoration was not confirmed'
  Save
 }
 if ($Mode -in @('Sleep','Closure')) {
  if ($Offline) { Check ((ConnectedPhysicalAdapters) -eq 0) 'Networking was up before sleep arming' }
  if ($Mode -eq 'Closure') {
   Stop-Workspace
   $origin = Open-Workspace before-sleep
  }
  Run-Driver physical $origin ($hash.Substring(0,16))
  Stop-Workspace
  $powerScript = Join-Path $root 'tools\verify_winrt_power_transition.ps1'
  $armed = & $powerScript -Action Arm -Transition Sleep -ExePath $exe -InstalledWorkflowReceipt (Join-Path $work 'armed.json')
  $result.steps.sleepArm = $armed
  $result.stage = 'AWAITING_PHYSICAL_SLEEP'
  Save
  $answer = Read-Host "Sleep before the due time and wake after it. Check Notification Center for the Academic reminder from '$notificationName'. Enter seen or absent"
  Check ($answer -in @('seen','absent')) 'Expected the human observation seen or absent'
  $observed = (& $powerScript -Action Collect -AttemptId $armed.attemptId -ObservedInActionCenter:($answer -eq 'seen')) | ConvertFrom-Json
  $result.steps.sleep = $observed
  if ($Offline) {
   $result.steps.offlineEndpointsVerified = ((ConnectedPhysicalAdapters) -eq 0)
   Check ($result.steps.offlineEndpointsVerified) 'Networking was up at collection'
   $offlineAnswer = Read-Host 'Did networking remain disconnected throughout the drill? Enter yes or no'
   $result.steps.offlineThroughoutOwnerObserved = ($offlineAnswer -eq 'yes')
  }
  Save
  $origin = Open-Workspace wake-app
  $history = if ($observed.nativeObservation -eq 'MATCHED_ACTION_CENTER_HISTORY') { 'observed' } else { 'not-observed' }
  Run-Driver physical-restart $origin $history
  $result.steps.wakeRecovery = Get-Content -Raw -LiteralPath (Join-Path $work 'physical-restart.out') | ConvertFrom-Json
  Check ($observed.powerIntervalSpansDue -eq $true) 'No qualifying power interval was recorded'
  Check ($observed.runningAcademIQProcessCount -eq 0) 'AcademIQ was resident at wake collection'
  if ($Offline) { Check ($result.steps.offlineThroughoutOwnerObserved) 'Continuous offline operation was not confirmed' }
  if ($Mode -eq 'Closure') {
   Check ($result.steps.denial.setting -like 'Disabled*') 'Windows app-level notification denial was not verified'
   Check ($result.steps.quietHours.banner -eq 'no-banner' -and $result.steps.quietHours.historyAvailable -and $result.steps.quietHours.historyMatches -eq 1) 'Do not disturb behaviour was not verified'
  }
  $result.stage = 'COMPLETE'
  return
 }
 if ($Mode -eq 'Release') {
  $sampler = Start-ResourceSample
  Start-Sleep -Milliseconds 800
  $idleSamples = @(Read-ResourceSample | Where-Object kind -eq 'sample')
  Check ($idleSamples.Count -ge 3) 'Installed idle sample incomplete'
  Run-Driver resources $origin
 }
 Run-Driver exercise $origin
 $arm = Get-Content -Raw -LiteralPath (Join-Path $work 'armed.json') | ConvertFrom-Json
 Stop-Workspace
 if ($Mode -eq 'Release') {
  Check ($sampler.WaitForExit(5000) -and $sampler.ExitCode -eq 0) 'Installed process-tree sampler did not settle'
  $sampleSummary = Read-ResourceSample | Where-Object kind -eq 'summary' | Select-Object -Last 1
  Check ($null -ne $sampleSummary -and $sampleSummary.samples -gt $idleSamples.Count) 'Installed workload sample incomplete'
  $result.steps.resources = [ordered]@{
   idleSamples=$idleSamples.Count
   idlePeakPrivateBytes=($idleSamples | Measure-Object -Property treePrivateBytes -Maximum).Maximum
   workload=$sampleSummary
   extraction=(Get-Content -Raw -LiteralPath (Join-Path $work 'resources.out') | ConvertFrom-Json)
  }
  Check ($result.steps.resources.idlePeakPrivateBytes -le 350000000) 'Installed idle private memory exceeded 350 MB'
  Check ($sampleSummary.minAvailPhysBytes -ge 500000000) 'Installed workload available memory fell below 500 MB'
 }
 $before = Read-Bridge before query-history
 Check ($before.ok -and $before.setting -eq 'Enabled') 'OS pending-queue readback failed'
 foreach ($expected in @($arm.activeTags)+@($arm.closedTag)) {
  Check (@($before.scheduled | Where-Object { $_.tag -ceq $expected -and $_.group -ceq $group }).Count -eq 1) 'Expected one native generation'
 }
 foreach ($withdrawn in $arm.withdrawnTags) {
  Check (@($before.scheduled | Where-Object { $_.tag -ceq $withdrawn -and $_.group -ceq $group }).Count -eq 0) 'Cancelled or edited native generation remained'
 }
 $result.steps.productWorkflow = [ordered]@{ kinds=$arm.kinds; editAndCancellationReadback=$true; exactOnePerTag=$true; launchedProcessCountAfterClose=0 }
 $result.stage = 'CLOSED_WAIT'
 Save
 At-Due ([DateTimeOffset]$arm.dueAtUtc)
 Check (@(Processes).Count -eq 0) 'AcademIQ was resident after due time'
 $history = Read-Bridge history query-history
 Check (@($history.history | Where-Object { $_.tag -ceq $arm.closedTag -and $_.group -ceq $group }).Count -eq 1) 'Expected one exact closed-app history observation'
 Check (@($history.scheduled | Where-Object { $_.tag -ceq $arm.closedTag -and $_.group -ceq $group }).Count -eq 0) 'Due item remained scheduled'
 $result.steps.closed = [ordered]@{ historyMatches=1; scheduleMatches=0; residentProcessCount=0 }
 $result.stage = 'RESTART_RECOVERY'
 Save
 $origin = Open-Workspace restart-app
 $restartMode = if ($Mode -eq 'Release') { 'snooze' } else { '' }
 Run-Driver restart $origin $restartMode
 $result.steps.restartRecovery = Get-Content -Raw -LiteralPath (Join-Path $work 'restart.out') | ConvertFrom-Json
 Stop-Workspace
 $after = Read-Bridge after query-history
 if ($Mode -eq 'Release') {
  $snooze = $result.steps.restartRecovery
  $matches = @($after.scheduled | Where-Object { $_.tag -ceq $snooze.snoozeTag -and $_.group -ceq $group })
  Check ($after.ok -and $matches.Count -eq 1 -and [DateTimeOffset]$matches[0].deliveryTimeUtc -eq [DateTimeOffset]$snooze.snoozeDueUtc) 'Expected one active snooze at its committed time for installer cleanup'
 } else {
  Check ($after.ok -and @($after.scheduled | Where-Object Group -ceq $group).Count -eq 0) 'Opt-out left native schedules'
 }
 $result.stage='COMPLETE'
} catch {
 $result.failedAt=$result.stage
 $result.failure=$_.Exception.Message
 $result.stage='STOP'
} finally {
 try {
  Stop-Workspace
  if ((Test-Path -LiteralPath $key) -and (Test-Path -LiteralPath (Join-Path $app 'uninstall.exe'))) {
   Check ((Get-ItemProperty -LiteralPath $key).InstallLocation -eq $app) 'Scoped uninstall identity mismatch'
   $registeredAtUninstall = Test-Path -LiteralPath "HKCU:\Software\Classes\AppUserModelId\$aumid"
   Start-App uninstall (Join-Path $app 'uninstall.exe') '/S'
   Wait-App uninstall
   $until = [DateTimeOffset]::UtcNow.AddSeconds(20)
   while (((Test-Path -LiteralPath $key) -or (Test-Path -LiteralPath $app)) -and [DateTimeOffset]::UtcNow -lt $until) { Start-Sleep -Milliseconds 180 }
   Check (-not (Test-Path -LiteralPath $key)) 'Scoped uninstall left a key'
   Check (-not (Test-Path -LiteralPath $app)) 'Scoped uninstall left an install directory'
   Check (-not (Test-Path -LiteralPath "HKCU:\Software\Classes\AppUserModelId\$aumid")) 'Scoped uninstall left a notification identity'
   Check (-not (Test-Path -LiteralPath "HKCU:\Software\Microsoft\Windows\CurrentVersion\Notifications\Settings\$aumid")) 'Scoped uninstall left notification settings'
   Check (Test-Path -LiteralPath $userData) 'Scoped uninstall removed user data'
   $result.steps.uninstall = [ordered]@{ registryRemoved=$true; installDirectoryRemoved=$true; registeredAtUninstall=$registeredAtUninstall; scopedNativeCleanupVerified=$registeredAtUninstall; userDataPreserved=$true }
  }
 } catch {
  $result.stage='STOP'
  $result.cleanupFailure=$_.Exception.Message
 }
 Save
 Write-Host "Windows verification: $($result.stage). Receipt: $(Join-Path $work 'receipt.json')"
 if ($result.stage -eq 'STOP') {
  throw ((@($result.failure, $result.cleanupFailure) | Where-Object { $_ }) -join ' / ')
 }
}
