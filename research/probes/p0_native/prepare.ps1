# Execute only in the dedicated extracted probe directory, as a normal user.
$ErrorActionPreference = 'Stop'
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = [Security.Principal.WindowsPrincipal]::new($identity)
if ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Use non-elevated PowerShell.' }
if (Test-Path (Join-Path $PSScriptRoot 'Cargo.lock')) { throw 'Existing probe lock; preserve prior run and reconcile before retry.' }
$toolchain = '1.99.1-x86_64-pc-windows-msvc'
$installed = @(rustup toolchain list)
if ($LASTEXITCODE -ne 0 -or -not ($installed -match '^1\.99\.1-x86_64-pc-windows-msvc(\s|$)')) { throw 'Pinned installed toolchain not found. No installation attempted.' }
$previous = $env:CARGO_HOME
$previousTarget = $env:CARGO_TARGET_DIR
$previousProtocol = $env:CARGO_REGISTRIES_CRATES_IO_PROTOCOL
Push-Location $PSScriptRoot
try {
    $env:CARGO_HOME = Join-Path $PSScriptRoot '.cargo-home'
    $env:CARGO_TARGET_DIR = Join-Path $PSScriptRoot 'target'
    $env:CARGO_REGISTRIES_CRATES_IO_PROTOCOL = 'sparse'
    if (Test-Path $env:CARGO_HOME) { throw 'Existing project cache; preserve and reconcile first.' }
    New-Item -ItemType Directory -Path $env:CARGO_HOME | Out-Null
    & rustc "+$toolchain" --version
    if ($LASTEXITCODE -ne 0) { throw 'Pinned rustc failed' }
    & cargo "+$toolchain" --version
    if ($LASTEXITCODE -ne 0) { throw 'Pinned cargo failed' }
    # Fresh dedicated cache has no registry data. Owner approved R0 public crate downloads.
    & cargo "+$toolchain" generate-lockfile
    if ($LASTEXITCODE -ne 0) { throw 'Lock resolution failed. Preserve the cache.' }
    $check = 'import tomllib,re; p=tomllib.load(open("Cargo.lock","rb"))["package"]; assert all((x.get("source")=="registry+https://github.com/rust-lang/crates.io-index" and re.fullmatch("[0-9a-f]{64}",x.get("checksum",""))) or (x.get("source") is None and x["name"]=="academiq-p0-native-probe" and x["version"]=="0.1.0") for x in p); assert {("tauri","2.13.0"),("tauri-build","2.8.0")} <= {(x["name"],x["version"]) for x in p}; print("LOCK_ORIGINS_AND_PINS_OK")'
    & python -c $check
    if ($LASTEXITCODE -ne 0) { throw 'Lock origin or direct pin verification failed' }
    & cargo "+$toolchain" fetch --locked --target x86_64-pc-windows-msvc
    if ($LASTEXITCODE -ne 0) { throw 'Dependency fetch failed. Preserve the cache.' }
    $meta = & cargo "+$toolchain" metadata --locked --offline --filter-platform x86_64-pc-windows-msvc --format-version 1
    if ($LASTEXITCODE -ne 0) { throw 'Offline metadata resolution failed' }
    [IO.File]::WriteAllText((Join-Path $PSScriptRoot 'metadata.json'), ($meta -join [Environment]::NewLine), [Text.UTF8Encoding]::new($false))
    & python audit_dependencies.py Cargo.lock metadata.json $env:CARGO_HOME audit.json license-texts.zip
    if ($LASTEXITCODE -ne 0) { throw 'Dependency audit failed' }
    Write-Host 'AUDIT_READY: send Cargo.lock, audit.json and license-texts.zip. Do not send metadata.json (contains local paths). No build executed.'
} finally {
    Pop-Location
    $env:CARGO_HOME = $previous
    $env:CARGO_TARGET_DIR = $previousTarget
    $env:CARGO_REGISTRIES_CRATES_IO_PROTOCOL = $previousProtocol
}
