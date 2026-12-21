[CmdletBinding()]
param(
  [ValidateSet('Arm', 'Collect', 'Reconcile', 'Cleanup', 'SelfTest')]
  [string]$Action = 'SelfTest',
  [ValidatePattern('^[a-f0-9]{16}$')]
  [string]$AttemptId,
  [ValidateSet('Sleep', 'Restart')]
  [string]$Transition = 'Sleep',
  [ValidateRange(60, 300)]
  [int]$DelaySeconds = 90,
  [string]$ExePath,
  [string]$InstalledWorkflowReceipt,
  [switch]$ObservedInActionCenter
)

$ErrorActionPreference = 'Stop'
$principal = [Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw 'Run the engineering drill from Administrator PowerShell.'
}
$RepoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$BridgePs1 = Join-Path $RepoRoot 'src\portable\packaging\WinRtNotificationBridge.ps1'

function Find-PowerInterval($Mode, $ArmedAt, $DueAt, $CollectedAt, $OriginalBoot, $CurrentBoot, $Intervals) {
  if ($DueAt -le $ArmedAt -or $CollectedAt -lt $DueAt) { return }
  foreach ($interval in $Intervals) {
    if ($interval.Start -lt $ArmedAt -or $interval.Start -ge $DueAt -or
        $interval.End -le $DueAt -or $interval.End -gt $CollectedAt) { continue }
    if ($interval.Source -eq 'KERNEL_POWER_MODERN_STANDBY' -and
        ($interval.LowPowerResidencyUs -le 0 -or $interval.LowPowerResidencyUs -gt $interval.DurationUs)) { continue }
    if ($Mode -eq 'Sleep' -and $OriginalBoot -eq $CurrentBoot) { return $interval }
    if ($Mode -eq 'Restart' -and $CurrentBoot -gt $OriginalBoot -and $interval.End -eq $CurrentBoot) { return $interval }
  }
}

function Get-PowerWindowDiagnostic($ArmedAt, $DueAt, $CollectedAt, $Intervals, $Match) {
  $reason = 'NO_COMPLETE_INTERVAL'
  $record = $Match
  if ($Match) {
    $reason = 'SPANS_DUE'
  } else {
    $record = $Intervals | Where-Object { $_.Start -ge $ArmedAt -and $_.End -le $CollectedAt } |
      Sort-Object @{ Expression = { [Math]::Abs(($_.End - $DueAt).TotalSeconds) } } | Select-Object -First 1
    if ($record) {
      if ($record.End -le $DueAt) { $reason = 'ENDED_BEFORE_DUE' }
      elseif ($record.Start -ge $DueAt) { $reason = 'STARTED_AFTER_DUE' }
      elseif ($record.Source -eq 'KERNEL_POWER_MODERN_STANDBY' -and
        ($record.LowPowerResidencyUs -le 0 -or $record.LowPowerResidencyUs -gt $record.DurationUs)) {
        $reason = 'UNVERIFIED_LOW_POWER_RESIDENCY'
      } else { $reason = 'TRANSITION_NOT_VERIFIED' }
    }
  }
  $result = [ordered]@{ reason=$reason }
  if ($record) {
    $result.source = $record.Source
    $result.startUtc = $record.Start.ToUniversalTime().ToString('o')
    $result.endUtc = $record.End.ToUniversalTime().ToString('o')
    $result.entryRecordId = $record.EntryRecordId
    $result.exitRecordId = $record.RecordId
    $result.exitReasonCode = $record.ExitReasonCode
    $result.lowPowerResidencyUs = $record.LowPowerResidencyUs
    $result.durationUs = $record.DurationUs
  }
  return $result
}

