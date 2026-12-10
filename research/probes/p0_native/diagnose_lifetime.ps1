# Targeted lifecycle observation; no resource sampling, rebuild or download.
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$probe = Join-Path $repo '.academiq-local\p0-native'
$exe = Join-Path $probe 'target\x86_64-pc-windows-msvc\debug\academiq-p0-native-probe.exe'
$sha = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()
if ($sha -ne 'd4709ee035f01674d78635717c4761d21c8a1b3f515ac9d3cedcac0f10e8dad8') { throw 'Executable differs from measured build.' }
if (Get-Process -Name 'academiq-p0-native-probe' -ErrorAction SilentlyContinue) { throw 'Close existing probe before this test.' }
$logs = Join-Path $probe 'logs'
New-Item -ItemType Directory -Path $logs -Force | Out-Null
$n = 1
do { $stem = Join-Path $logs ('lifetime-{0:D3}' -f $n); $n++ } while ((Test-Path "$stem.json") -or (Test-Path "$stem.stdout.log") -or (Test-Path "$stem.stderr.log"))
$started = Get-Date
$clock = [Diagnostics.Stopwatch]::StartNew()
$app = Start-Process -FilePath $exe -WorkingDirectory $probe -PassThru -RedirectStandardOutput "$stem.stdout.log" -RedirectStandardError "$stem.stderr.log"
Write-Host 'Observing lifetime for 30 seconds. Do not interact with the window.'
$early = $app.WaitForExit(30000)
$decisionMs = $clock.ElapsedMilliseconds
$requested = $false
$requestMs = $null
$finished = $early
if (-not $early) {
    $app.Refresh()
    if (-not $app.HasExited) {
        $requestMs = $clock.ElapsedMilliseconds
        $requested = $app.CloseMainWindow()
        $finished = $app.WaitForExit(10000)
    } else { $finished = $true }
}
$exitCode = $null
$actualLifetimeMs = $null
if ($finished) {
    $app.Refresh()
    $exitCode = $app.ExitCode
    $actualLifetimeMs = [math]::Round(($app.ExitTime - $app.StartTime).TotalMilliseconds)
}
Start-Sleep -Seconds 2
$eventStatus = 'queried'
$events = @()
try {
    $rows = @(Get-WinEvent -FilterHashtable @{LogName='Application'; Id=@(1000,1001,1002); StartTime=$started} -ErrorAction Stop)
    $events = @($rows | Where-Object { $_.Message -match 'academiq-p0-native-probe\.exe' } | ForEach-Object { [pscustomobject]@{ id=$_.Id; provider=$_.ProviderName } })
} catch {
    if ($_.FullyQualifiedErrorId -like 'NoMatchingEventsFound*') { $eventStatus = 'no matching event IDs' }
    else { $eventStatus = 'query unavailable' }
}
$report = [ordered]@{ executableSha256=$sha; observationRequestedMs=30000; exitedDuringObservation=$early; decisionElapsedMs=$decisionMs; closeRequestElapsedMs=$requestMs; closeRequestAccepted=$requested; finished=$finished; exitCode=$exitCode; actualLifetimeMs=$actualLifetimeMs; eventQueryStatus=$eventStatus; matchingApplicationEvents=$events; stdoutBytes=(Get-Item "$stem.stdout.log").Length; stderrBytes=(Get-Item "$stem.stderr.log").Length; scope='Main process lifetime only; no input trace or exhaustive event/child-process monitoring' }
$report | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath "$stem.json" -Encoding UTF8
$report | ConvertTo-Json -Depth 5
Write-Host "LIFETIME_RECORDED: $stem.json"
if (-not $finished) { Write-Host 'Normal close did not complete; close the probe manually after report.' }
