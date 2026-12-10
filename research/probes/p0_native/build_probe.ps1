# Build the reviewed synthetic probe in the permanent project-local workspace.
param([switch]$Launch)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$probe = Join-Path $repo '.academiq-local\p0-native'
if (-not (Test-Path -LiteralPath $probe -PathType Container)) { throw 'Permanent workspace missing. Complete migration first.' }
$expected = @{
    'Cargo.lock' = 'bd2c6b20e417ab30d4ebe76a8e4488816e28af6d84118696a4eb21ab1a6b4911'
    'audit.json' = '1a3acaf091e9e103ccefbe4bc0a7720ee5dcb856cd1bcd799328472dae75c157'
    'license-texts.zip' = 'd86292b080c8eb7f4241c06da366f5b8936cf0cb7115d21884f9efaeeb476b0e'
    'build-review.zip' = '4d1ac9ca85ccb7aa3a6693a40435796f7aadd969a0d9dd2b482389deec4c3e1c'
}
foreach ($file in $expected.Keys) {
    if ((Get-FileHash -LiteralPath (Join-Path $probe $file) -Algorithm SHA256).Hash -ine $expected[$file]) { throw "Reviewed evidence differs: $file" }
}
foreach ($file in @('Cargo.toml','build.rs','src/main.rs','tauri.conf.json','capabilities/probe-main.json','frontend/index.html','frontend/style.css','frontend/probe.js')) {
    $a = [IO.File]::ReadAllText((Join-Path $PSScriptRoot $file))
    $b = [IO.File]::ReadAllText((Join-Path $probe $file))
    if ($a.Replace("`r`n", "`n") -cne $b.Replace("`r`n", "`n")) { throw "Build source differs: $file" }
}
foreach ($pair in @('src:1','capabilities:1','frontend:3','icons:1')) {
    $parts = $pair.Split(':')
    if (@(Get-ChildItem -LiteralPath (Join-Path $probe $parts[0]) -File -Recurse -Force).Count -ne [int]$parts[1]) { throw "Unexpected source inventory: $($parts[0])" }
}
if ((Get-FileHash (Join-Path $PSScriptRoot 'icons/icon.ico')).Hash -ne (Get-FileHash (Join-Path $probe 'icons/icon.ico')).Hash) { throw 'Icon differs' }
& python (Join-Path $PSScriptRoot 'check_lock.py') (Join-Path $probe 'Cargo.lock')
if ($LASTEXITCODE -ne 0) { throw 'Lock validation failed' }
$toolchain = '1.99.1-x86_64-pc-windows-msvc'
$installed = @(rustup toolchain list)
if ($LASTEXITCODE -ne 0 -or -not ($installed -match '^1\.99\.1-x86_64-pc-windows-msvc(\s|$)')) { throw 'Pinned installed toolchain unavailable' }
if (-not (Test-Path -LiteralPath (Join-Path $probe '.cargo-home') -PathType Container)) { throw 'Existing dependency cache missing' }
$logs = Join-Path $probe 'logs'
New-Item -ItemType Directory -Path $logs -Force | Out-Null
$n = 1
do { $log = Join-Path $logs ('native-build-{0:D3}.log' -f $n); $n++ } while (Test-Path -LiteralPath $log)
$oldHome = $env:CARGO_HOME
$oldTarget = $env:CARGO_TARGET_DIR
$oldOffline = $env:CARGO_NET_OFFLINE
Push-Location $probe
try {
    $env:CARGO_HOME = Join-Path $probe '.cargo-home'
    $env:CARGO_TARGET_DIR = Join-Path $probe 'target'
    $env:CARGO_NET_OFFLINE = 'true'
    Write-Host 'BUILDING: reviewed lock, offline, two jobs, debug feasibility.' -ForegroundColor Cyan
    # Windows PowerShell 5.1 can represent Cargo's normal stderr as ErrorRecord.
    # Exit code, not stderr presence, determines success.
    $ErrorActionPreference = 'Continue'
    & cargo "+$toolchain" build --locked --offline --target x86_64-pc-windows-msvc --jobs 2 --color never 2>&1 | Tee-Object -FilePath $log
    $exit = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    if ($exit -ne 0) { throw "Native build failed (exit $exit). Log: $log" }
    if ((Get-FileHash -LiteralPath Cargo.lock).Hash -ine $expected['Cargo.lock']) { throw 'Lock changed during build' }
    $exe = Join-Path $env:CARGO_TARGET_DIR 'x86_64-pc-windows-msvc\debug\academiq-p0-native-probe.exe'
    if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) { throw 'Expected executable missing' }
    Write-Host 'NATIVE_BUILD_SUCCESSFUL' -ForegroundColor Green
    Write-Host "ExecutableBytes=$((Get-Item -LiteralPath $exe).Length)"
    Write-Host "ExecutableSha256=$((Get-FileHash -LiteralPath $exe).Hash.ToLowerInvariant())"
    Write-Host "BuildLog=$log"
    if ($Launch) {
        New-Item -ItemType Directory -Path (Join-Path $probe 'profile') -Force | Out-Null
        Start-Process -FilePath $exe -WorkingDirectory $probe
        Write-Host 'LAUNCH_REQUESTED: verify the window and keyboard bridge checks.'
    }
} finally {
    Pop-Location
    $env:CARGO_HOME = $oldHome
    $env:CARGO_TARGET_DIR = $oldTarget
    $env:CARGO_NET_OFFLINE = $oldOffline
}
