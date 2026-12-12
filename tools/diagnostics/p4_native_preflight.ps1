# Read-only feasibility inventory. No registration, scheduling, delivery or settings calls.
$ErrorActionPreference = 'Stop'
function Has-Command([string]$Name) {
    return [bool](Get-Command -Name $Name -ErrorAction SilentlyContinue)
}
try {
    $admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    if (-not $admin) { throw 'ADMIN_REQUIRED' }
    if ($PSVersionTable.PSEdition -ne 'Desktop') { throw 'WINDOWS_POWERSHELL_REQUIRED' }
    $manager = $false; $scheduled = $false; $notifier = $false; $xml = $false
    try { $manager = [bool][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType=WindowsRuntime] } catch {}
    try { $scheduled = [bool][Windows.UI.Notifications.ScheduledToastNotification, Windows.UI.Notifications, ContentType=WindowsRuntime] } catch {}
    try { $notifier = [bool][Windows.UI.Notifications.ToastNotifier, Windows.UI.Notifications, ContentType=WindowsRuntime] } catch {}
    try { $xml = [bool][Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType=WindowsRuntime] } catch {}
    $priorIds = @('org.academiq.p0integrated','org.academiq.p2overview')
    $identityCount = $null; $runtimeCount = $null
    if (Has-Command 'Get-StartApps') {
        try { $identityCount = @(Get-StartApps | Where-Object { $priorIds -contains $_.AppID }).Count } catch {}
    }
    if (Has-Command 'Get-AppxPackage') {
        try { $runtimeCount = @(Get-AppxPackage -Name 'Microsoft.WindowsAppRuntime*').Count } catch {}
    }
    [ordered]@{
        status='INVENTORY_ONLY'; elevated=$admin; windowsBuild=[Environment]::OSVersion.Version.Build
        powershell=$PSVersionTable.PSVersion.ToString()
        rustcPresent=(Has-Command 'rustc'); cargoPresent=(Has-Command 'cargo'); nodePresent=(Has-Command 'node')
        toastManagerType=$manager; scheduledToastType=$scheduled; toastNotifierType=$notifier; xmlType=$xml
        priorShellStartIdentityMatches=$identityCount; windowsAppRuntimePackages=$runtimeCount
        actualCandidateIdentityVerified=$false; nativeEffects=0; targetExperimentExecuted=$false
    } | ConvertTo-Json -Compress
} catch {
    $reason = if ($_.Exception.Message -in @('ADMIN_REQUIRED','WINDOWS_POWERSHELL_REQUIRED')) { $_.Exception.Message } else { 'INVENTORY_FAILED' }
    [ordered]@{status='STOP'; reason=$reason; nativeEffects=0; targetExperimentExecuted=$false} | ConvertTo-Json -Compress
    exit 1
}
