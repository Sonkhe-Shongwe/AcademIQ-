# EV-0350 / ADR-049. Read-only export resolution and package queries. No Python.
param([Parameter(Mandatory=$true)][string]$RepoRoot)
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$r=[ordered]@{evidence='EV-0350';status='STOP';stage='PREFLIGHT';reason='UNKNOWN';elevated=$false;exports=$null;current=@();machine=@();bootstrapExecuted=$false;registrationExecuted=$false;displayExecuted=$false}
function Require([bool]$ok,[string]$code){if(-not $ok){throw $code}}
function Project-Package($p){
    [ordered]@{name=[string]$p.Name;version=[string]$p.Version;architecture=[string]$p.Architecture;status=[string]$p.Status;publisherId=[string]$p.PublisherId;signatureKind=[string]$p.SignatureKind}
}
$priorTemp=$env:TEMP; $priorTmp=$env:TMP
try {
    Require ($PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::Is64BitProcess) 'WINDOWS_POWERSHELL_X64_REQUIRED'
    $principal=New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    Require ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) 'ADMIN_REQUIRED'
    $r.elevated=$true
    $root=(Resolve-Path -LiteralPath $RepoRoot).ProviderPath
    $local=Join-Path $root '.academiq-local\p4-sdk-0335'
    $item=Get-Item -LiteralPath $local
    while($null -ne $item){
        Require ($item.PSIsContainer -and (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -eq 0)) 'WORKSPACE_PATH_UNSAFE'
        $item=$item.Parent
    }
    $work=Join-Path $local 'route-0350'
    Require (-not (Test-Path -LiteralPath $work)) 'ATTEMPT_ALREADY_EXISTS'
    [void](New-Item -ItemType Directory -Path $work)
    $env:TEMP=$work; $env:TMP=$work
    $r.stage='EXPORT_COMPILATION'
    $source=@'
using System;
using System.Runtime.InteropServices;
public static class AcademIQRoute0350 {
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true, ExactSpelling=true)]
    private static extern IntPtr LoadLibraryExW(string name, IntPtr file, uint flags);
    [DllImport("kernel32.dll", CharSet=CharSet.Ansi, SetLastError=true, ExactSpelling=true)]
    private static extern IntPtr GetProcAddress(IntPtr module, string name);
    [DllImport("kernel32.dll", SetLastError=true, ExactSpelling=true)]
    private static extern bool FreeLibrary(IntPtr module);
    public static bool Has(string library, string name) {
        IntPtr module=LoadLibraryExW(library, IntPtr.Zero, 0x800);
        if(module==IntPtr.Zero) throw new InvalidOperationException("SYSTEM_LIBRARY_LOAD_FAILED");
        try { return GetProcAddress(module,name)!=IntPtr.Zero; }
        finally { if(!FreeLibrary(module)) throw new InvalidOperationException("SYSTEM_LIBRARY_RELEASE_FAILED"); }
    }
}
'@
    Add-Type -TypeDefinition $source -Language CSharp -ErrorAction Stop
    $r.stage='EXPORT_SELFTEST'
    Require ([AcademIQRoute0350]::Has('kernelbase.dll','GetLastError')) 'POSITIVE_EXPORT_SELFTEST_FAILED'
    Require (-not [AcademIQRoute0350]::Has('kernelbase.dll','AcademIQNonexistentExport0350')) 'NEGATIVE_EXPORT_SELFTEST_FAILED'
    $r['exportSelfTests']=2
    $r.stage='EXPORT_QUERY'
    $selector=[AcademIQRoute0350]::Has('kernelbase.dll','TryCreatePackageDependency2')
    $api=[ordered]@{}
    $names=@('TryCreatePackageDependency','DeletePackageDependency','AddPackageDependency','RemovePackageDependency','GetResolvedPackageFullNameForPackageDependency','GetIdForPackageDependencyContext','GetCurrentPackageInfo3')
    foreach($name in $names){
        $api[$name]=[AcademIQRoute0350]::Has('api-ms-win-appmodel-runtime-l1-1-5.dll',$name)
    }
    $r.exports=[ordered]@{selector=$selector;apiSetExports=$api}
    $r.stage='PACKAGE_QUERY'
    # Same targeted queries as EV-0349, never reached in that attempt.
    $names=@('Microsoft.WindowsAppRuntime.2','Microsoft.WinAppRuntime.Main.2','Microsoft.WinAppRuntime.Singleton*','Microsoft.WinAppRuntime.DDLM.*')
    foreach($n in $names){
        foreach($p in @(Get-AppxPackage -Name $n -PackageTypeFilter Main,Framework,Resource,Bundle)){
            Require ($r.current.Count -lt 100) 'CURRENT_LIMIT'
            $r.current+=Project-Package $p
        }
        foreach($p in @(Get-AppxPackage -AllUsers -Name $n -PackageTypeFilter Main,Framework,Resource,Bundle)){
            Require ($r.machine.Count -lt 100) 'MACHINE_LIMIT'
            $r.machine+=Project-Package $p
        }
    }
    $r.status='ROUTE_INVENTORY_READY';$r.reason='NONE';$r.stage='AWAIT_REVIEW'
} catch {
    $msg=$_.Exception.Message
    $r.reason=if($msg -cmatch '^[A-Z][A-Z0-9_]{2,63}$'){$msg}else{$_.Exception.GetType().Name}
} finally {
    $env:TEMP=$priorTemp; $env:TMP=$priorTmp
}
$r | ConvertTo-Json -Depth 6 -Compress
