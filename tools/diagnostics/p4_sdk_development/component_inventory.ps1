# EV-0348 / ADR-049: supplemental current-user package inventory, read-only.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$r = [ordered]@{ evidence='EV-0348'; status='STOP'; reason='UNKNOWN'; elevated=$false; components=@(); cacheState='UNKNOWN'; bootstrapExecuted=$false; registrationExecuted=$false; displayExecuted=$false }
function Assert-Check([bool]$Ok,[string]$Code) { if (-not $Ok) { throw $Code } }
function Classify([string]$Name) {
    if ($Name -notmatch '^(Microsoft\.)?(WindowsAppRuntime|WinAppRuntime|WindowsAppSDK|WinAppSDK|DDLM|WindowsAppRuntimeDDLM)([._-][A-Za-z0-9_-]+)*$') { return 'OTHER' }
    if ($Name -match '(?i)(DDLM|LifetimeManager)') { return 'DDLM' }
    if ($Name -match '(?i)(^|[._-])Singleton($|[._-])') { return 'Singleton' }
    if ($Name -match '(?i)(^|[._-])Main($|[._-])') { return 'Main' }
    return 'OTHER'
}
try {
    Assert-Check ($PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::Is64BitProcess) 'WINDOWS_POWERSHELL_X64_REQUIRED'
    $principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    Assert-Check ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) 'ADMIN_REQUIRED'
    $r.elevated = $true
    $cases = @(
        @('Microsoft.WinAppRuntime.Main.2','Main'),
        @('Microsoft.WinAppRuntime.Singleton','Singleton'),
        @('Microsoft.WindowsAppRuntime.DDLM','DDLM'),
        @('Microsoft.WinAppRuntime.DDLM.2.7','DDLM'),
        @('Microsoft.WindowsAppRuntime.2','OTHER'),
        @('Unrelated.Main','OTHER')
    )
    foreach ($c in $cases) { Assert-Check ((Classify $c[0]) -ceq $c[1]) 'CLASSIFIER_SELFTEST_FAILED' }
    $r['classifierSelfTests'] = $cases.Count
    # Explicitly include Resource and Bundle in addition to Main/Framework;
    # do not require a guessed publisher ID for the read-only candidate report.
    $all = @(Get-AppxPackage -PackageTypeFilter Main,Framework,Resource,Bundle)
    foreach ($p in $all) {
        $kind = Classify ([string]$p.Name)
        if ($kind -eq 'OTHER') { continue }
        $publisherId = [string]$p.PublisherId
        Assert-Check ($publisherId -match '^[a-z0-9]{13}$') 'PUBLISHER_FORMAT'
        Assert-Check ($r.components.Count -lt 100) 'PACKAGE_COUNT_LIMIT'
        $r.components += [ordered]@{kind=$kind; name=[string]$p.Name; version=[string]$p.Version; architecture=[string]$p.Architecture; status=[string]$p.Status; publisherId=$publisherId; signatureKind=[string]$p.SignatureKind}
    }
    # Observe cache/parent only; never create or delete either.
    $parent = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Microsoft'
    $cache = Join-Path $parent 'WindowsAppSDK'
    foreach ($path in @($parent,$cache)) {
        if (Test-Path -LiteralPath $path) {
            $item = Get-Item -LiteralPath $path -Force
            Assert-Check ($item.PSIsContainer -and (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -eq 0)) 'CACHE_PATH_UNSAFE'
        }
    }
    $r.cacheState = if (Test-Path -LiteralPath $cache -PathType Container) {'PRESENT'} elseif (Test-Path -LiteralPath $parent -PathType Container) {'ABSENT_PARENT_PRESENT'} else {'PARENT_ABSENT'}
    $r.status='COMPONENT_INVENTORY_READY'; $r.reason='NONE'
} catch {
    $msg=$_.Exception.Message
    $r.reason=if ($msg -cmatch '^[A-Z][A-Z0-9_]{2,63}$') {$msg} else {$_.Exception.GetType().Name}
}
$r | ConvertTo-Json -Depth 5 -Compress