function Get-DeliveryObservation($History, [string]$Tag, [string]$Group) {
  if (-not $History.ok) { return 'HISTORY_UNAVAILABLE' }
  $matchingHistory = @($History.history | Where-Object { $_.tag -eq $Tag -and $_.group -eq $Group })
  $matchingSchedule = @($History.scheduled | Where-Object { $_.tag -eq $Tag -and $_.group -eq $Group })
  if ($matchingHistory.Count -gt 1) { return 'DUPLICATE_HISTORY' }
  if ($matchingSchedule.Count -gt 0) { return 'STILL_SCHEDULED' }
  if ($matchingHistory.Count -eq 1) { return 'MATCHED_ACTION_CENTER_HISTORY' }
  return 'MATCH_NOT_OBSERVED'
}

function Get-ModernStandbyIntervals($events) {
  $entry = $null
  foreach ($event in $events | Sort-Object RecordId) {
    if ($event.Id -eq 506) { $entry = $event; continue }
    if ($event.Id -ne 507 -or -not $entry) { continue }
    if ($event.Time -gt $entry.Time) {
      [pscustomobject]@{
        Start=$entry.Time; End=$event.Time; Source='KERNEL_POWER_MODERN_STANDBY'
        EntryRecordId=$entry.RecordId; RecordId=$event.RecordId; LowPowerResidencyUs=$event.Residency
        DurationUs=$event.Duration; ExitReasonCode=$event.ExitReasonCode
      }
    }
    $entry = $null
  }
}

if ($Action -eq 'SelfTest') {
  $armed = [DateTimeOffset]'2030-01-01T00:00:00Z'
  $due = $armed.AddSeconds(90)
  $after = $due.AddMinutes(1)
  $boot = $armed.AddHours(-1)
  $sleep = @{ Start = $due.AddSeconds(-30); End = $due.AddSeconds(30) }
  $badSleep = @{ Start = $due.AddSeconds(1); End = $after }
  $toast = @{ tag = 'same-tag'; group = 'probe' }
  $unrelated = @{ tag = 'same-tag'; group = 'unrelated' }
  $entry = [pscustomobject]@{ Id=506; RecordId=1; Time=$sleep.Start }
  $exit = [pscustomobject]@{ Id=507; RecordId=2; Time=$sleep.End; Residency=500000; Duration=60000000 }
  $noResidency = [pscustomobject]@{ Id=507; RecordId=3; Time=$sleep.End; Residency=0; Duration=60000000 }
  $unpairedExit = [pscustomobject]@{ Id=507; RecordId=4; Time=$sleep.End; Residency=500000; Duration=60000000 }
  $earlyExit = [pscustomobject]@{ Id=507; RecordId=5; Time=$due.AddSeconds(-20); Residency=0; Duration=10000000; ExitReasonCode=31 }
  $short = @(Get-ModernStandbyIntervals @($entry,$earlyExit))
  $screenOff = @(Get-ModernStandbyIntervals @($entry,$noResidency))
  $cases = [ordered]@{
    SleepSpansDue = [bool](Find-PowerInterval Sleep $armed $due $after $boot $boot @($sleep))
    AwakeAtDue = -not (Find-PowerInterval Sleep $armed $due $after $boot $boot @($badSleep))
    RebootCannotCountAsSleep = -not (Find-PowerInterval Sleep $armed $due $after $boot $sleep.End @($sleep))
    RestartSpansDue = [bool](Find-PowerInterval Restart $armed $due $after $boot $sleep.End @($sleep))
    NoBootChangeCannotCountAsRestart = -not (Find-PowerInterval Restart $armed $due $after $boot $boot @($sleep))
    EarlyCollection = -not (Find-PowerInterval Sleep $armed $due $due.AddSeconds(-1) $boot $boot @($sleep))
    ExactHistoryMatch = (Get-DeliveryObservation @{ ok = $true; history = @($toast, $unrelated) } 'same-tag' 'probe') -eq 'MATCHED_ACTION_CENTER_HISTORY'
    UnrelatedHistory = (Get-DeliveryObservation @{ ok = $true; history = @($unrelated) } 'same-tag' 'probe') -eq 'MATCH_NOT_OBSERVED'
    DuplicateHistory = (Get-DeliveryObservation @{ ok = $true; history = @($toast, $toast) } 'same-tag' 'probe') -eq 'DUPLICATE_HISTORY'
    QueryFailureCannotCountAsMiss = (Get-DeliveryObservation @{ ok = $false } 'same-tag' 'probe') -eq 'HISTORY_UNAVAILABLE'
    RetainedScheduleCannotCountAsDelivery = (Get-DeliveryObservation @{ ok = $true; history = @($toast); scheduled = @($toast) } 'same-tag' 'probe') -eq 'STILL_SCHEDULED'
    ModernStandbySpansDue = [bool](Find-PowerInterval Sleep $armed $due $after $boot $boot @(Get-ModernStandbyIntervals @($exit,$entry)))
    ModernStandbyRequiresPositiveResidency = -not (Find-PowerInterval Sleep $armed $due $after $boot $boot $screenOff)
    ModernStandbyDoesNotReuseEntry = @(Get-ModernStandbyIntervals @($entry,$noResidency,$unpairedExit)).Count -eq 1
    ScreenOffExplainedWithoutCredit = (Get-PowerWindowDiagnostic $armed $due $after $screenOff $null).reason -eq 'UNVERIFIED_LOW_POWER_RESIDENCY'
    EarlyWakeExplainedWithoutCredit = (Get-PowerWindowDiagnostic $armed $due $after $short $null).reason -eq 'ENDED_BEFORE_DUE'
    MissingPowerEvidenceIsExplicit = (Get-PowerWindowDiagnostic $armed $due $after @() $null).reason -eq 'NO_COMPLETE_INTERVAL'
  }
  $failed = @($cases.Keys | Where-Object { -not $cases[$_] })
  [ordered]@{ passed = $cases.Count - $failed.Count; total = $cases.Count; failed = $failed } | ConvertTo-Json -Compress
  if ($failed.Count) { throw 'Power drill self-test failed' }
  return
}

