# EV-0349 / ADR-049. Read-only target route inspection; never call dependency or SDK APIs.
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$r=[ordered]@{evidence='EV-0349';status='STOP';reason='UNKNOWN';elevated=$false;exports=$null;current=@();machine=@();bootstrapExecuted=$false;registrationExecuted=$false;displayExecuted=$false}
function Require([bool]$ok,[string]$code){if(-not $ok){throw $code}}
function Project-Package($p){
    [ordered]@{name=[string]$p.Name;version=[string]$p.Version;architecture=[string]$p.Architecture;status=[string]$p.Status;publisherId=[string]$p.PublisherId;signatureKind=[string]$p.SignatureKind}
}
try {
    Require ($PSVersionTable.PSEdition -eq 'Desktop' -and [Environment]::Is64BitProcess) 'WINDOWS_POWERSHELL_X64_REQUIRED'
    $principal=New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    Require ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) 'ADMIN_REQUIRED'
    $r.elevated=$true
    $code=@'
import ctypes,json,sys,struct
assert sys.version_info[:2]==(3,12) and struct.calcsize("P")==8
k=ctypes.WinDLL("kernelbase.dll",winmode=0x800)
def has(d,n):
    try: getattr(d,n);return True
    except AttributeError:return False
names=("TryCreatePackageDependency","DeletePackageDependency","AddPackageDependency","RemovePackageDependency","GetResolvedPackageFullNameForPackageDependency","GetIdForPackageDependencyContext","GetCurrentPackageInfo3")
try:
    a=ctypes.WinDLL("api-ms-win-appmodel-runtime-l1-1-5.dll",winmode=0x800)
    result={n:has(a,n) for n in names}
except OSError:
    result={n:False for n in names}
print(json.dumps({"selector":has(k,"TryCreatePackageDependency2"),"apiSetExports":result}))
'@
    $exe=(Get-Command python.exe -CommandType Application -ErrorAction Stop).Source
    $out=& $exe -I -B -c $code
    Require ($LASTEXITCODE -eq 0) 'EXPORT_QUERY_FAILED'
    $r.exports=($out -join "") | ConvertFrom-Json
    # Query exact vendor-family prefixes independently, with and without current-user scope.
    # Machine-wide results contain only public package identities; never serialize user data.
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
    $r.status='ROUTE_INVENTORY_READY';$r.reason='NONE'
} catch {
    $msg=$_.Exception.Message
    $r.reason=if($msg -cmatch '^[A-Z][A-Z0-9_]{2,63}$'){$msg}else{$_.Exception.GetType().Name}
}
$r | ConvertTo-Json -Depth 6 -Compress
