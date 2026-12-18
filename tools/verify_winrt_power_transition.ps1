param(
  [string]$Aumid = 'AcademIQ.PerUser.PowerDrill',
  [int]$DelaySeconds = 90,
  [string]$ExePath = ''
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$BridgePs1 = Join-Path $RepoRoot 'src\portable\packaging\WinRtNotificationBridge.ps1'

if (-not $ExePath -or -not (Test-Path $ExePath)) {
  $candidates = @(
    (Join-Path $env:LOCALAPPDATA 'AcademIQ\AcademIQ.exe'),
    (Join-Path $RepoRoot '.academiq-local\release\stage\AcademIQ.exe')
  )
  $ExePath = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $ExePath -or -not (Test-Path $ExePath)) {
  throw "AcademIQ.exe not found. Run 'node tools/build_windows_release.cjs' or pass -ExePath."
}

function Invoke-Bridge([string[]]$BridgeArgs) {
  $out = & powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $BridgePs1 @BridgeArgs
  if ($LASTEXITCODE -ne 0) {
    throw "WinRtNotificationBridge failed ($LASTEXITCODE): $($BridgeArgs -join ' ')"
  }
  return ($out | Out-String | ConvertFrom-Json)
}

try {
  $null = Invoke-Bridge @('-Action', 'teardown', '-Aumid', $Aumid)
  $reg = Invoke-Bridge @('-Action', 'register-identity', '-Aumid', $Aumid, '-DisplayName', 'AcademIQ Power Drill', '-ExePath', $ExePath)
  $imm = Invoke-Bridge @('-Action', 'show-immediate', '-Aumid', $Aumid, '-Tag', 'power-init', '-Group', 'power-drill', '-Title', 'AcademIQ Power Drill Ready', '-Body', 'Initializing notification channel.')
  $null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
  [Windows.UI.Notifications.ToastNotificationManager]::History.Clear($Aumid)
  Start-Sleep -Milliseconds 350

  $sched = Invoke-Bridge @(
    '-Action', 'schedule', '-Aumid', $Aumid,
    '-Tag', 'power-sleep-wake', '-Group', 'power-drill',
    '-DelaySeconds', [string]$DelaySeconds,
    '-Title', 'AcademIQ Sleep/Wake Verification',
    '-Body', 'Scheduled before sleep and expected in Action Center on wake.'
  )

  $running = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match '^AcademIQ' })
  if ($running.Count -ne 0) {
    throw "Expected zero running AcademIQ processes before OS sleep transition, found $($running.Count)."
  }

  Write-Host ""
  Write-Host "Scoped WinRT toast scheduled for +$DelaySeconds seconds (delivery UTC: $($sched.deliveryTimeUtc))."
  Write-Host "Zero AcademIQ processes are running."
  Write-Host "1. Put Windows to Sleep (or close lid / Hibernate / Reboot) across the scheduled time."
  Write-Host "2. Wake the machine and press ENTER here to capture Action Center delivery receipt and clean up."
  $null = Read-Host "Press ENTER after waking Windows"

  $hist = Invoke-Bridge @('-Action', 'query-history', '-Aumid', $Aumid)
  $result = [ordered]@{
    observedAtUtc = (Get-Date).ToUniversalTime().ToString('o')
    aumid = $Aumid
    setting = $imm.setting
    scheduledDeliveryUtc = $sched.deliveryTimeUtc
    postWakeScheduledCount = $hist.scheduledCount
    postWakeHistoryCount = $hist.historyCount
    postWakeHistory = $hist.history
  }
  Write-Host ($result | ConvertTo-Json -Depth 5)
} finally {
  try {
    $td = Invoke-Bridge @('-Action', 'teardown', '-Aumid', $Aumid)
    Write-Host "Teardown verified: shortcutExists=$($td.shortcutExists), aumidKeyExists=$($td.aumidKeyExists), remainingScheduled=$($td.remainingScheduledCount), remainingHistory=$($td.remainingHistoryCount)"
  } catch {
    Write-Warning "Teardown error: $_"
  }
}
