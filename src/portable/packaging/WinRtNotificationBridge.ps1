param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('register-identity', 'check-setting', 'schedule', 'list-scheduled', 'cancel', 'query-history', 'teardown')]
  [string]$Action,
  [string]$Aumid = 'AcademIQ.PerUser.EV0493',
  [string]$DisplayName = 'AcademIQ PerUser Test',
  [string]$ExePath = '',
  [string]$ShortcutPath = '',
  [string]$Tag = '',
  [string]$Group = 'academiq-ev0493',
  [int]$DelaySeconds = 12,
  [string]$Title = 'AcademIQ Scheduled Reminder',
  [string]$Body = 'Coursework session starting soon.'
)

$ErrorActionPreference = 'Stop'

function Get-DefaultShortcutPath {
  if ($ShortcutPath -and $ShortcutPath.Trim()) { return $ShortcutPath.Trim() }
  $programs = [Environment]::GetFolderPath('Programs')
  return (Join-Path $programs 'AcademIQ PerUser EV0493.lnk')
}

function Load-WinRtToastTypes {
  $null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
  $null = [Windows.UI.Notifications.ScheduledToastNotification, Windows.UI.Notifications, ContentType = WindowsRuntime]
  $null = [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime]
}

function Ensure-ShellLinkHelper {
  if ('AcademIQShelLinkHelper' -as [type]) { return }
  Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;

[StructLayout(LayoutKind.Sequential, Pack = 4)]
public struct AqPropertyKey {
    public Guid fmtid;
    public uint pid;
}

[StructLayout(LayoutKind.Explicit)]
public struct AqPropVariant : IDisposable {
    [FieldOffset(0)] public ushort vt;
    [FieldOffset(8)] public IntPtr pwszVal;
    public static AqPropVariant FromString(string val) {
        return new AqPropVariant { vt = 31 /* VT_LPWSTR */, pwszVal = Marshal.StringToCoTaskMemUni(val) };
    }
    public void Dispose() {
        if (pwszVal != IntPtr.Zero) {
            Marshal.FreeCoTaskMem(pwszVal);
            pwszVal = IntPtr.Zero;
        }
        vt = 0;
    }
}

[ComImport, Guid("00021401-0000-0000-C000-000000000046")]
internal class AqShellLinkCoClass {}

[ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("000214F9-0000-0000-C000-000000000046")]
internal interface IAqShellLinkW {
    void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] System.Text.StringBuilder pszFile, int cchMaxPath, IntPtr pfd, uint fFlags);
    void GetIDList(out IntPtr ppidl);
    void SetIDList(IntPtr pidl);
    void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] System.Text.StringBuilder pszName, int cchMaxName);
    void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string pszName);
    void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] System.Text.StringBuilder pszDir, int cchMaxPath);
    void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string pszDir);
    void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] System.Text.StringBuilder pszArgs, int cchMaxPath);
    void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string pszArgs);
    void GetHotkey(out short pwHotkey);
    void SetHotkey(short wHotkey);
    void GetShowCmd(out int piShowCmd);
    void SetShowCmd(int iShowCmd);
    void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] System.Text.StringBuilder pszIconPath, int cchIconPath, out int piIcon);
    void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string pszIconPath, int iIcon);
    void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string pszPathRel, uint dwReserved);
    void Resolve(IntPtr hwnd, uint fFlags);
    void SetPath([MarshalAs(UnmanagedType.LPWStr)] string pszFile);
}

[ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99")]
internal interface IAqPropertyStore {
    int GetCount(out uint cProps);
    int GetAt(uint iProp, out AqPropertyKey pkey);
    int GetValue(ref AqPropertyKey key, out AqPropVariant pv);
    int SetValue(ref AqPropertyKey key, ref AqPropVariant pv);
    int Commit();
}

public static class AcademIQShelLinkHelper {
    public static void CreateAumidShortcut(string shortcutPath, string targetExe, string workDir, string description, string aumid) {
        var link = (IAqShellLinkW)new AqShellLinkCoClass();
        link.SetPath(targetExe);
        link.SetWorkingDirectory(workDir);
        link.SetDescription(description);
        var propStore = (IAqPropertyStore)link;
        var aumidKey = new AqPropertyKey { fmtid = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"), pid = 5 };
        var pv = AqPropVariant.FromString(aumid);
        try {
            int hrSet = propStore.SetValue(ref aumidKey, ref pv);
            if (hrSet != 0) Marshal.ThrowExceptionForHR(hrSet);
            int hrCommit = propStore.Commit();
            if (hrCommit != 0) Marshal.ThrowExceptionForHR(hrCommit);
        } finally {
            pv.Dispose();
        }
        ((IPersistFile)link).Save(shortcutPath, true);
    }
}
'@
}

$lnk = Get-DefaultShortcutPath
$aumidRegPath = "HKCU:\Software\Classes\AppUserModelId\$Aumid"

switch ($Action) {
  'register-identity' {
    if (-not $ExePath -or -not (Test-Path $ExePath)) { throw "EXE_PATH_MISSING:$ExePath" }
    Ensure-ShellLinkHelper
    $workDir = Split-Path -Parent $ExePath
    $lnkDir = Split-Path -Parent $lnk
    if (-not (Test-Path $lnkDir)) { New-Item -ItemType Directory -Path $lnkDir -Force | Out-Null }
    [AcademIQShelLinkHelper]::CreateAumidShortcut($lnk, $ExePath, $workDir, $DisplayName, $Aumid)
    New-Item -Path $aumidRegPath -Force | Out-Null
    Set-ItemProperty -Path $aumidRegPath -Name 'DisplayName' -Value $DisplayName -Type String
    @{
      ok = $true
      action = 'register-identity'
      aumid = $Aumid
      shortcutPath = $lnk
      shortcutExists = (Test-Path $lnk)
      aumidKeyExists = (Test-Path $aumidRegPath)
    } | ConvertTo-Json -Compress
  }

  'check-setting' {
    Load-WinRtToastTypes
    try {
      $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($Aumid)
      $setting = $notifier.Setting.ToString()
      @{
        ok = $true
        action = 'check-setting'
        aumid = $Aumid
        setting = $setting
        hresult = $null
      } | ConvertTo-Json -Compress
    } catch {
      @{
        ok = $false
        action = 'check-setting'
        aumid = $Aumid
        setting = 'UNKNOWN'
        hresult = ('0x{0:X8}' -f ($_.Exception.HResult))
        error = $_.Exception.Message
      } | ConvertTo-Json -Compress
    }
  }

  'schedule' {
    if (-not $Tag) { throw 'TAG_REQUIRED' }
    Load-WinRtToastTypes
    try {
      $safeTitle = [Security.SecurityElement]::Escape($Title)
      $safeBody = [Security.SecurityElement]::Escape($Body)
      $xmlStr = "<toast><visual><binding template=`"ToastGeneric`"><text>$safeTitle</text><text>$safeBody</text></binding></visual></toast>"
      $doc = New-Object Windows.Data.Xml.Dom.XmlDocument
      $doc.LoadXml($xmlStr)
      $fireAt = [DateTimeOffset]::UtcNow.AddSeconds($DelaySeconds)
      $toast = New-Object Windows.UI.Notifications.ScheduledToastNotification($doc, $fireAt)
      $toast.Tag = $Tag
      $toast.Group = $Group
      $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($Aumid)
      $notifier.AddToSchedule($toast)
      $scheduled = @($notifier.GetScheduledToastNotifications() | Where-Object { $_.Group -eq $Group } | ForEach-Object {
        @{ tag = $_.Tag; group = $_.Group; deliveryTimeUtc = $_.DeliveryTime.ToUniversalTime().ToString('o') }
      })
      @{
        ok = $true
        action = 'schedule'
        aumid = $Aumid
        tag = $Tag
        group = $Group
        deliveryTimeUtc = $fireAt.ToString('o')
        scheduledCount = $scheduled.Count
        scheduled = $scheduled
      } | ConvertTo-Json -Depth 4 -Compress
    } catch {
      @{
        ok = $false
        action = 'schedule'
        aumid = $Aumid
        tag = $Tag
        hresult = ('0x{0:X8}' -f ($_.Exception.HResult))
        error = $_.Exception.Message
      } | ConvertTo-Json -Compress
    }
  }

  'list-scheduled' {
    Load-WinRtToastTypes
    $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($Aumid)
    $scheduled = @($notifier.GetScheduledToastNotifications() | ForEach-Object {
      @{ tag = $_.Tag; group = $_.Group; deliveryTimeUtc = $_.DeliveryTime.ToUniversalTime().ToString('o') }
    })
    @{
      ok = $true
      action = 'list-scheduled'
      aumid = $Aumid
      scheduledCount = $scheduled.Count
      scheduled = $scheduled
    } | ConvertTo-Json -Depth 4 -Compress
  }

  'cancel' {
    if (-not $Tag) { throw 'TAG_REQUIRED' }
    Load-WinRtToastTypes
    try {
      $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($Aumid)
      $before = @($notifier.GetScheduledToastNotifications())
      $removed = 0
      foreach ($item in $before) {
        if ($item.Tag -eq $Tag -and (-not $Group -or $item.Group -eq $Group)) {
          $notifier.RemoveFromSchedule($item)
          $removed++
        }
      }
      $after = @($notifier.GetScheduledToastNotifications() | ForEach-Object {
        @{ tag = $_.Tag; group = $_.Group; deliveryTimeUtc = $_.DeliveryTime.ToUniversalTime().ToString('o') }
      })
      @{
        ok = $true
        action = 'cancel'
        aumid = $Aumid
        tag = $Tag
        removed = $removed
        scheduledCountAfter = $after.Count
        scheduled = $after
      } | ConvertTo-Json -Depth 4 -Compress
    } catch {
      @{
        ok = $false
        action = 'cancel'
        aumid = $Aumid
        tag = $Tag
        hresult = ('0x{0:X8}' -f ($_.Exception.HResult))
        error = $_.Exception.Message
      } | ConvertTo-Json -Compress
    }
  }

  'query-history' {
    Load-WinRtToastTypes
    try {
      $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($Aumid)
      $scheduled = @($notifier.GetScheduledToastNotifications() | ForEach-Object {
        @{ tag = $_.Tag; group = $_.Group; deliveryTimeUtc = $_.DeliveryTime.ToUniversalTime().ToString('o') }
      })
      $histList = @([Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory($Aumid) | ForEach-Object {
        @{ tag = $_.Tag; group = $_.Group; expiresUtc = if ($_.ExpirationTime) { $_.ExpirationTime.ToUniversalTime().ToString('o') } else { $null } }
      })
      @{
        ok = $true
        action = 'query-history'
        aumid = $Aumid
        scheduledCount = $scheduled.Count
        scheduled = $scheduled
        historyCount = $histList.Count
        history = $histList
      } | ConvertTo-Json -Depth 4 -Compress
    } catch {
      @{
        ok = $false
        action = 'query-history'
        aumid = $Aumid
        scheduledCount = 0
        historyCount = 0
        hresult = ('0x{0:X8}' -f ($_.Exception.HResult))
        error = $_.Exception.Message
      } | ConvertTo-Json -Compress
    }
  }

  'teardown' {
    $schedCleared = 0
    $histCleared = $false
    try {
      Load-WinRtToastTypes
      $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($Aumid)
      foreach ($item in @($notifier.GetScheduledToastNotifications())) {
        $notifier.RemoveFromSchedule($item)
        $schedCleared++
      }
      [Windows.UI.Notifications.ToastNotificationManager]::History.Clear($Aumid)
      $histCleared = $true
    } catch {
      # Keep going so shortcut & HKCU key are always removed
    }
    if (Test-Path $lnk) { Remove-Item -Path $lnk -Force -ErrorAction SilentlyContinue }
    if (Test-Path $aumidRegPath) { Remove-Item -Path $aumidRegPath -Recurse -Force -ErrorAction SilentlyContinue }

    $remSched = 0
    $remHist = 0
    try {
      Load-WinRtToastTypes
      $n2 = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($Aumid)
      $remSched = @($n2.GetScheduledToastNotifications()).Count
      $remHist = @([Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory($Aumid)).Count
    } catch { }

    @{
      ok = (-not (Test-Path $lnk)) -and (-not (Test-Path $aumidRegPath)) -and ($remSched -eq 0) -and ($remHist -eq 0)
      action = 'teardown'
      aumid = $Aumid
      scheduledCleared = $schedCleared
      historyCleared = $histCleared
      shortcutExists = (Test-Path $lnk)
      aumidKeyExists = (Test-Path $aumidRegPath)
      remainingScheduledCount = $remSched
      remainingHistoryCount = $remHist
    } | ConvertTo-Json -Compress
  }
}
