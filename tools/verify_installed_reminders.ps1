param(
 [ValidatePattern('^[a-z][a-z0-9-]{2,23}$')][string]$Attempt = ('nwf-' + [Guid]::NewGuid().ToString('N').Substring(0, 10)),
 [ValidatePattern('^[a-z0-9][a-z0-9-]{0,39}$')][Parameter(Mandatory=$true)][string]$BuildId,
 [ValidateSet('Awake','Sleep')][string]$Mode = 'Awake',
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
try {
 Save
 $shell = New-Object -ComObject Shell.Application
 $location=0; $rootLocation=0; $hwnd=0
 $desktop = $shell.Windows().FindWindowSW([ref]$location,[ref]$rootLocation,8,[ref]$hwnd,1).Document.Application
 Check ($null -ne $desktop) 'Ordinary desktop shell unavailable'
 $nsis = Join-Path $root '.academiq-local\p0-native\tools\nsis-3.13-retry-002\extracted\nsis-3.13\makensis.exe'
 $nsi = Join-Path $root 'src\portable\packaging\academiq_v18_peruser.nsi'
 $icon = Join-Path $root 'assets\brand\academiq.ico'
 $installer = Join-Path $work 'setup.exe'
 $stage = Join-Path $release 'stage'
 Check (Test-Path -LiteralPath (Join-Path $stage 'app\src\portable\packaging\native_reminder_delivery.cjs')) 'Release stage is missing native delivery'
 & $nsis "/DINSTALL_ROOT=$app" "/DSTAGE_DIR=$stage" "/DAPP_VERSION=2.0.0" "/DOUTPUT_EXE=$installer" "/DUNINSTALL_KEY=$keyName" '/DDISPLAY_NAME=AcademIQ (native workflow test)' "/DICON_PATH=$icon" $nsi > (Join-Path $work 'nsis.log')
 Check ($LASTEXITCODE -eq 0) 'Isolated installer did not build'
 Start-App install $installer '/S'
 Wait-App install
 Check ((Get-ItemProperty -LiteralPath $key).InstallLocation -eq $app) 'Unexpected install location'
 Start-App seed $exe ('seed-and-verify-v18 --baseDir "'+$userData+'"')
 Wait-App seed 40
 $seed = Get-Content -Raw -LiteralPath (Join-Path $work 'seed.out') | ConvertFrom-Json
 Check ($seed.ok -and $seed.edgeChecked) 'Ordinary-user fixture could not seed'
 $result.steps.installed = [ordered]@{ordinaryUser=$true; edge=$true; schema=$seed.schemaUserVersion}
 $origin = Open-Workspace start
 $result.stage = 'PRODUCT_WORKFLOW'
 Save
 if ($Mode -eq 'Sleep') {
  Run-Driver physical $origin ($hash.Substring(0,16))
  Stop-Workspace
  $powerScript = Join-Path $root 'tools\verify_winrt_power_transition.ps1'
  $armed = & $powerScript -Action Arm -Transition Sleep -ExePath $exe -InstalledWorkflowReceipt (Join-Path $work 'armed.json')
  $result.steps.sleepArm = $armed
  $result.stage = 'AWAITING_PHYSICAL_SLEEP'
  Save
  $answer = Read-Host 'Sleep before the due time and wake after it. Check Notification Center. Enter seen or absent'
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
  if ($Offline) { Check ($result.steps.offlineThroughoutOwnerObserved) 'Continuous offline operation was not confirmed' }
  $result.stage = 'COMPLETE'
  return
 }
 Run-Driver exercise $origin
 $arm = Get-Content -Raw -LiteralPath (Join-Path $work 'armed.json') | ConvertFrom-Json
 Stop-Workspace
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
 $until = ([DateTimeOffset]$arm.dueAtUtc).AddSeconds(5)
 Check (($until-[DateTimeOffset]::UtcNow).TotalSeconds -lt 55) 'Closed-app wait exceeded scope'
 while ([DateTimeOffset]::UtcNow -lt $until) { Start-Sleep -Milliseconds 240 }
 Check (@(Processes).Count -eq 0) 'AcademIQ was resident after due time'
 $history = Read-Bridge history query-history
 Check (@($history.history | Where-Object { $_.tag -ceq $arm.closedTag -and $_.group -ceq $group }).Count -eq 1) 'Expected one exact closed-app history observation'
 Check (@($history.scheduled | Where-Object { $_.tag -ceq $arm.closedTag -and $_.group -ceq $group }).Count -eq 0) 'Due item remained scheduled'
 $result.steps.closed = [ordered]@{ historyMatches=1; scheduleMatches=0; residentProcessCount=0 }
 $result.stage = 'RESTART_RECOVERY'
 Save
 $origin = Open-Workspace restart-app
 Run-Driver restart $origin
 $result.steps.restartRecovery = Get-Content -Raw -LiteralPath (Join-Path $work 'restart.out') | ConvertFrom-Json
 Stop-Workspace
 $after = Read-Bridge after query-history
 Check ($after.ok -and @($after.scheduled | Where-Object Group -ceq $group).Count -eq 0) 'Opt-out left native schedules'
 $result.stage='COMPLETE'
} catch {
 $result.failedAt=$result.stage
 $result.failure=$_.Exception.Message
 $result.stage='STOP'
} finally {
 try {
  Stop-Workspace
  if ((Test-Path -LiteralPath $bridge) -and (Test-Path -LiteralPath "HKCU:\Software\Classes\AppUserModelId\$aumid")) {
   $cleanup = Read-Bridge teardown teardown
   $result.steps.nativeCleanup = $cleanup | Select-Object ok,observationAvailable,shortcutExists,aumidKeyExists,notifSettingsKeyExists,remainingScheduledCount,remainingHistoryCount
   Check ($cleanup.ok -and $cleanup.observationAvailable) 'Native cleanup could not be proved'
  }
  if ((Test-Path -LiteralPath $key) -and (Test-Path -LiteralPath (Join-Path $app 'uninstall.exe'))) {
   Check ((Get-ItemProperty -LiteralPath $key).InstallLocation -eq $app) 'Scoped uninstall identity mismatch'
   Start-App uninstall (Join-Path $app 'uninstall.exe') '/S'
   Wait-App uninstall
   $until = [DateTimeOffset]::UtcNow.AddSeconds(8)
   while ((Test-Path -LiteralPath $key) -and [DateTimeOffset]::UtcNow -lt $until) { Start-Sleep -Milliseconds 180 }
   Check (-not (Test-Path -LiteralPath $key)) 'Scoped uninstall left a key'
   $result.steps.uninstall = [ordered]@{ registryRemoved=$true; userDataPreserved=(Test-Path -LiteralPath $userData) }
  }
 } catch {
  $result.stage='STOP'
  $result.cleanupFailure=$_.Exception.Message
 }
 Save
}