$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
if ($Action -eq 'Arm' -and $AttemptId -and -not $InstalledWorkflowReceipt) {
  throw 'An explicit arm ID is reserved for an installed workflow receipt.'
}
if ($Action -ne 'Arm' -and -not $AttemptId) { throw 'Provide the attempt ID printed by Arm.' }
if ($Action -eq 'Arm' -and -not $AttemptId) { $AttemptId = [Guid]::NewGuid().ToString('N').Substring(0, 16) }

$directory = Join-Path $RepoRoot ".academiq-local\power-transition\$AttemptId"
$preparedPath = Join-Path $directory 'prepared.json'
$armedPath = Join-Path $directory 'armed.json'
$observedPath = Join-Path $directory 'observed.json'
$aumid = "AcademIQ.PerUser.PowerDrill.$AttemptId"
$tag = $AttemptId
$group = 'aq-power-drill'
$observeInstalled = $false
$observedInstallDir = $null
$bridgeHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $BridgePs1).Hash
$scriptHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $PSCommandPath).Hash

function Write-Receipt([string]$Path, $Receipt) {
  $pending = "$Path.$([Guid]::NewGuid().ToString('N')).pending"
  [IO.File]::WriteAllText($pending, ($Receipt | ConvertTo-Json -Depth 6), [Text.UTF8Encoding]::new($false))
  [IO.File]::Move($pending, $Path)
}

function Invoke-Bridge([string]$Operation, [string[]]$Arguments = @()) {
  foreach ($pending in @(Get-ChildItem -LiteralPath $directory -Filter '*.submitted.json')) {
    $settled = $pending.FullName.Replace('.submitted.json', '.json')
    if (-not (Test-Path -LiteralPath $settled)) { throw 'A previous WinRT call has an unsettled receipt.' }
  }
  $stem = "bridge-$Operation-$([Guid]::NewGuid().ToString('N'))"
  $replyPath = Join-Path $directory "$stem.json"
  $nativeTemp = Join-Path $directory 'native-tmp'
  [void][IO.Directory]::CreateDirectory($nativeTemp)
  $request = @{
    bridgePath = $BridgePs1; bridgeHash = $bridgeHash; replyPath = $replyPath
    sid = $identity.User.Value; temp = $nativeTemp
    action = $Operation; aumid = $aumid; arguments = $Arguments
  } | ConvertTo-Json -Compress
  $request64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($request))
  $child = @'
