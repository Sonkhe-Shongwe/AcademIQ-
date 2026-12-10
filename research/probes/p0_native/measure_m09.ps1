param(
    [Parameter(Mandatory=$true)][string]$Executable,
    [Parameter(Mandatory=$true)][string]$ExpectedSha256,
    [Parameter(Mandatory=$true)][string]$Fixture,
    [Parameter(Mandatory=$true)][string]$OutputPrefix,
    [Parameter(Mandatory=$true)][string]$WorkingDirectory,
    [Parameter(Mandatory=$true)][ValidateSet(0,1)][int]$ExpectedElevation
)
$ErrorActionPreference = 'Stop'
if ((Get-FileHash -LiteralPath $Executable -Algorithm SHA256).Hash.ToLowerInvariant() -ne $ExpectedSha256) { throw 'Executable digest mismatch' }
if (Get-Process -Name 'academiq-p0-m09' -ErrorAction SilentlyContinue) { throw 'Close the existing M09 process first' }
$env:ACADEMIQ_INTEGRATED_FIXTURE = $Fixture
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

$runs = @()
for ($trial=1; $trial -le 2; $trial++) {
    $baseline = MemoryState
    if ($baseline.availableBytes -lt 850000000) { throw 'Insufficient memory for measured desktop launch' }
    $stdout = "$OutputPrefix-$trial.stdout.log"
    $stderr = "$OutputPrefix-$trial.stderr.log"
    if ((Test-Path -LiteralPath $stdout) -or (Test-Path -LiteralPath $stderr)) { throw 'Existing evidence' }
    $known = @{}; $samples = @(); $ready = $null; $window = $null; $prompted = $false
    $failure = $null; $exitCode = $null; $remaining = $null; $raw = ''; $journeyStart = $null
    $clock = [Diagnostics.Stopwatch]::StartNew()
    $app = Start-Process -FilePath $Executable -WorkingDirectory $WorkingDirectory -RedirectStandardOutput $stdout -RedirectStandardError $stderr -PassThru
    try {
        $row = Get-CimInstance Win32_Process -Filter ("ProcessId=" + $app.Id)
        if (-not $row) { throw 'Root process disappeared before sampling' }
        $known[[int]$app.Id] = $row.CreationDate
        Write-Host "Journey $trial/2: wait for the keyboard prompt."
        while ($clock.ElapsedMilliseconds -lt 120000) {
            $app.Refresh()
            $raw = if (Test-Path -LiteralPath $stdout) { Get-Content -LiteralPath $stdout -Raw } else { '' }
            if ($app.HasExited) { break }
            if ($null -eq $window -and $app.MainWindowHandle -ne [IntPtr]::Zero) { $window = $clock.ElapsedMilliseconds }
            if ($null -eq $ready -and $raw -match 'DESKTOP_BRIDGE_READY') { $ready = $clock.ElapsedMilliseconds }
            if ($null -eq $journeyStart -and $raw -match 'DESKTOP_JOURNEY_BEGIN') {
                $journeyStart = $clock.ElapsedMilliseconds
                if (-not $prompted) { $failure='Journey started before idle observation prompt';break }
            }
            $phase = if ($raw -match 'DESKTOP_PRIVATE_JOURNEY_PASS') {'post-journey'} elseif ($raw -match 'DESKTOP_WORKER_OVERLAP_END') {'settlement'} elseif ($raw -match 'DESKTOP_WORKER_OVERLAP_BEGIN') {'worker-overlap'} elseif ($raw -match 'DESKTOP_JOURNEY_BEGIN') {'journey'} elseif ($null -ne $ready) {'idle'} else {'startup'}
            $s = TreeSample $app.Id $known
            $samples += [pscustomobject]@{elapsedMs=$clock.ElapsedMilliseconds;phase=$phase;tree=$s}
            if ($s.system.availableBytes -lt 500000000) { $failure='Available memory below provisional reserve';break }
            if (-not $prompted -and $null -ne $ready -and ($clock.ElapsedMilliseconds-$ready) -ge 8000) {
                Write-Host 'Now use Tab/Enter or Space to run the checks. Wait for PASS, then Alt+F4.'
                $prompted=$true
            }
            if ($raw -match 'DESKTOP_JOURNEY_FAILED|DESKTOP_DENIED_SENTINEL_EXECUTED') { $failure='Journey failed';break }
            Start-Sleep -Milliseconds 400
        }
        if (-not $app.HasExited -and -not $failure) { $failure='Measurement timed out' }
    } catch { $failure=$_.Exception.GetType().Name }
    finally {
        $app.Refresh()
        if (-not $app.HasExited) {
            [void]$app.CloseMainWindow()
            if (-not $app.WaitForExit(10000)) { $failure='Normal close deferred or timed out; close manually after operation ends' }
        }
        if ($app.HasExited) {
            $exitCode=$app.ExitCode
            Start-Sleep -Seconds 2
            $remaining=(TreeSample $app.Id $known).processCount
        }
    }
    $raw=Get-Content -LiteralPath $stdout -Raw
    $expectedEpoch=if($trial -eq 1){1}else{2}
    $pass=($exitCode -eq 0 -and $remaining -eq 0 -and $null -ne $ready -and $prompted -and $raw -match "(?m)^DESKTOP_ELEVATED=$ExpectedElevation\s*$" -and $raw -match "DESKTOP_START_EPOCH=$expectedEpoch" -and $raw -match "DESKTOP_PRIVATE_JOURNEY_PASS start_epoch=$expectedEpoch end_epoch=2 version=4" -and $raw -match 'DESKTOP_WORKER_OVERLAP_END active=0 root_exit=81' -and $raw -match 'WINDOW_CLOSE_REQUESTED' -and $raw -match 'EXIT_MS=' -and @($samples|Where-Object phase -eq 'idle').Count -gt 0 -and @($samples|Where-Object phase -eq 'worker-overlap').Count -gt 0 -and $raw -notmatch 'DESKTOP_DENIED_SENTINEL_EXECUTED')
    $runs += [pscustomobject]@{trial=$trial;expectedElevation=$ExpectedElevation;baseline=$baseline;windowObservedMs=$window;bridgeReadyObservedMs=$ready;journeyStartObservedMs=$journeyStart;samples=$samples;exitCode=$exitCode;remainingObservedProcesses=$remaining;knownProcessCount=$known.Count;failure=$failure;journeyPassed=($pass -and -not $failure)}
    @{executableSha256=$ExpectedSha256;expectedElevation=$ExpectedElevation;measurementScope='two preliminary sequential runs; sampled attributable process tree, not installed acceptance';runs=$runs}|ConvertTo-Json -Depth 10|Set-Content -LiteralPath "$OutputPrefix.json" -Encoding UTF8
    if(-not $pass -or $failure){throw 'M09 journey incomplete; preserve logs'}
}
Write-Host 'M09_MEASURED_JOURNEYS_PASSED 2/2'
