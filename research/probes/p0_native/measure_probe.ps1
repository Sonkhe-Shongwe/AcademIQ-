# Pilot warm-launch and resource characterization of the existing synthetic executable.
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$probe = Join-Path $repo '.academiq-local\p0-native'
$exe = Join-Path $probe 'target\x86_64-pc-windows-msvc\debug\academiq-p0-native-probe.exe'
$sha = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()
if ($sha -ne 'd4709ee035f01674d78635717c4761d21c8a1b3f515ac9d3cedcac0f10e8dad8') { throw 'Executable differs from EV-0054/55. Reconcile first.' }
if (Get-Process -Name 'academiq-p0-native-probe' -ErrorAction SilentlyContinue) { throw 'Close the existing probe first.' }
$logs = Join-Path $probe 'logs'
New-Item -ItemType Directory -Path $logs -Force | Out-Null
$n = 1
do { $out = Join-Path $logs ('resource-pilot-{0:D3}.json' -f $n); $n++ } while (Test-Path -LiteralPath $out)
function MemoryState {
    $m = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory
    [pscustomobject]@{ availableBytes = [long]$m.AvailableBytes; committedBytes = [long]$m.CommittedBytes; pagesPerSec = [long]$m.PagesPersec }
}
function TreeSample($rootId, $known) {
    $rows = @(Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CreationDate,Name)
    $byId = @{}
    foreach ($r in $rows) { $byId[[int]$r.ProcessId] = $r }
    $added = $true
    while ($added) {
        $added = $false
        foreach ($r in $rows) {
            $id = [int]$r.ProcessId
            $parent = [int]$r.ParentProcessId
            if (-not $known.ContainsKey($id) -and $known.ContainsKey($parent) -and $byId.ContainsKey($parent) -and $byId[$parent].CreationDate -eq $known[$parent] -and $r.CreationDate -ge $known[$parent]) {
                $known[$id] = $r.CreationDate
                $added = $true
            }
        }
    }
    $private = [long]0; $working = [long]0; $count = 0; $missing = 0; $cpu = 0.0
    foreach ($id in @($known.Keys)) {
        if (-not $byId.ContainsKey($id) -or $byId[$id].CreationDate -ne $known[$id]) { continue }
        try {
            $p = Get-Process -Id $id -ErrorAction Stop
            if ([math]::Abs(($p.StartTime - $known[$id]).TotalSeconds) -gt 1) { $missing++; continue }
            $private += $p.PrivateMemorySize64
            $working += $p.WorkingSet64
            $cpu += $p.TotalProcessorTime.TotalSeconds
            $count++
        } catch { $missing++ }
    }
    [pscustomobject]@{ processCount=$count; unreadable=$missing; privateBytes=$private; workingSetBytes=$working; cpuSeconds=$cpu; system=(MemoryState) }
}
$offline = Read-Host 'Previous test: offline keyboard bridge PASS and Alt+F4? (yes/no/unknown)'
if ($offline -notin @('yes','no','unknown')) { $offline = 'unknown' }
$runs = @()
for ($trial=1; $trial -le 3; $trial++) {
    $baseline = MemoryState
    if ($baseline.availableBytes -lt 850000000) { Write-Host 'Insufficient available memory for pilot launch.'; break }
    $known = @{}; $samples = @(); $windowMs = $null; $exitCode = $null; $remaining = $null; $failure = $null; $closed = $false
    $clock = [Diagnostics.Stopwatch]::StartNew()
    $app = Start-Process -FilePath $exe -WorkingDirectory $probe -PassThru
    try {
        $row = Get-CimInstance Win32_Process -Filter ("ProcessId=" + $app.Id)
        if (-not $row) { throw 'Root process disappeared before sampling.' }
        $known[[int]$app.Id] = $row.CreationDate
        while ($clock.ElapsedMilliseconds -lt 30000) {
            $app.Refresh()
            if ($app.HasExited) { $failure = 'Exited before planned close'; break }
            if ($null -eq $windowMs -and $app.MainWindowHandle -ne [IntPtr]::Zero) { $windowMs = $clock.ElapsedMilliseconds }
            $s = TreeSample $app.Id $known
            $samples += [pscustomobject]@{ elapsedMs=$clock.ElapsedMilliseconds; windowObserved=($null -ne $windowMs); tree=$s }
            if ($s.system.availableBytes -lt 500000000) { $failure = 'Available memory below provisional reserve'; break }
            if ($null -ne $windowMs -and ($clock.ElapsedMilliseconds - $windowMs) -ge 8000) { break }
            Start-Sleep -Milliseconds 500
        }
        if ($null -eq $windowMs -and -not $failure) { $failure = 'No main window observed within pilot bound' }
    } catch { $failure = $_.Exception.GetType().Name }
    finally {
        $app.Refresh()
        if (-not $app.HasExited) {
            $closed = $app.CloseMainWindow()
            if (-not $app.WaitForExit(10000)) { $failure = 'Normal close timed out; close manually' }
        }
        if ($app.HasExited) {
            $exitCode = $app.ExitCode
            Start-Sleep -Seconds 2
            $remaining = (TreeSample $app.Id $known).processCount
        }
    }
    $runs += [pscustomobject]@{ trial=$trial; baseline=$baseline; windowObservedMs=$windowMs; samples=$samples; closeRequested=$closed; exitCode=$exitCode; knownProcesses=$known.Count; remainingObservedProcesses=$remaining; failure=$failure }
    if ($failure -or $exitCode -ne 0 -or $remaining -ne 0) { break }
}
$report = [ordered]@{ executableSha256=$sha; build='debug'; scope='warm-ish pilot, window-handle observation not interactive readiness; sampled descendants only; summed working set may double count shared pages'; priorOfflineKeyboardOwnerReport=$offline; requestedTrials=3; runs=$runs }
$report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $out -Encoding UTF8
Write-Host 'RESOURCE_PILOT_RECORDED'
foreach ($r in $runs) {
    $peak = ($r.samples | ForEach-Object { $_.tree.privateBytes } | Measure-Object -Maximum).Maximum
    Write-Host ("Trial {0}: window={1}ms sampledPeakPrivateMB={2} exit={3} remainingObserved={4} failure={5}" -f $r.trial,$r.windowObservedMs,([math]::Round($peak/1000000,2)),$r.exitCode,$r.remainingObservedProcesses,$r.failure)
}
Write-Host "Report: $out"