$ErrorActionPreference = 'Stop'
$request = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('__REQUEST__')) | ConvertFrom-Json
$user = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = [Security.Principal.WindowsPrincipal]::new($user)
$administrator = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
$receipt = [ordered]@{ sameAccount = ($user.User.Value -eq $request.sid); administrator = $administrator }
try {
  if (-not $receipt.sameAccount -or $administrator) { throw 'BRIDGE_TOKEN_MISMATCH' }
  if ((Get-FileHash -Algorithm SHA256 -LiteralPath $request.bridgePath).Hash -ne $request.bridgeHash) {
    throw 'BRIDGE_CONTENT_MISMATCH'
  }
  $env:TEMP = $request.temp
  $env:TMP = $request.temp
  $bridgeArgs = @{ Action = $request.action; Aumid = $request.aumid }
  for ($i = 0; $i -lt $request.arguments.Count; $i += 2) {
    $bridgeArgs.Add($request.arguments[$i].Substring(1), $request.arguments[$i + 1])
  }
  $response = & $request.bridgePath @bridgeArgs
  $receipt.reply = $response | Out-String | ConvertFrom-Json
} catch { $receipt.error = $_.Exception.Message }
$pending = $request.replyPath + '.pending'
[IO.File]::WriteAllText($pending, ($receipt | ConvertTo-Json -Depth 8), [Text.UTF8Encoding]::new($false))
[IO.File]::Move($pending, $request.replyPath)
'@
  $code = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($child.Replace('__REQUEST__', $request64)))
  $shell = New-Object -ComObject Shell.Application
  $location = 0
  $rootLocation = 0
  $window = 0
  $desktop = $shell.Windows().FindWindowSW([ref]$location, [ref]$rootLocation, 8, [ref]$window, 1).Document.Application
  if (-not $desktop) { throw 'Interactive Explorer desktop unavailable.' }
  Write-Receipt (Join-Path $directory "$stem.submitted.json") @{
    action = $Operation; submittedAtUtc = [DateTimeOffset]::UtcNow.ToString('o')
  }
  $desktop.ShellExecute("$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe",
    "-NoProfile -NonInteractive -EncodedCommand $code", $RepoRoot, 'open', 0)
  $until = [DateTimeOffset]::UtcNow.AddSeconds(12)
  while (-not (Test-Path -LiteralPath $replyPath) -and [DateTimeOffset]::UtcNow -lt $until) {
    Start-Sleep -Milliseconds 100
  }
  if (-not (Test-Path -LiteralPath $replyPath)) {
    throw "WinRT $Operation did not settle. Preserve attempt $AttemptId."
  }
  $receipt = Get-Content -Raw -LiteralPath $replyPath | ConvertFrom-Json
  if ($receipt.error -or $receipt.administrator -ne $false -or $receipt.sameAccount -ne $true) {
    throw "WinRT $Operation ordinary-user call failed: $($receipt.error)"
  }
  $reply = $receipt.reply
  if ($reply.action -ne $Operation -or $reply.aumid -ne $aumid) { throw "Unexpected WinRT $Operation reply." }
  return $reply
}

