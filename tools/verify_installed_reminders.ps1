param(
 [ValidatePattern('^[a-z][a-z0-9-]{2,23}$')][string]$Attempt = ('nwf-' + [Guid]::NewGuid().ToString('N').Substring(0, 10)),
 [ValidatePattern('^[a-z0-9][a-z0-9-]{0,39}$')][Parameter(Mandatory=$true)][string]$BuildId,
 [ValidateSet('Awake','Sleep','Closure','Release','Document','Browser','Acceptance')][string]$Mode = 'Awake',
 [ValidatePattern('^[a-z0-9][a-z0-9-]{0,39}$')][string]$PriorBuildId,
 [switch]$Offline,
 [switch]$Resume,
 [switch]$Physical,
 [switch]$ArmOnly,
 [switch]$VerifyLocalAI,
 [switch]$VerifyAwake
)
$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
$admin = [Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $admin.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Administrator PowerShell required' }
if (-not (Test-Path -LiteralPath (Join-Path $root 'CONTINUATION_STATE.json'))) { throw 'Run from the AcademIQ primary clone' }
function ConnectedPhysicalAdapters {
 return @(Get-NetAdapter -Physical -ErrorAction Stop | Where-Object Status -eq 'Up').Count
}
function Test-Offline {
 if ((ConnectedPhysicalAdapters) -ne 0) { return $false }
 $online = @(Get-NetIPInterface -ConnectionState Connected -ErrorAction Stop | Select-Object -ExpandProperty InterfaceIndex)
 return @(Get-NetRoute -ErrorAction Stop | Where-Object {
   $_.DestinationPrefix -in @('0.0.0.0/0','::/0') -and $_.InterfaceIndex -in $online
  }).Count -eq 0
}
if (($Physical -or $VerifyLocalAI -or $VerifyAwake) -and $Mode -ne 'Closure') { throw 'Physical and reminder options are available in Closure mode' }
if ($Resume -and $Mode -notin @('Closure','Acceptance')) { throw 'Resume requires Closure or Acceptance mode' }
if ($ArmOnly -and -not $Physical) { throw 'ArmOnly requires Physical in Closure mode' }
if (($Mode -eq 'Acceptance') -ne [bool]$PriorBuildId -or ($Mode -eq 'Acceptance' -and $Offline)) {
 throw 'Acceptance mode requires a retained prior build and uses its own scoped workflows'
}
if ($Offline -and $Mode -ne 'Closure' -and -not (Test-Offline)) { throw 'Disconnect networking before this offline target run.' }
$work = Join-Path $root ".academiq-local\$Attempt"
$release = Join-Path $root ".academiq-local\release-builds\$BuildId"
$app = Join-Path $work 'app'
$exe = Join-Path $app 'AcademIQ.exe'
$userData = Join-Path $work 'u'
$bridge = Join-Path $app 'app\src\portable\packaging\WinRtNotificationBridge.ps1'
$temp = Join-Path $work 'tmp'
$keyName = "AcademIQ-Native-Workflow-$Attempt"
$key = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$keyName"
if ($Resume) {
 if (-not (Test-Path -LiteralPath $work -PathType Container)) { throw 'Resume requires an existing scoped workspace' }
} elseif ((Test-Path -LiteralPath $work) -or (Test-Path -LiteralPath $key)) { throw 'Fresh scoped namespace required' }
$sha = [Security.Cryptography.SHA256]::Create()
$scopeData = '["' + $userData.ToUpperInvariant().Replace('\','\\') + '"]'
$hash = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($scopeData))).Replace('-','').ToLowerInvariant()
$aumid = 'AcademIQ.PerUser.Workflow.' + $hash.Substring(0,16)
$group = 'aq' + $hash.Substring(0,14)
$notificationName = 'AcademIQ Workflow Test ' + $hash.Substring(0,8)
$null = New-Item -ItemType Directory -Force -Path $work,$temp
$stateName = if ($Mode -eq 'Closure') { 'closure.json' } else { 'receipt.json' }
$statePath = Join-Path $work $stateName
$ownerSid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$lock = [IO.File]::Open((Join-Path $work 'verification.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
$log = if ($Mode -eq 'Closure' -or $Resume) { Join-Path $work ('run-'+[Guid]::NewGuid().ToString('N').Substring(0,8)) } else { $work }
$null = New-Item -ItemType Directory -Force -Path $log
$result = [ordered]@{ stage='PREPARED'; administrator=$true; sourceParent=(git rev-parse HEAD); attempt=$Attempt; buildId=$BuildId; ownerSid=$ownerSid; steps=[ordered]@{} }
function Save {
 $pending = Join-Path $log ($stateName+'.tmp')
 [IO.File]::WriteAllText($pending, ($result | ConvertTo-Json -Depth 12), [Text.UTF8Encoding]::new($false))
 if (Test-Path -LiteralPath $statePath) {
  [IO.File]::Replace($pending,$statePath,(Join-Path $log ($stateName+'.previous')))
 } else { [IO.File]::Move($pending,$statePath) }
}
function Check([bool]$passed, [string]$failure) { if (-not $passed) { throw $failure } }
function Start-App($name,$target,$arguments) {
 $cmd = Join-Path $log "$name.cmd"
 $stdout = Join-Path $log "$name.out"
 $stderr = Join-Path $log "$name.err"
 $exitFile = Join-Path $log "$name.exit"
 $custodyWorker = Join-Path $app 'native\v16_custody_worker.exe'
 [IO.File]::WriteAllLines($cmd,@('@echo off','setlocal',('set "TEMP='+$temp+'"'),('set "TMP='+$temp+'"'),
  ('set "ACADEMIQ_V16_CUSTODY_WORKER='+$custodyWorker+'"'),('"'+$target+'" '+$arguments+' > "'+$stdout+'" 2> "'+$stderr+'"'),
  ('> "'+$exitFile+'" echo %errorlevel%')),[Text.Encoding]::ASCII)
 $desktop.ShellExecute("$env:SystemRoot\System32\cmd.exe",('/d /c ""'+$cmd+'""'),$work,'open',0)
}
function Wait-App($name,[int]$seconds=30) {
 $until = [DateTimeOffset]::UtcNow.AddSeconds($seconds)
 while ([DateTimeOffset]::UtcNow -lt $until) {
  $file = Join-Path $log "$name.exit"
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
function Open-Workspace($name,$dataDir=$userData) {
 Start-App $name $exe ('serve --no-open --dataDir "'+$dataDir+'"')
 $until = [DateTimeOffset]::UtcNow.AddSeconds(18)
 while ([DateTimeOffset]::UtcNow -lt $until) {
  $line = Get-Content -LiteralPath (Join-Path $log "$name.out") -ErrorAction SilentlyContinue |
    Where-Object { $_ -match '^ACADEMIQ_INSTALLED_URL=http://127\.0\.0\.1:\d+/\?overview=1$' } | Select-Object -First 1
  if ($line) { return $line.Substring('ACADEMIQ_INSTALLED_URL='.Length).Split('/')[0..2] -join '/' }
  Start-Sleep -Milliseconds 120
 }
 throw 'Installed workspace could not serve'
}
function Run-Driver($command,$origin,$extra='',$armedFile=(Join-Path $work 'armed.json')) {
 $script = Join-Path $root 'tests\portable\installed_reminder_workflow.cjs'
 $driver = Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList ('"'+$script+'"'),$command,$origin,('"'+$armedFile+'"'),('"'+$extra+'"') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $log "$command.out") -RedirectStandardError (Join-Path $log "$command.err") -PassThru
 $null = $driver.Handle
 if (-not $driver.WaitForExit(85000)) { Stop-Process -Id $driver.Id; throw "$command driver timeout" }
 if ($driver.ExitCode -ne 0) {
  $details = Get-Content -Raw -LiteralPath (Join-Path $log "$command.err") | Out-String
  throw "$command driver failed: $($details.Trim())"
 }
}
function Read-Bridge($name,$action) {
 $target = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
 Start-App $name $target ('-NoProfile -NonInteractive -File "'+$bridge+'" -Action '+$action+' -Aumid '+$aumid)
 Wait-App $name 16
 return (Get-Content -Raw -LiteralPath (Join-Path $log "$name.out") | ConvertFrom-Json)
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
function Read-Json($path) { Get-Content -Raw -LiteralPath $path | ConvertFrom-Json }
function Build-ScopedInstaller($payload,$output,$version,$name) {
 Check (-not (Test-Path -LiteralPath $output)) 'Scoped installer output already exists'
 & $nsis "/DINSTALL_ROOT=$app" "/DSTAGE_DIR=$payload" "/DAPP_VERSION=$version" "/DOUTPUT_EXE=$output" "/DUNINSTALL_KEY=$keyName" '/DDISPLAY_NAME=AcademIQ (native workflow test)' "/DICON_PATH=$icon" "/DNOTIFICATION_AUMID=$aumid" $nsi > (Join-Path $log "$name.log")
 Check ($LASTEXITCODE -eq 0) 'Isolated installer did not build'
}
function Read-InstalledStage($name,$command,$origin,$seconds=45) {
 $script = Join-Path $root 'tests\portable\installed_reminder_workflow.cjs'
 $node = Join-Path $app 'runtime\node.exe'
 Start-App $name $node ('--no-warnings "'+$script+'" '+$command+' '+$origin+' "'+(Join-Path $log "$name-data")+'"')
 Wait-App $name $seconds
 return (Read-Json (Join-Path $log "$name.out"))
}
function Read-InstalledDesktop($name,$arguments,$dataDir=$userData) {
 Start-App $name $exe ($arguments+' --dataDir "'+$dataDir+'"')
 Wait-App $name 22
 return (Read-Json (Join-Path $log "$name.out"))
}
function Read-Interactive($name) {
 $timer = [Diagnostics.Stopwatch]::StartNew()
 $url = Open-Workspace $name
 $first = $timer.ElapsedMilliseconds
 $proof = Read-InstalledStage "$name-rendered" installed-interactive $url
 return [ordered]@{ origin=$url; launcherToListenUpperMs=$first; launcherToRenderedUpperMs=$timer.ElapsedMilliseconds; observed=$proof }
}
function Invoke-BoundedAcceptance($manifest) {
 function Record-Stage($stageName) { $result.stage=$stageName; Save }
 $priorRoot = Join-Path $root ".academiq-local\release-builds\$PriorBuildId"
 $priorStage = Join-Path $priorRoot 'stage'
 $priorManifest = Read-Json (Join-Path $priorRoot 'release-manifest.json')
 $priorInstaller = Join-Path $work 'AcademIQ-prior-scope.exe'
 $legacyFixture = Join-Path $root 'tests\portable\p9_windows_long_path_custody.test.cjs'
 $node = Join-Path $app 'runtime\node.exe'
 $seedProof = Join-Path $work 'seed-v17.out'

 if ($Resume) {
  Check ($result.stage -eq 'STOP' -and $result.steps.payload -and $result.steps.uninstall.installDirectoryRemoved -and
   (-not (Test-Path -LiteralPath $app)) -and (-not (Test-Path -LiteralPath $key))) 'Resume requires the cleaned-up scoped installer and retained userdata'
  Check ($result.steps.payload.releaseInstallerSha256 -ceq $manifest.installerSha256 -and
   (Get-FileHash -LiteralPath $installer).Hash -ieq $result.steps.payload.scopedInstallerSha256 -and
   (Read-Json $seedProof).ordinaryUser -and (Test-Path -LiteralPath $userData)) 'Retained acceptance inputs differ'
  $result.steps.resumed = [ordered]@{ retainedScope=$true; newBuild=$false; previousInstallAndUpgradeEvidenceRetained=$true }
  $result.steps.Remove('uninstall')
 } else {
  Record-Stage 'SCOPED_INSTALL'
  Check ((Get-FileHash -LiteralPath (Join-Path $priorRoot $priorManifest.installerFile)).Hash -ieq $priorManifest.installerSha256) 'Retained prior installer hash mismatch'
  Build-ScopedInstaller $priorStage $priorInstaller $priorManifest.appVersion 'nsis-prior'
  Build-ScopedInstaller $stage $installer $manifest.appVersion 'nsis-current'
  $result.steps.installer = [ordered]@{ priorScopedSha256=(Get-FileHash -LiteralPath $priorInstaller).Hash.ToLowerInvariant()
   scopedInstallerSha256=(Get-FileHash -LiteralPath $installer).Hash.ToLowerInvariant() }
  Save
  Start-App prior-install $priorInstaller '/S'
  Wait-App prior-install
  Check ((Get-ItemProperty -LiteralPath $key).InstallLocation -ceq $app) 'Prior scoped registration differs'
  $priorJs = 'app\src\portable\workspace\bundle\academiq-v2.js'
  Check ((Get-FileHash -LiteralPath (Join-Path $app $priorJs)).Hash -ieq $priorManifest.components.bundleJsSha256) 'Prior installed JavaScript differs'
  Start-App seed-v17 $node ('--no-warnings "'+$legacyFixture+'" --prepare-installed-v17 "'+$userData+'"')
  Wait-App seed-v17
  Check ((Read-Json $seedProof).ordinaryUser) 'Prior userdata fixture did not run under an ordinary token'
 }
 Record-Stage 'SCOPED_UPGRADE'
 Start-App upgrade $installer '/S'
 Wait-App upgrade
 $keyState = Get-ItemProperty -LiteralPath $key
 Check ($keyState.InstallLocation -ceq $app -and $keyState.DisplayVersion -ceq $manifest.appVersion) 'Current scoped registration differs'
 $entries = @(Get-Content -LiteralPath (Join-Path $release 'SHA256SUMS.txt') | Where-Object { $_ -match '^[a-f0-9]{64}  stage/' })
 $installedFiles = @(Get-ChildItem -LiteralPath $app -Recurse -File)
 Check ($installedFiles.Count -eq ($entries.Count + 1) -and (Test-Path -LiteralPath (Join-Path $app 'uninstall.exe'))) 'Installed inventory entry count differs'
 foreach ($entry in $entries) {
  $expectedHash,$relative = $entry -split '  stage/',2
  Check ((Get-FileHash -LiteralPath (Join-Path $app $relative)).Hash -ieq $expectedHash) 'Installed file differs from the verified stage'
 }
 $result.steps.payload = [ordered]@{ releaseInstallerSha256=$manifest.installerSha256; scopedInstallerSha256=$result.steps.installer.scopedInstallerSha256
  installedLicenseSha256=$manifest.components.licenseBundleSha256; installedFilesMatched=$entries.Count; priorPayloadDifferent=($priorManifest.components.bundleJsSha256 -ne $manifest.components.bundleJsSha256) }
 Save

 if (-not ($Resume -and $result.steps.installed -and $result.steps.resources -and $result.steps.workers)) {
 Record-Stage 'CURRENT_LAUNCH'
 $cold = Read-Interactive 'current-cold'
 Stop-Workspace
 Start-App verify-v18 $node ('--no-warnings "'+$legacyFixture+'" --read-installed-v18 "'+$userData+'" "'+$seedProof+'"')
 Wait-App verify-v18
 $result.steps.installed = Read-Json (Join-Path $log 'verify-v18.out')
 $result.steps.cold = [ordered]@{ launcherToListenUpperMs=$cold.launcherToListenUpperMs; launcherToRenderedUpperMs=$cold.launcherToRenderedUpperMs; observed=$cold.observed }
 $result.steps.backup = Read-InstalledDesktop 'backup' 'backup-workspace --backup-id before-workers'
 Check ($result.steps.backup.state -eq 'VERIFIED') 'Private backup was not verified'
 Save

 Record-Stage 'CURRENT_WORKERS'
 try {
  $warm = Read-Interactive 'current-warm'
  $result.steps.warm = [ordered]@{ launcherToListenUpperMs=$warm.launcherToListenUpperMs; launcherToRenderedUpperMs=$warm.launcherToRenderedUpperMs; observed=$warm.observed }
  $sampler = Start-ResourceSample
  Start-Sleep -Milliseconds 850
  $idle = @(Read-ResourceSample | Where-Object kind -eq 'sample')
  Check ($idle.Count -ge 3) 'Installed idle sample incomplete'
  $result.steps.workers = Read-InstalledStage 'workers' installed-workers $warm.origin 60
  Stop-Workspace
  Check ($sampler.WaitForExit(5000) -and $sampler.ExitCode -eq 0) 'Installed process-tree sampler did not settle'
  $samples = Read-ResourceSample | Where-Object kind -eq 'summary' | Select-Object -Last 1
  Check ($null -ne $samples -and $samples.samples -gt $idle.Count) 'Installed workload sample incomplete'
  $idlePeak = ($idle | Measure-Object -Property treePrivateBytes -Maximum).Maximum
  $idleFloor = ($idle | Measure-Object -Property treePrivateBytes -Minimum).Minimum
  $result.steps.resources = [ordered]@{idleSamples=$idle.Count; idlePeakPrivateBytes=$idlePeak; idleFloorPrivateBytes=$idleFloor; workload=$samples}
  Check ($idlePeak -le 350000000 -and $samples.minAvailPhysBytes -ge 500000000) 'Installed resource limits exceeded'
  Check (($samples.peakTreePrivateBytes - $idleFloor) -lt 500000000) 'Installed specialist private memory delta exceeded 500 MB'
 } catch {
  $result.workerFailure = $_.Exception.Message
  Stop-Workspace
 }
 Save

 }
 if (-not $result.steps.recovery) {
  Record-Stage 'SHIPPED_RECOVERY'
  $recoveryData = Join-Path $work 'r'
  Start-App 'seed-recovery' $node ('--no-warnings "'+$legacyFixture+'" --prepare-installed-v18 "'+$recoveryData+'"')
  Wait-App 'seed-recovery'
  $recoverySeed = Read-Json (Join-Path $log 'seed-recovery.out')
  Check $recoverySeed.ordinaryUser 'Recovery fixture did not run under an ordinary token'
  $backup = Read-InstalledDesktop 'recovery-backup' 'backup-workspace --backup-id prior' $recoveryData
  Check ($backup.state -eq 'VERIFIED') 'Recovery fixture backup was not verified'
  $markerOrigin = Open-Workspace 'mark-current' $recoveryData
  $marker = Read-InstalledStage 'marker' installed-recovery-marker $markerOrigin
  Stop-Workspace
  $restored = Read-InstalledDesktop 'restore-prior' 'restore-workspace --backup-id prior --confirm restore' $recoveryData
  Check ($restored.state -eq 'RESTORED' -and $restored.previousBackupId -match '^before-[a-f0-9-]{36}$') 'Backup activation missing recovery receipt'
  $restoredOrigin = Open-Workspace 'restore-readback' $recoveryData
  $restoredRead = Read-InstalledStage 'restored-programmes' installed-programmes $restoredOrigin
  Check (@($restoredRead.programmes).Count -eq 1 -and $restoredRead.programmes[0].id -ceq $recoverySeed.programme) 'Private backup did not restore the original records'
  Stop-Workspace
  $rollback = Read-InstalledDesktop 'restore-rollback' ('restore-workspace --backup-id '+$restored.previousBackupId+' --confirm restore') $recoveryData
  Check ($rollback.state -eq 'RESTORED') 'Pre-restore backup did not activate'
  $rollbackOrigin = Open-Workspace 'rollback-readback' $recoveryData
  $data = Read-InstalledStage 'rollback-programmes' installed-programmes $rollbackOrigin
  $ids = @($data.programmes | Select-Object -ExpandProperty id)
  Check ($ids -contains $recoverySeed.programme -and $ids -contains $marker.id) 'Restore-back did not recover both original identities'
  Stop-Workspace
  $result.steps.recovery = [ordered]@{ ordinaryUser=$true; selectedPrior=$true; retainedProgrammeId=$true; previousBackupActivated=$true; currentRecordsVerified=$true }
  Save
 }

 Record-Stage 'NATIVE_IDENTITY'
 $origin = Open-Workspace 'native-start'
 $native = Read-InstalledStage 'identity' installed-identity $origin 45
 Stop-Workspace
 $readback = Read-Bridge 'identity-readback' query-history
 $shortcut = Join-Path ([Environment]::GetFolderPath('Programs')) ("AcademIQ PerUser $aumid.lnk")
 $shellShortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($shortcut)
 $nativeKey = "HKCU:\Software\Classes\AppUserModelId\$aumid"
 Check ($readback.ok -and $readback.aumid -ceq $aumid -and $readback.setting -eq 'Enabled') 'Scoped Windows identity readback unavailable'
 Check ((Test-Path -LiteralPath $shortcut) -and $shellShortcut.TargetPath -ieq $exe -and (Get-ItemProperty -LiteralPath $nativeKey).DisplayName -ceq $notificationName) 'Scoped native shortcut or registration differs'
 Check (@($readback.scheduled | Where-Object { $_.tag -ceq $native.tag -and $_.group -ceq $group }).Count -eq 1) 'Expected one pending generation for cleanup'
 $result.steps.nativeIdentity = [ordered]@{ installedShortcutMatches=$true; registryMatches=$true; winRtReadback=$true; pendingExact=1 }
 $result.steps.preferencesBeforeUninstall = (Get-FileHash -LiteralPath (Join-Path $userData 'desktop-preferences.sqlite')).Hash
 Save
 if ($result.workerFailure) { throw $result.workerFailure }
 $result.stage = 'COMPLETE'
}
function Read-Previous($manifest) {
 if (Test-Path -LiteralPath $statePath) {
  $previous = Read-Json $statePath
  Check ($previous.buildId -ceq $BuildId -and $previous.attempt -ceq $Attempt -and $previous.ownerSid -ceq $ownerSid -and
   $previous.installerSha256 -ceq $manifest.installerSha256) 'Resume identity or build does not match'
  [IO.File]::Copy($statePath,(Join-Path $log 'resume-input.json'))
  foreach ($entry in $previous.steps.PSObject.Properties) { $result.steps[$entry.Name] = $entry.Value }
  $result.stage = $previous.stage
  return
 }
 $legacy = Join-Path $work 'receipt.json'
 $prior = Read-Json $legacy
 Check ($prior.administrator -eq $true -and $prior.steps.payload.releaseInstallerSha256 -ceq $manifest.installerSha256 -and
  $prior.steps.payload.installedLicenseSha256 -ceq $manifest.components.licenseBundleSha256 -and $prior.steps.installed.ordinaryUser -eq $true) 'Legacy receipt does not match this build'
 $result.steps.reconciled = [ordered]@{ receiptSha256=(Get-FileHash -LiteralPath $legacy).Hash.ToLowerInvariant()
  sourceParent=$prior.sourceParent; priorInstall=$prior.steps.installed; priorUninstall=$prior.steps.uninstall; failedStage=$prior.failedAt
  priorDenial=$prior.steps.denial; offlineObservation='NOT_RECORDED' }
 $quiet = $prior.steps.quietHours
 if ($quiet.ownerConfirmedDoNotDisturb -eq $true -and $quiet.banner -ceq 'no-banner' -and $quiet.historyAvailable -eq $true -and
  $quiet.historyMatches -eq 1 -and $quiet.residentProcessCount -eq 0) {
  $scheduled = Read-Json (Join-Path $work 'quiet.out')
  $history = Read-Json (Join-Path $work 'quiet-history.out')
  $match = @($history.history | Where-Object { $_.tag -ceq $scheduled.tag -and $_.group -ceq $group })
  Check ($history.ok -and $history.aumid -ceq $aumid -and $scheduled.tag -cmatch '^[a-f0-9]{16}$' -and $match.Count -eq 1) 'Legacy quiet-hours evidence does not match the scoped Windows history'
  $result.steps.quietHours = $quiet
 }
}
function Ensure-Installed($manifest) {
 if (Test-Path -LiteralPath $key) {
  Check ((Get-ItemProperty -LiteralPath $key).InstallLocation -ceq $app) 'Scoped install identity mismatch'
  Check ((Test-Path -LiteralPath $exe -PathType Leaf) -and (Test-Path -LiteralPath $bridge -PathType Leaf)) 'Scoped install is incomplete'
 } else {
  Check (-not (Test-Path -LiteralPath $app)) 'Unregistered install directory requires reconciliation'
  if (-not (Test-Path -LiteralPath $installer)) {
   Build-ScopedInstaller $stage $installer $manifest.appVersion 'nsis'
  } else {
   $priorPayload = if ($result.steps.payload) { $result.steps.payload } elseif ($result.steps.installer) { $result.steps.installer } else { (Read-Json (Join-Path $work 'receipt.json')).steps.payload }
   Check ((Get-FileHash -LiteralPath $installer).Hash -ieq $priorPayload.scopedInstallerSha256) 'Retained isolated installer hash mismatch'
  }
  $result.steps.installer = @{ scopedInstallerSha256=(Get-FileHash -LiteralPath $installer).Hash.ToLowerInvariant() }
  Save
  Start-App install $installer '/S'
  Wait-App install
  Check ((Get-ItemProperty -LiteralPath $key).InstallLocation -ceq $app) 'Unexpected install location'
 }
 $installedLicenseHash = (Get-FileHash -LiteralPath (Join-Path $app 'THIRD_PARTY_LICENSES.txt')).Hash.ToLowerInvariant()
 Check ($installedLicenseHash -ceq $manifest.components.licenseBundleSha256) 'Installed licence bundle differs from the manifest'
 $result.steps.payload = [ordered]@{ releaseInstallerSha256=$manifest.installerSha256; scopedInstallerSha256=(Get-FileHash -LiteralPath $installer).Hash.ToLowerInvariant(); installedLicenseSha256=$installedLicenseHash }
 if (-not $result.steps.installed -and $Mode -notin @('Document','Browser')) {
  if ($result.steps.reconciled.priorInstall -and (Test-Path -LiteralPath $userData)) {
   $result.steps.installed = $result.steps.reconciled.priorInstall
  } else {
   Start-App seed $exe ('seed-and-verify-v18 --baseDir "'+$userData+'"')
   Wait-App seed 40
   $seed = Read-Json (Join-Path $log 'seed.out')
   Check ($seed.ok -and $seed.edgeChecked) 'Ordinary-user fixture could not seed'
   $result.steps.installed = [ordered]@{ordinaryUser=$true; edge=$true; schema=$seed.schemaUserVersion}
  }
 }
 Save
}
function Set-ScopedNotificationSwitch([bool]$enabled) {
 Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
 $identityKey = "HKCU:\Software\Classes\AppUserModelId\$aumid"
 Check ((Get-ItemProperty -LiteralPath $identityKey).DisplayName -ceq $notificationName) 'Notification registration does not match the test app'
 $condition = [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::NameProperty,$notificationName)
 # Windows Settings can append a numeric identifier to the app's AutomationId.
 $switchId = '^' + [regex]::Escape($aumid) + '[0-9]*_ToggleSwitch$'
 $desktop.ShellExecute('ms-settings:notifications','','','open',1)
 $deadline = [DateTimeOffset]::UtcNow.AddSeconds(10)
 do {
  $matches = @(
   foreach ($process in @(Get-Process SystemSettings -ErrorAction SilentlyContinue)) {
    $pidCondition = [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::ProcessIdProperty,$process.Id)
    $windows = [Windows.Automation.AutomationElement]::RootElement.FindAll('Children',$pidCondition)
    $handle = $process.MainWindowHandle
    if ($windows.Count -eq 0 -and $handle -and $handle -ne [IntPtr]::Zero) {
     try { $windows = @([Windows.Automation.AutomationElement]::FromHandle($handle)) }
     catch [Windows.Automation.ElementNotAvailableException] { continue }
    }
    foreach ($window in $windows) {
     $window.FindAll('Descendants',$condition) | Where-Object { $_.Current.AutomationId -cmatch $switchId }
    }
   }
  )
  if ($matches.Count -gt 1) { return $false }
  if ($matches.Count -eq 1) {
   $pattern = $null
   if (-not $matches[0].TryGetCurrentPattern([Windows.Automation.TogglePattern]::Pattern,[ref]$pattern) -or
    -not $matches[0].Current.IsEnabled -or $pattern.Current.ToggleState -eq 'Indeterminate') { return $false }
   if (($pattern.Current.ToggleState -eq 'On') -ne $enabled) { $pattern.Toggle() }
   return $true
  }
  Start-Sleep -Milliseconds 250
 } while ([DateTimeOffset]::UtcNow -lt $deadline)
 return $false
}
function Wait-NotificationSetting($expected,$name) {
 for ($i=0; $i -lt 4; $i++) {
  $state = Read-Bridge "$name-$i" check-setting
  if ($state.ok -and $state.setting -ceq $expected) { return $true }
  Start-Sleep -Milliseconds 300
 }
 return $false
}
function Restore-ScopedNotificationSwitch {
 if (Wait-NotificationSetting Enabled restore-check) {
  $result.steps.policyRestorePending = $false
  Save
  return
 }
 if ((Set-ScopedNotificationSwitch $true) -and (Wait-NotificationSetting Enabled restored)) {
  $result.steps.policyRestorePending = $false
  Save
 }
}
function Invoke-DenialObservation {
 $origin = Open-Workspace policy-app
 Run-Driver activate $origin
 $setting = Read-Bridge denial-setting check-setting
 $automated = $false
 try {
  if ($setting.ok -and $setting.setting -ceq 'Enabled') {
   $result.steps.policyRestorePending = $true
   Save
   $automated = Set-ScopedNotificationSwitch $false
  }
  if (-not (Wait-NotificationSetting DisabledForApplication disabled)) {
   Write-Host "Windows has not blocked this app. If Settings automation is unavailable, turn off only '$notificationName' and resume."
   return
  }
  Run-Driver denied $origin '' (Join-Path $log 'denied.json')
  $denied = Read-Json (Join-Path $log 'denied.out')
  $snapshot = Read-Bridge denied-queue query-history
  Check ($snapshot.ok -and @($snapshot.scheduled | Where-Object { $_.tag -ceq $denied.tag -and $_.group -ceq $group }).Count -eq 0) 'Denied toast unexpectedly queued'
  $result.steps.denial = $denied | Select-Object setting,inAppAvailable,nativeAttempted,deliveryObserved,cancelledBeforeReenable,
   @{ Name='settingsAutomation'; Expression={ $automated } }
  $result.steps.policyRestorePending = $true
  Save
 } finally {
  if ($result.steps.policyRestorePending) { Restore-ScopedNotificationSwitch }
  Stop-Workspace
 }
}
function Wait-OfflineDue([DateTimeOffset]$due) {
 $started = [DateTimeOffset]::UtcNow
 $previous = $started
 $maxGap = 0
 $samples = 0
 Check ($due -gt $started -and $due -lt $started.AddSeconds(60)) 'Offline wait did not start before the due time'
 do {
  Check (Test-Offline) 'A network adapter or default route became active during the offline check'
  $now = [DateTimeOffset]::UtcNow
  $maxGap = [Math]::Max($maxGap, ($now - $previous).TotalSeconds)
  $previous = $now
  $samples++
  if ($now -lt $due.AddSeconds(5)) { Start-Sleep -Milliseconds 600 }
 } while ($now -lt $due.AddSeconds(5))
 Check ($maxGap -lt 5 -and $samples -ge 3) 'Offline sampling was interrupted'
 return @{sampleCount=$samples; maximumSampleGapSeconds=$maxGap; firstSampleUtc=$started; lastSampleUtc=$now}
}
function Invoke-OfflineObservation {
 $armFile = Join-Path $log 'offline.json'
 $origin = Open-Workspace offline-app
 Run-Driver offline $origin ($hash.Substring(0,16)) $armFile
 Stop-Workspace
 $arm = Read-Json $armFile
 $pending = Read-Bridge offline-pending query-history
 Check ($pending.ok -and @($pending.scheduled | Where-Object { $_.tag -ceq $arm.closedTag -and $_.group -ceq $group }).Count -eq 1) 'Offline reminder was not queued exactly once'
 $network = Wait-OfflineDue ([DateTimeOffset]$arm.dueAtUtc)
 Check (@(Processes).Count -eq 0) 'AcademIQ was resident during offline collection'
 $history = Read-Bridge offline-history query-history
 Check ((Test-Offline) -and $history.ok) 'Offline history readback was unavailable'
 $delivery = @($history.history | Where-Object { $_.tag -ceq $arm.closedTag -and $_.group -ceq $group }).Count
 $queued = @($history.scheduled | Where-Object { $_.tag -ceq $arm.closedTag -and $_.group -ceq $group }).Count
 $result.steps.offlineClosed = @{ historyMatches=$delivery; scheduleMatches=$queued; residentProcessCount=0; network=$network; armFile=(Split-Path -Leaf $log)+'\offline.json' }
 Save
}
function Invoke-AwakeObservation {
 $armPath = Join-Path $log 'awake.json'
 $origin = Open-Workspace awake-app
 Run-Driver awake $origin ($hash.Substring(0,16)) $armPath
 $arm = Read-Json $armPath
 $launcher = @(Processes | Where-Object Name -eq 'AcademIQ.exe')
 Check ($launcher.Count -eq 1) 'Ordinary installed launcher unavailable before the due time'
 At-Due ([DateTimeOffset]$arm.dueAtUtc)
 $stillRunning = @(Processes | Where-Object ProcessId -eq $launcher[0].ProcessId)
 Check ($stillRunning.Count -eq 1) 'Installed launcher stopped during the due-time observation'
 $history = Read-Bridge awake-history query-history
 $matched = @($history.history | Where-Object { $_.tag -ceq $arm.closedTag -and $_.group -ceq $group })
 $scheduled = @($history.scheduled | Where-Object { $_.tag -ceq $arm.closedTag -and $_.group -ceq $group })
 Check ($history.ok -and $matched.Count -eq 1 -and $scheduled.Count -eq 0) 'Expected one scheduled notification to reach Windows history with the app running'
 $result.steps.awakeDue = @{ historyMatches=1; scheduleMatches=0; sameLauncherAcrossDue=$true }
 Stop-Workspace
 Save
}
function Invoke-PhysicalObservation {
 $powerScript = Join-Path $root 'tools\verify_winrt_power_transition.ps1'
 if (-not $result.steps.sleepArm) {
  $result.steps.sleepArm = @{ attemptId=[Guid]::NewGuid().ToString('N').Substring(0,16); offlineAtStart=(Test-Offline) }
  $result.stage = 'ARMING_PHYSICAL_SLEEP'
  Save
 }
 $id = $result.steps.sleepArm.attemptId
 Check ($id -cmatch '^[a-f0-9]{16}$') 'Invalid physical attempt identity'
 $armFile = Join-Path $work "physical-$id.json"
 $powerWork = Join-Path $root ".academiq-local\power-transition\$id"
 $armPath = Join-Path $powerWork 'armed.json'
 if (-not (Test-Path -LiteralPath $armPath)) {
  if (-not (Test-Path -LiteralPath $armFile)) {
   $origin = Open-Workspace physical-app
   Run-Driver physical $origin ($hash.Substring(0,16)) $armFile
  }
  Stop-Workspace
  # Stream redirection works in Windows PowerShell 5.1 without setting an action preference.
  $null = & $powerScript -Action Arm -AttemptId $id -Transition Sleep -ExePath $exe -InstalledWorkflowReceipt $armFile 6>$null
 }
 $arm = Read-Json $armPath
 $due = [DateTimeOffset]$arm.dueAtUtc
 $result.stage = 'AWAITING_PHYSICAL_SLEEP'
 Save
 if ($due -gt [DateTimeOffset]::UtcNow) {
  $localDue = $due.ToLocalTime().ToString('HH:mm:ss')
  if ($ArmOnly) {
   Write-Host "Windows queued the reminder. Choose Sleep now, wake after $localDue, then run the same command to collect."
   return
  }
  Write-Host "Choose Sleep now, then leave the keyboard and mouse untouched until after $localDue. Collection runs automatically."
  $collectAt = $due.AddSeconds(8)
  $waitMs = [Math]::Ceiling(($collectAt - [DateTimeOffset]::UtcNow).TotalMilliseconds)
  if ($waitMs -gt 0) { Start-Sleep -Milliseconds $waitMs }
  if ([DateTimeOffset]::UtcNow -gt $collectAt.AddSeconds(4)) { Start-Sleep -Seconds 5 }
 }
 $observedFile = Join-Path $powerWork 'observed.json'
 $observed = if (Test-Path -LiteralPath $observedFile) { Read-Json $observedFile } else {
  (& $powerScript -Action Collect -AttemptId $id) | ConvertFrom-Json
 }
 $result.steps.sleep = $observed
 if (-not $observed.powerIntervalSpansDue -and $observed.powerWindow.reason) {
  Write-Host "Physical sleep is unverified. Windows power result: $($observed.powerWindow.reason)."
 }
 $result.steps.sleepNetwork = @{ offlineAtArm=$result.steps.sleepArm.offlineAtStart; offlineAfterWake=(Test-Offline); whileAsleep='UNOBSERVED' }
 Save
 if (-not $result.steps.wakeRecovery) {
  if ($observed.nativeObservation -in @('MATCHED_ACTION_CENTER_HISTORY','MATCH_NOT_OBSERVED')) {
   $origin = Open-Workspace wake-app
   $history = if ($observed.nativeObservation -eq 'MATCHED_ACTION_CENTER_HISTORY') { 'observed' } else { 'not-observed' }
   Run-Driver observation-restart $origin $history $armFile
   $result.steps.wakeRecovery = Read-Json (Join-Path $log 'observation-restart.out')
   Stop-Workspace
   Save
  }
 }
}
try {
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
 $manifest = Read-Json (Join-Path $release 'release-manifest.json')
 $licenseHash = $manifest.components.licenseBundleSha256
 Check ($licenseHash -cmatch '^[0-9a-f]{64}$') 'Release manifest is missing the licence bundle'
 $result.installerSha256 = $manifest.installerSha256
 Check ((Get-FileHash -LiteralPath (Join-Path $release $manifest.installerFile)).Hash -ieq $manifest.installerSha256) 'Release installer hash mismatch'
 if ($Resume) { Read-Previous $manifest }
 if ($result.stage -eq 'COMPLETE' -and $result.steps.uninstall.installDirectoryRemoved -and
  -not (Test-Path -LiteralPath $app) -and -not (Test-Path -LiteralPath $key)) { return }
 $admitted = $true
 Save
 if ($Mode -eq 'Acceptance') {
  Invoke-BoundedAcceptance $manifest
  return
 }
 Ensure-Installed $manifest
 $result.stage = 'PRODUCT_WORKFLOW'
 Save
 if ($Mode -eq 'Closure') {
  Stop-Workspace
  if ($result.steps.policyRestorePending) { Restore-ScopedNotificationSwitch }
  $offlineNow = $Offline -and (Test-Offline)
  if ($Offline -and -not $offlineNow) { Write-Host 'Networking is active. The offline check has been deferred.' }
  if ($offlineNow -and -not $result.steps.offlineClosed) { Invoke-OfflineObservation }
  if ($result.steps.offlineClosed -and $result.steps.offlineClosed.historyMatches -in @(0,1) -and $result.steps.offlineClosed.scheduleMatches -eq 0 -and
   -not $result.steps.offlineRecovery -and -not $result.steps.sleepArm) {
   Check ($result.steps.offlineClosed.armFile -cmatch '^run-[a-f0-9]{8}\\offline\.json$') 'Invalid offline receipt path'
   $armPath = Join-Path $work $result.steps.offlineClosed.armFile
   $origin = Open-Workspace offline-restart
   $offlineHistory = if ($result.steps.offlineClosed.historyMatches -eq 1) { 'observed' } else { 'not-observed' }
   Run-Driver observation-restart $origin $offlineHistory $armPath
   $result.steps.offlineRecovery = Read-Json (Join-Path $log 'observation-restart.out')
   $result.steps.offlineRecovery | Add-Member -NotePropertyName offlineAtReadback -NotePropertyValue (Test-Offline)
   Stop-Workspace
   Save
  }
  if ($Physical -and (-not $Offline -or $offlineNow) -and $result.steps.sleep -and
   (-not $result.steps.sleep.powerIntervalSpansDue -or $result.steps.sleep.runningAcademIQProcessCount -ne 0)) {
   $result.steps.previousSleepAttempts = @($result.steps.previousSleepAttempts | Where-Object { $_ }) + @($result.steps.sleep)
   foreach ($field in @('sleepArm','sleep','sleepNetwork','wakeRecovery')) { $result.steps.Remove($field) }
   Save
  }
  $canArm = $Physical -and (-not $Offline -or $offlineNow)
  if (($canArm -or $result.steps.sleepArm) -and (-not $result.steps.sleep -or -not $result.steps.wakeRecovery)) { Invoke-PhysicalObservation }
  if ($ArmOnly -and $result.steps.sleepArm -and -not $result.steps.sleep) { return }
  if ($VerifyLocalAI -and -not $result.steps.localAI) {
   Stop-Workspace
   $origin = Open-Workspace ai-workspace
   Run-Driver local-ai $origin $manifest.components.modelSha256
   $result.steps.localAI = Read-Json (Join-Path $log 'local-ai.out')
   Stop-Workspace
   Save
  }
  if ($VerifyAwake -and -not $result.steps.awakeDue) { Invoke-AwakeObservation }
  if (-not $result.steps.denial -and -not ($result.steps.sleepArm -and -not $result.steps.sleep)) {
   Invoke-DenialObservation
  }
  $remaining = @()
  if (-not $result.steps.denial) { $remaining += 'WINDOWS_APP_DENIAL' }
  if ($result.steps.policyRestorePending) { $remaining += 'SCOPED_NOTIFICATION_SETTING_RESTORE' }
  if (-not $result.steps.quietHours) { $remaining += 'DO_NOT_DISTURB_OBSERVATION' }
  if (-not $result.steps.offlineRecovery.observedByProduct -or $result.steps.offlineClosed.historyMatches -ne 1) {
   $remaining += 'CLOSED_APP_OFFLINE_DELIVERY'
  }
  if (-not $result.steps.sleep.powerIntervalSpansDue -or $result.steps.sleep.runningAcademIQProcessCount -ne 0 -or -not $result.steps.wakeRecovery) {
   $remaining += 'PHYSICAL_SLEEP_AND_RECOVERY'
  }
  $result.remaining = $remaining
  $result.stage = if ($remaining.Count) { 'PAUSED' } else { 'COMPLETE' }
  return
 }
 if ($Mode -eq 'Sleep') {
  Invoke-PhysicalObservation
  $result.stage = if ($result.steps.sleep.powerIntervalSpansDue -and $result.steps.wakeRecovery) { 'COMPLETE' } else { 'UNVERIFIED' }
  return
 }
 $origin = Open-Workspace start
 if ($Mode -eq 'Document') {
  Run-Driver local-document $origin
  $result.steps.localDocument = Read-Json (Join-Path $log 'local-document.out')
  $result.steps.installed = [ordered]@{ordinaryUser=$true; initialSetupThroughProduct=$true}
  $result.stage = 'COMPLETE'
  return
 }
 if ($Mode -eq 'Browser') {
  $driver = Join-Path $root 'tests\portable\installed_reminder_workflow.cjs'
  $node = Join-Path $app 'runtime\node.exe'
  Start-App browser $node ('"'+$driver+'" document-browser '+$origin+' "'+(Join-Path $log 'armed.json')+'"')
  Wait-App browser 55
  $result.steps.documentBrowser = Read-Json (Join-Path $log 'browser.out')
  $result.steps.installed = [ordered]@{ordinaryUser=$true; initialSetupThroughProduct=$true}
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
  if ($admitted) { Stop-Workspace }
  if ($admitted -and ($Mode -ne 'Closure' -or $result.stage -eq 'COMPLETE') -and
    (Test-Path -LiteralPath $key) -and (Test-Path -LiteralPath (Join-Path $app 'uninstall.exe'))) {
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
   if ($Mode -eq 'Acceptance' -and $result.steps.nativeIdentity) {
    $shortcut = Join-Path ([Environment]::GetFolderPath('Programs')) ("AcademIQ PerUser $aumid.lnk")
    Check (-not (Test-Path -LiteralPath $shortcut)) 'Scoped uninstall left the native shortcut'
    Check ((Get-FileHash -LiteralPath (Join-Path $userData 'desktop-preferences.sqlite')).Hash -ceq $result.steps.preferencesBeforeUninstall) 'Uninstall changed private user preferences'
    $result.steps.uninstall.shortcutRemoved = $true
    $result.steps.uninstall.userPreferencesUnchanged = $true
   }
  }
 } catch {
  $result.stage='STOP'
  $result.cleanupFailure=$_.Exception.Message
 }
 try {
  if ($admitted) { Save }
 } finally { $lock.Dispose() }
 Write-Host "Windows verification: $($result.stage). Receipt: $statePath"
 if ($result.remaining) { Write-Host ('Pending: ' + ($result.remaining -join ', ')) }
 if ($result.stage -eq 'STOP') {
  throw ((@($result.failure, $result.cleanupFailure) | Where-Object { $_ }) -join ' / ')
 }
}
