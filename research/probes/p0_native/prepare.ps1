# Execute only in the dedicated extracted probe directory. Owner uses Administrator PowerShell.
param([string]$ResumeRoot)
$ErrorActionPreference = 'Stop'
$work = $PSScriptRoot
if ($ResumeRoot) {
    $work = (Resolve-Path -LiteralPath $ResumeRoot).Path
    if (-not (Test-Path -LiteralPath (Join-Path $work 'Cargo.lock') -PathType Leaf) -or -not (Test-Path -LiteralPath (Join-Path $work '.cargo-home') -PathType Container)) { throw 'Resume requires the existing isolated lock and cache.' }
    $expectedManifest = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'Cargo.toml')).Replace("`r`n", "`n")
    $actualManifest = [IO.File]::ReadAllText((Join-Path $work 'Cargo.toml')).Replace("`r`n", "`n")
    if ($expectedManifest -cne $actualManifest) { throw 'Probe manifest differs; preserve the prior run.' }
    foreach ($file in @('metadata.json','audit.json','license-texts.zip')) {
        if (Test-Path -LiteralPath (Join-Path $work $file)) { throw "Prior output exists: $file. Reconcile first." }
    }
} elseif (Test-Path (Join-Path $work 'Cargo.lock')) { throw 'Existing probe lock; use explicit resume.' }
$toolchain = '1.99.1-x86_64-pc-windows-msvc'
$installed = @(rustup toolchain list)
if ($LASTEXITCODE -ne 0 -or -not ($installed -match '^1\.99\.1-x86_64-pc-windows-msvc(\s|$)')) { throw 'Pinned installed toolchain not found. No installation attempted.' }
$previous = $env:CARGO_HOME
$previousTarget = $env:CARGO_TARGET_DIR
$previousProtocol = $env:CARGO_REGISTRIES_CRATES_IO_PROTOCOL
Push-Location $work
try {
    $env:CARGO_HOME = Join-Path $work '.cargo-home'
    $env:CARGO_TARGET_DIR = Join-Path $work 'target'
    $env:CARGO_REGISTRIES_CRATES_IO_PROTOCOL = 'sparse'
    if (-not $ResumeRoot) {
        if (Test-Path $env:CARGO_HOME) { throw 'Existing project cache; preserve and reconcile first.' }
        New-Item -ItemType Directory -Path $env:CARGO_HOME | Out-Null
    }
    & rustc "+$toolchain" --version
    if ($LASTEXITCODE -ne 0) { throw 'Pinned rustc failed' }
    & cargo "+$toolchain" --version
    if ($LASTEXITCODE -ne 0) { throw 'Pinned cargo failed' }
    if (-not $ResumeRoot) {
        & cargo "+$toolchain" generate-lockfile
        if ($LASTEXITCODE -ne 0) { throw 'Lock resolution failed. Preserve the cache.' }
    } else {
        Write-Host 'RESUME: retaining the existing Cargo.lock and project cache.'
    }
    & python (Join-Path $PSScriptRoot 'check_lock.py') Cargo.lock
    if ($LASTEXITCODE -ne 0) { throw 'Lock origin or direct pin verification failed' }
    $lockHash = (Get-FileHash -LiteralPath Cargo.lock -Algorithm SHA256).Hash
    & cargo "+$toolchain" fetch --locked --target x86_64-pc-windows-msvc
    if ($LASTEXITCODE -ne 0) { throw 'Dependency fetch failed. Preserve the cache.' }
    $meta = & cargo "+$toolchain" metadata --locked --offline --filter-platform x86_64-pc-windows-msvc --format-version 1
    if ($LASTEXITCODE -ne 0) { throw 'Offline metadata resolution failed' }
    if ((Get-FileHash -LiteralPath Cargo.lock -Algorithm SHA256).Hash -cne $lockHash) { throw 'Locked dependency graph changed.' }
    [IO.File]::WriteAllText((Join-Path $work 'metadata.json'), ($meta -join [Environment]::NewLine), [Text.UTF8Encoding]::new($false))
    & python (Join-Path $PSScriptRoot 'audit_dependencies.py') Cargo.lock metadata.json $env:CARGO_HOME audit.json license-texts.zip
    if ($LASTEXITCODE -ne 0) { throw 'Dependency audit failed' }
    Write-Host 'AUDIT_READY: send Cargo.lock, audit.json and license-texts.zip. Do not send metadata.json (contains local paths). No build executed.'
} finally {
    Pop-Location
    $env:CARGO_HOME = $previous
    $env:CARGO_TARGET_DIR = $previousTarget
    $env:CARGO_REGISTRIES_CRATES_IO_PROTOCOL = $previousProtocol
}