function Get-AcademIQProcesses {
  Get-CimInstance Win32_Process -Filter "Name LIKE 'AcademIQ%.exe' OR Name = 'node.exe' OR Name = 'v16_custody_worker.exe'" -OperationTimeoutSec 5 |
    Where-Object {
      if ($observedInstallDir) {
        $_.ExecutablePath -and $_.ExecutablePath.StartsWith($observedInstallDir + '\', [StringComparison]::OrdinalIgnoreCase)
      } else {
        $_.Name -like 'AcademIQ*.exe' -or $_.Name -eq 'v16_custody_worker.exe' -or
        $_.CommandLine -match 'installed_app_workload\.cjs|workspace_cli\.cjs' -or
        ($_.ExecutablePath -and $_.ExecutablePath.StartsWith($RepoRoot + '\', [StringComparison]::OrdinalIgnoreCase))
      }
    }
}

function Get-BootTime {
  return [DateTimeOffset]((Get-CimInstance Win32_OperatingSystem -OperationTimeoutSec 5).LastBootUpTime)
}

function Read-PowerEvents($filter) {
  try { Get-WinEvent -FilterHashtable $filter -MaxEvents 32 -ErrorAction Stop }
  catch { if ($_.FullyQualifiedErrorId -notlike 'NoMatchingEventsFound*') { throw } }
}

function Get-PowerIntervals($Mode, $Start, $End, $Boot) {
  $filter = @{ LogName = 'System'; StartTime = $Start.LocalDateTime; EndTime = $End.LocalDateTime }
  if ($Mode -eq 'Sleep') {
    $filter.ProviderName = 'Microsoft-Windows-Power-Troubleshooter'
    $filter.Id = 1
  } else {
    $filter.ProviderName = 'Microsoft-Windows-Kernel-General'
    $filter.Id = 13
  }
  foreach ($event in @(Read-PowerEvents $filter)) {
    if ($Mode -eq 'Restart') {
      if ([DateTimeOffset]$event.TimeCreated -lt $Boot) {
        [pscustomobject]@{ Start = [DateTimeOffset]$event.TimeCreated; End = $Boot; RecordId = $event.RecordId; Source='KERNEL_GENERAL' }
      }
    } else {
      $data = @{}
      foreach ($field in ([xml]$event.ToXml()).Event.EventData.Data) { $data[$field.Name] = $field.'#text' }
      $sleepAt = [DateTimeOffset]::MinValue
      $wakeAt = [DateTimeOffset]::MinValue
      if ([DateTimeOffset]::TryParse($data.SleepTime, [ref]$sleepAt) -and
          [DateTimeOffset]::TryParse($data.WakeTime, [ref]$wakeAt)) {
        [pscustomobject]@{ Start = $sleepAt; End = $wakeAt; RecordId = $event.RecordId; Source='POWER_TROUBLESHOOTER' }
      }
    }
  }
  if ($Mode -eq 'Sleep') {
    $filter.ProviderName = 'Microsoft-Windows-Kernel-Power'
    $filter.Id = @(506,507)
    $modern = @(foreach ($event in @(Read-PowerEvents $filter)) {
      $data = @{}
      foreach ($field in ([xml]$event.ToXml()).Event.EventData.Data) { $data[$field.Name] = $field.'#text' }
      [long]$residency = 0; [long]$duration = 0
      $null = [long]::TryParse($data.DripsResidencyInUs,[ref]$residency)
      $null = [long]::TryParse($data.DurationInUs,[ref]$duration)
      [pscustomobject]@{Id=$event.Id; RecordId=$event.RecordId; Time=[DateTimeOffset]$event.TimeCreated; Residency=$residency; Duration=$duration; ExitReasonCode=$data.Reason}
    })
    Get-ModernStandbyIntervals $modern
  }
}

function Clear-DrillIdentity {
  $cleanup = [ordered]@{ observedAtUtc = [DateTimeOffset]::UtcNow.ToString('o'); verified = $false; ordinaryUserBridge = $false }
  try {
    $td = Invoke-Bridge 'teardown'
    $cleanup.ordinaryUserBridge = $true
    $cleanup.verified = ($td.ok -eq $true -and $td.observationAvailable -eq $true)
    $cleanup.shortcutExists = $td.shortcutExists
    $cleanup.aumidKeyExists = $td.aumidKeyExists
    $cleanup.notifSettingsKeyExists = $td.notifSettingsKeyExists
    $cleanup.remainingScheduledCount = $td.remainingScheduledCount
    $cleanup.remainingHistoryCount = $td.remainingHistoryCount
  } finally {
    Write-Receipt (Join-Path $directory "cleanup-$([Guid]::NewGuid().ToString('N')).json") $cleanup
  }
  if (-not $cleanup.verified) { throw "Cleanup could not be verified. Retry Cleanup for attempt $AttemptId." }
}

if ($Action -eq 'Arm') {
  if ($InstalledWorkflowReceipt) {
    $workflow = Get-Content -Raw -LiteralPath $InstalledWorkflowReceipt | ConvertFrom-Json
    if ($workflow.aumid -notmatch '^AcademIQ\.PerUser\.Workflow\.[0-9a-f]{16}$' -or
        $workflow.group -notmatch '^aq[0-9a-f]{14}$' -or $workflow.closedTag -notmatch '^[0-9a-f]{16}$') {
      throw 'Use a fresh isolated installed-workflow receipt.'
    }
    $observeInstalled = $true
    $aumid = $workflow.aumid
    $tag = $workflow.closedTag
    $group = $workflow.group
  }
  if (-not $ExePath) { $ExePath = Join-Path $env:LOCALAPPDATA 'AcademIQ\AcademIQ.exe' }
  $exe = Get-Item -LiteralPath $ExePath
  if ($exe.PSIsContainer -or $exe.Name -ne 'AcademIQ.exe') { throw 'Provide the actual AcademIQ.exe path.' }
  if ($observeInstalled) { $observedInstallDir = $exe.DirectoryName }
  if (@(Get-AcademIQProcesses).Count) { throw 'Close AcademIQ before arming the drill.' }
  [void](New-Item -ItemType Directory -Path $directory)
  $prepared = [ordered]@{
    attemptId = $AttemptId; aumid = $aumid; transition = $Transition
    observeInstalled = $observeInstalled; tag = $tag; group = $group
    userSid = $identity.User.Value; administrator = $true
    bootTimeUtc = (Get-BootTime).ToUniversalTime().ToString('o')
    bridgeSha256 = $bridgeHash; drillSha256 = $scriptHash
    launcherSha256 = (Get-FileHash -Algorithm SHA256 -LiteralPath $exe.FullName).Hash
    installedDirectory = $observedInstallDir
  }
  Write-Receipt $preparedPath $prepared
  if ($observeInstalled) {
    $armedAt = [DateTimeOffset]::UtcNow
    $queue = Invoke-Bridge 'query-history'
    $matching = @($queue.scheduled | Where-Object { $_.tag -ceq $tag -and $_.group -ceq $group })
    $expected = [DateTimeOffset]$workflow.dueAtUtc
    if (-not $queue.ok -or $queue.setting -ne 'Enabled' -or $matching.Count -ne 1 -or
        [Math]::Abs((([DateTimeOffset]$matching[0].deliveryTimeUtc)-$expected).TotalSeconds) -ge 1 -or
        $expected -le [DateTimeOffset]::UtcNow.AddSeconds(25)) {
      throw 'The exact installed reminder is unavailable or too close to its due time.'
    }
    Write-Receipt $armedPath ([ordered]@{
      armedAtUtc = $armedAt.ToString('o'); dueAtUtc = $expected.ToString('o')
      setting = $queue.setting; ordinaryUserBridge = $true; runningAcademIQProcessCount = 0
    })
    Write-Host "Attempt $AttemptId. Leave AcademIQ closed across $expected, then collect with -Action Collect -AttemptId $AttemptId."
    Write-Host 'Look for the Academic reminder toast before restarting AcademIQ. Report what you saw separately from the Windows receipt.'
    return [pscustomobject]@{ attemptId = $AttemptId; dueAtUtc = $expected.ToUniversalTime().ToString('o') }
  }
  Write-Host "Attempt $AttemptId. Use Cleanup with this ID if arming or collection is interrupted."
  try {
    $reg = Invoke-Bridge 'register-identity' @('-DisplayName', 'AcademIQ Power Drill', '-ExePath', $exe.FullName)
    if (-not $reg.ok -or -not $reg.shortcutExists -or -not $reg.aumidKeyExists) { throw 'Test identity registration was not verified.' }
    $prime = Invoke-Bridge 'show-immediate' @('-Tag', 'drill-ready', '-Group', $group, '-Title', 'AcademIQ Power Drill Ready')
    if (-not $prime.ok) { throw 'WinRT priming failed.' }
    $armedAt = [DateTimeOffset]::UtcNow
    $sched = Invoke-Bridge 'schedule' @('-Tag', $tag, '-Group', $group, '-DelaySeconds', "$DelaySeconds",
      '-Title', "AcademIQ Power Drill $AttemptId", '-Body', 'Scheduled before the power transition.')
    $matching = @($sched.scheduled | Where-Object { $_.tag -eq $tag -and $_.group -eq $group })
    if (-not $sched.ok -or $sched.setting -ne 'Enabled' -or $matching.Count -ne 1) {
      throw 'WinRT did not confirm one enabled scheduled test toast.'
    }
    if (@(Get-AcademIQProcesses).Count) { throw 'AcademIQ started while arming.' }
    Write-Receipt $armedPath ([ordered]@{
      armedAtUtc = $armedAt.ToString('o'); dueAtUtc = $sched.deliveryTimeUtc
      setting = $sched.setting; ordinaryUserBridge = $true; runningAcademIQProcessCount = 0
    })
  } catch {
    $armingError = $_
    try { Clear-DrillIdentity } catch { Write-Warning $_.Exception.Message }
    throw $armingError
  }
  Write-Host "Scheduled for $($sched.deliveryTimeUtc). Leave AcademIQ closed across that time."
  Write-Host "After the authorized $Transition transition, inspect Notification Center for the toast titled 'AcademIQ Power Drill $AttemptId' before collecting."
  Write-Host "Collect with -Action Collect -AttemptId $AttemptId. Add -ObservedInActionCenter only if you saw that exact toast."
  return
}

$lock = [IO.File]::Open((Join-Path $directory 'collection.lock'), 'OpenOrCreate', 'Write', 'None')
try {
  $prepared = Get-Content -Raw -LiteralPath $preparedPath | ConvertFrom-Json
  if ($prepared.observeInstalled) {
    if ($prepared.aumid -notmatch '^AcademIQ\.PerUser\.Workflow\.[0-9a-f]{16}$' -or
        $prepared.group -notmatch '^aq[0-9a-f]{14}$' -or $prepared.tag -notmatch '^[0-9a-f]{16}$') {
      throw 'Invalid installed attempt identity.'
    }
    $observeInstalled = $true
    $aumid = $prepared.aumid
    $tag = $prepared.tag
    $group = $prepared.group
    if ($Action -eq 'Cleanup') { throw 'Use the installed app notification switch to clear this fixture. This observer only reads its queue.' }
  }
  if ($prepared.userSid -ne $identity.User.Value -or $prepared.attemptId -ne $AttemptId -or $prepared.aumid -ne $aumid) {
    throw 'Attempt identity differs. Return to the Windows account that armed this drill.'
  }
  if ($prepared.bridgeSha256 -ne $bridgeHash) { throw 'Bridge changed. Restore the pinned bridge before touching the drill identity.' }
  if ($Action -eq 'Cleanup') { Clear-DrillIdentity; return }
  if ($Action -eq 'Reconcile') {
    $armed = Get-Content -Raw -LiteralPath $armedPath | ConvertFrom-Json
    $observed = Get-Content -Raw -LiteralPath $observedPath | ConvertFrom-Json
    $start = [DateTimeOffset]$armed.armedAtUtc
    $due = [DateTimeOffset]$armed.dueAtUtc
    $collected = [DateTimeOffset]$observed.observedAtUtc
    if ($observed.attemptId -cne $AttemptId -or $observed.transition -cne $prepared.transition -or
      [DateTimeOffset]$observed.dueAtUtc -ne $due -or $start -ge $due -or $collected -le $due) {
      throw 'Recorded arm and collection identities or times disagree.'
    }
    $boot = [DateTimeOffset]$prepared.bootTimeUtc
    if ($prepared.transition -eq 'Restart' -and $observed.powerIntervalEndUtc) {
      $boot = [DateTimeOffset]$observed.powerIntervalEndUtc
    }
    $intervals = @(Get-PowerIntervals $prepared.transition $start $collected $boot)
    $match = $null
    if ($observed.powerEventRecordId) {
      $match = $intervals | Where-Object RecordId -eq $observed.powerEventRecordId | Select-Object -First 1
    }
    # The original observation owns the result. This readback explains its event window.
    [ordered]@{
      attemptId=$AttemptId; originalObservedSha256=(Get-FileHash -Algorithm SHA256 -LiteralPath $observedPath).Hash.ToLowerInvariant()
      recordedPowerIntervalSpansDue=$observed.powerIntervalSpansDue; nativeObservation=$observed.nativeObservation
      powerWindow=(Get-PowerWindowDiagnostic $start $due $collected $intervals $match)
    } | ConvertTo-Json -Depth 5
    return
  }
  if ($prepared.drillSha256 -ne $scriptHash) { throw 'Drill changed. Collect with the version that armed this attempt.' }
  if (Test-Path -LiteralPath $observedPath) { throw 'Observation already recorded. Use Cleanup to reconcile remaining state.' }
  if ($observeInstalled -and $prepared.installedDirectory) {
    $launcher = Get-Item -LiteralPath (Join-Path $prepared.installedDirectory 'AcademIQ.exe')
    if ((Get-FileHash -LiteralPath $launcher.FullName).Hash -ne $prepared.launcherSha256) { throw 'Installed launcher changed since arming.' }
    $observedInstallDir = $launcher.DirectoryName
  }
  $armed = Get-Content -Raw -LiteralPath $armedPath | ConvertFrom-Json
  $due = [DateTimeOffset]$armed.dueAtUtc
  $observedAt = [DateTimeOffset]::UtcNow
  if ($observedAt -le $due) { throw "Collection is early. Wait until $($armed.dueAtUtc)." }
  try {
    $running = @(Get-AcademIQProcesses).Count
    $boot = Get-BootTime
    $start = [DateTimeOffset]$armed.armedAtUtc
    $intervals = @(Get-PowerIntervals $prepared.transition $start $observedAt $boot)
    $interval = Find-PowerInterval $prepared.transition $start $due $observedAt ([DateTimeOffset]$prepared.bootTimeUtc) $boot $intervals
    $history = Invoke-Bridge 'query-history'
    $observation = Get-DeliveryObservation $history $tag $group
    $receipt = [ordered]@{
      attemptId = $AttemptId; transition = $prepared.transition; administrator = $true
      observedInstalledWorkflow = $observeInstalled
      dueAtUtc = $due.ToUniversalTime().ToString('o'); observedAtUtc = $observedAt.ToString('o')
      ordinaryUserBridge = $true
      powerIntervalSpansDue = [bool]$interval; powerEventRecordId = $interval.RecordId
      powerIntervalSource = $interval.Source
      powerWindow = Get-PowerWindowDiagnostic $start $due $observedAt $intervals $interval
      powerEntryRecordId = $interval.EntryRecordId; modernStandbyLowPowerResidencyUs = $interval.LowPowerResidencyUs
      powerIntervalStartUtc = $null; powerIntervalEndUtc = $null
      nativeObservation = $observation
      humanObservedInActionCenter = $null
      runningAcademIQProcessCount = $running
    }
    if ($interval) {
      $receipt.powerIntervalStartUtc = $interval.Start.ToUniversalTime().ToString('o')
      $receipt.powerIntervalEndUtc = $interval.End.ToUniversalTime().ToString('o')
    }
    if ($PSBoundParameters.ContainsKey('ObservedInActionCenter')) { $receipt.humanObservedInActionCenter = [bool]$ObservedInActionCenter }
    Write-Receipt $observedPath $receipt
    $receipt | ConvertTo-Json -Depth 4
  } finally { if (-not $observeInstalled) { Clear-DrillIdentity } }
} finally { $lock.Dispose() }
