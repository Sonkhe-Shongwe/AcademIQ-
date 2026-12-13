# EV-0346 / ADR-049: read-only runtime inventory. No activation or registration.
param([Parameter(Mandatory=$true)][string]$RepoRoot)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$r = [ordered]@{ evidence='EV-0346'; status='STOP'; stage='PREFLIGHT'; reason='UNKNOWN'; archiveMatches=0; headers=@(); packages=@(); iconCacheReady=$false; registrationExecuted=$false; bootstrapExecuted=$false; displayExecuted=$false }
function Assert-Check([bool]$Ok,[string]$Code) { if (-not $Ok) { throw $Code } }
function Assert-PlainPath([string]$Path) {
    $item = Get-Item -LiteralPath $Path -Force
    while ($null -ne $item) {
        Assert-Check ((($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -eq 0)) 'REPARSE_POINT'
        if ($item -is [IO.FileInfo]) { $item = $item.Directory } else { $item = $item.Parent }
    }
}
$z = $null
try {
    Assert-Check ($PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::Is64BitProcess) 'WINDOWS_POWERSHELL_X64_REQUIRED'
    $principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    Assert-Check ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) 'ADMIN_REQUIRED'
    $r['elevated'] = $true
    $root = Join-Path (Resolve-Path -LiteralPath $RepoRoot).ProviderPath '.academiq-local\p4-sdk-0335\packages'
    Assert-PlainPath $root
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $pins = [ordered]@{
        'microsoft.windowsappsdk'='CB8D6CA32448C9E4CAE374FA2FD85599221F8D816ED88BDF0399615B6A05133C'
        'microsoft.windowsappsdk.base'='3DAFF50F0C96A453FD0D46A93EA4A7EB83C7C3B9BFC7B6EE3B941C41767AA68C'
        'microsoft.windowsappsdk.foundation'='A9ADC6A1B868AA3FF4B726A27998F2C6D40DE025CA3AA5F695D7D93B04062B38'
        'microsoft.windowsappsdk.runtime'='635593BFB285050F72806E50FE2D0D29A2A4371BC89348C446DF49DDE91AD4A2'
    }
    $r.stage = 'ARCHIVE_MACROS'
    foreach ($name in $pins.Keys) {
        $archive = Join-Path (Join-Path $root "$name\2.7.2") "$name.2.7.2.nupkg"
        Assert-PlainPath $archive
        Assert-Check ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ceq $pins[$name]) 'ARCHIVE_CHANGED'
        $r.archiveMatches++
        $z = [IO.Compression.ZipFile]::OpenRead($archive)
        foreach ($e in $z.Entries) {
            if ($e.Name -notmatch '(?i)(version|release|bootstrap).*\.h$') { continue }
            Assert-Check ($e.Length -le 1048576) 'HEADER_LIMIT'
            $reader = New-Object IO.StreamReader($e.Open())
            try { $body = $reader.ReadToEnd() } finally { $reader.Dispose() }
            $macros = @()
            foreach ($line in ($body -split '\r?\n')) {
                if ($line -match '^\s*#\s*define\s+((?:WINDOWSAPPSDK|WINDOWSAPPRUNTIME|WINDOWS_APP_SDK)[A-Z0-9_]*(?:VERSION|RELEASE|TAG)[A-Z0-9_]*)\s+([A-Za-z0-9_."()|<>,\s+-]+?)(?:\s*//.*)?\s*$') {
                    $value = $Matches[2].Trim()
                    if ($value.Length -le 160) { $macros += [ordered]@{name=$Matches[1]; value=$value} }
                }
            }
            if ($macros.Count -gt 0) {
                Assert-Check ($r.headers.Count -lt 100) 'HEADER_COUNT_LIMIT'
                $r.headers += [ordered]@{package=$name; header=$e.Name; macros=$macros}
            }
        }
        $z.Dispose(); $z = $null
    }
    $r.stage = 'PACKAGES'
    # Current account only; never emit paths, user identifiers or account lists.
    $all = @(Get-AppxPackage -PackageTypeFilter Main,Framework)
    foreach ($p in $all) {
        if ($p.Name -notmatch '^(Microsoft\.)?(WindowsAppRuntime|WinAppRuntime|WindowsAppSDK|WinAppSDK)([.][A-Za-z0-9_-]+)*$') { continue }
        if ($p.PublisherId -ne '8wekyb3d8bbwe') { continue }
        Assert-Check ($r.packages.Count -lt 100) 'PACKAGE_COUNT_LIMIT'
        $r.packages += [ordered]@{name=[string]$p.Name; version=[string]$p.Version; architecture=[string]$p.Architecture; status=[string]$p.Status; framework=[bool]$p.IsFramework}
    }
    $r.stage = 'ICON_CACHE'
    $cache = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Microsoft\WindowsAppSDK'
    if (Test-Path -LiteralPath $cache -PathType Container) {
        Assert-PlainPath $cache
        $r.iconCacheReady = $true
    }
    $r.status = 'INVENTORY_READY'
    $r.reason = 'NONE'
    $r.stage = 'AWAIT_REVIEW'
} catch {
    $msg = $_.Exception.Message
    $r.reason = if ($msg -cmatch '^[A-Z][A-Z0-9_]{2,63}$') { $msg } else { $_.Exception.GetType().Name }
} finally { if ($null -ne $z) { $z.Dispose() } }
$r | ConvertTo-Json -Depth 7 -Compress
