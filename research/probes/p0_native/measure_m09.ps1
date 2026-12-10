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
    $failure = $null; $exitCode = $null; $remaining = $null; $raw = ''; $journeyStart = $null; $handleRetained = $false; $exitCaptureError = $null
    $clock = [Diagnostics.Stopwatch]::StartNew()
    $app = Start-Process -FilePath $Executable -WorkingDirectory $WorkingDirectory -RedirectStandardOutput $stdout -RedirectStandardError $stderr -PassThru
    try {
        # Start-Process with redirected streams can lose exit status unless
        # its Process object opens/caches the OS handle while still running.
        # Retain this exact Process object through WaitForExit and ExitCode.
        $retainedHandle = $app.Handle
        if ($null -eq $retainedHandle -or $retainedHandle -eq [IntPtr]::Zero -or $retainedHandle -eq [IntPtr](-1)) {
            throw 'Unable to retain exact process handle'
        }
        $handleRetained = $true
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
    } catch { $failure=$_.Exception.GetType().Name + ': ' + $_.Exception.Message }
    finally {
        try {
            $app.Refresh()
            if (-not $app.HasExited) {
                [void]$app.CloseMainWindow()
                if (-not $app.WaitForExit(10000)) { $failure='Normal close deferred or timed out; close manually after operation ends' }
            }
            if ($app.HasExited) {
                if (-not $handleRetained -or -not $app.WaitForExit(0)) { throw 'Exact process exit not established' }
                $captured = $app.ExitCode
                if ($null -eq $captured) { throw 'Windows process exit code unavailable' }
                $exitCode = [int]$captured
                Start-Sleep -Seconds 2
                $remaining=(TreeSample $app.Id $known).processCount
            }
        } catch {
            $exitCaptureError=$_.Exception.GetType().Name + ': ' + $_.Exception.Message
            if (-not $failure) { $failure='Exit observation incomplete' }
        } finally {
            $app.Dispose()
        }
    }
    $raw=Get-Content -LiteralPath $stdout -Raw
    $expectedEpoch=if($trial -eq 1){1}else{2}
    # Preserve each original condition; never treat a missing exit code as 0.
    $checks = [ordered]@{
        exitCodeZero = ($null -ne $exitCode -and $exitCode -eq 0)
        noRemainingObservedProcesses = ($null -ne $remaining -and $remaining -eq 0)
        bridgeReady = ($null -ne $ready)
        keyboardPrompt = $prompted
        actualElevation = ($raw -match "(?m)^DESKTOP_ELEVATED=$ExpectedElevation\s*$")
        expectedStartEpoch = ($raw -match "DESKTOP_START_EPOCH=$expectedEpoch")
        privateJourney = ($raw -match "DESKTOP_PRIVATE_JOURNEY_PASS start_epoch=$expectedEpoch end_epoch=2 version=4")
        workerReaped = ($raw -match 'DESKTOP_WORKER_OVERLAP_END active=0 root_exit=81')
        windowClose = ($raw -match 'WINDOW_CLOSE_REQUESTED')
        exitMarker = ($raw -match 'EXIT_MS=')
        idleSample = (@($samples|Where-Object phase -eq 'idle').Count -gt 0)
        overlapSample = (@($samples|Where-Object phase -eq 'worker-overlap').Count -gt 0)
        noDeniedSentinel = ($raw -notmatch 'DESKTOP_DENIED_SENTINEL_EXECUTED')
    }
    $failedChecks = @($checks.GetEnumerator() | Where-Object { -not $_.Value } | ForEach-Object { $_.Key })
    $pass = ($failedChecks.Count -eq 0 -and -not $failure)
    if (-not $pass -and -not $failure) { $failure='Failed checks: ' + ($failedChecks -join ', ') }
    $runs += [pscustomobject]@{trial=$trial;expectedElevation=$ExpectedElevation;baseline=$baseline;windowObservedMs=$window;bridgeReadyObservedMs=$ready;journeyStartObservedMs=$journeyStart;samples=$samples;exitCode=$exitCode;handleRetained=$handleRetained;exitCaptureError=$exitCaptureError;remainingObservedProcesses=$remaining;knownProcessCount=$known.Count;failure=$failure;checks=$checks;failedChecks=$failedChecks;journeyPassed=$pass}
    @{executableSha256=$ExpectedSha256;expectedElevation=$ExpectedElevation;measurementScope='two preliminary sequential runs; sampled attributable process tree, not installed acceptance';runs=$runs}|ConvertTo-Json -Depth 10|Set-Content -LiteralPath "$OutputPrefix.json" -Encoding UTF8
    if(-not $pass){throw ('M09 journey incomplete; preserve logs: ' + $failure + '; checks: ' + ($failedChecks -join ', '))}
    Write-Host "M09_JOURNEY_PASSED trial=$trial exitCode=$exitCode"
}
Write-Host 'M09_MEASURED_JOURNEYS_PASSED 2/2'
