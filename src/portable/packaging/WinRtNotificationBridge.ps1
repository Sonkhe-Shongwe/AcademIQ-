param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('register-identity', 'check-setting', 'show-immediate', 'schedule', 'list-scheduled', 'cancel', 'query-history', 'apply-reminders', 'teardown')]
  [string]$Action,
  [string]$Aumid = 'AcademIQ.PerUser.EV0493',
  [string]$DisplayName = 'AcademIQ PerUser Test',
  [string]$ExePath = '',
  [string]$ShortcutPath = '',
  [string]$Tag = '',
  [string]$Group = 'academiq-ev0493',
  [int]$DelaySeconds = 12,
  [int]$WaitReadySeconds = 0,
  [string]$Title = 'AcademIQ Scheduled Reminder',
  [string]$Body = 'Coursework session starting soon.',
  [switch]$RequireClean
)

$ErrorActionPreference = 'Stop'

function Get-DefaultShortcutPath {
  if ($ShortcutPath -and $ShortcutPath.Trim()) { return $ShortcutPath.Trim() }
  $programs = [Environment]::GetFolderPath('Programs')
  if ($Aumid -eq 'AcademIQ.PerUser.EV0493') {
    return (Join-Path $programs 'AcademIQ PerUser EV0493.lnk')
  }
  $safe = ($Aumid -replace '[^A-Za-z0-9._-]', '_')
  return (Join-Path $programs ("AcademIQ PerUser " + $safe + ".lnk"))
}

function Load-WinRtToastTypes {
  $null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
  $null = [Windows.UI.Notifications.ToastNotification, Windows.UI.Notifications, ContentType = WindowsRuntime]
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

[StructLayout(LayoutKind.Explicit, Size = 24)]
public struct AqPropVariant : IDisposable {
    [FieldOffset(0)] public ushort vt;
    [FieldOffset(8)] public IntPtr pwszVal;
    public static AqPropVariant FromString(string val) {
        return new AqPropVariant { vt = 31 /* VT_LPWSTR */, pwszVal = Marshal.StringToCoTaskMemUni(val) };
    }
    public string AsString() {
        if (vt == 31 && pwszVal != IntPtr.Zero) {
            return Marshal.PtrToStringUni(pwszVal);
        }
        return null;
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
    [PreserveSig] int GetCount(out uint cProps);
    [PreserveSig] int GetAt(uint iProp, out AqPropertyKey pkey);
    [PreserveSig] int GetValue(ref AqPropertyKey key, out AqPropVariant pv);
    [PreserveSig] int SetValue(ref AqPropertyKey key, ref AqPropVariant pv);
    [PreserveSig] int Commit();
}

public static class AcademIQShelLinkHelper {
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    private static extern void SHChangeNotify(uint wEventId, uint uFlags, string dwItem1, string dwItem2);

    [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
    private static extern void SHGetPropertyStoreFromParsingName(string pszPath, IntPtr pbc, uint flags, ref Guid riid, [MarshalAs(UnmanagedType.Interface)] out IAqPropertyStore ppv);

    [DllImport("ole32.dll")]
    private static extern int PropVariantClear(ref AqPropVariant pv);

    private const uint SHCNE_CREATE = 0x00000002;
    private const uint SHCNE_DELETE = 0x00000004;
    private const uint SHCNE_ASSOCCHANGED = 0x08000000;
    private const uint SHCNF_PATHW = 0x0005;
    private const uint SHCNF_IDLIST = 0x0000;

    public static void CreateAumidShortcut(string shortcutPath, string targetExe, string workDir, string description, string aumid, string iconPath) {
        var link = (IAqShellLinkW)new AqShellLinkCoClass();
        link.SetPath(targetExe);
        link.SetWorkingDirectory(workDir);
        link.SetDescription(description);
        link.SetIconLocation(string.IsNullOrEmpty(iconPath) ? targetExe : iconPath, 0);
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
        SHChangeNotify(SHCNE_CREATE, SHCNF_PATHW, shortcutPath, null);
        SHChangeNotify(SHCNE_ASSOCCHANGED, SHCNF_IDLIST, null, null);
    }

    public static string ReadAumidFromShortcut(string shortcutPath) {
        Guid iid = new Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99");
        IAqPropertyStore propStore;
        SHGetPropertyStoreFromParsingName(shortcutPath, IntPtr.Zero, 0, ref iid, out propStore);
        var aumidKey = new AqPropertyKey { fmtid = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"), pid = 5 };
        AqPropVariant pv;
        int hrGet = propStore.GetValue(ref aumidKey, out pv);
        if (hrGet != 0) Marshal.ThrowExceptionForHR(hrGet);
        try {
            return pv.AsString();
        } finally {
            PropVariantClear(ref pv);
        }
    }

    public static void NotifyShortcutDeleted(string shortcutPath) {
        SHChangeNotify(SHCNE_DELETE, SHCNF_PATHW, shortcutPath, null);
        SHChangeNotify(SHCNE_ASSOCCHANGED, SHCNF_IDLIST, null, null);
    }
}
'@
}

function Read-NotifierSettingSafe([string]$TargetAumid) {
  try {
    $n = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($TargetAumid)
    $s = $n.get_Setting()
    return @{ ok = $true; setting = $s.ToString(); hresult = $null; error = $null }
  } catch {
    $hr = $_.Exception.HResult
    if ($_.Exception.InnerException) { $hr = $_.Exception.InnerException.HResult }
    return @{
      ok = $false
      setting = 'UNKNOWN'
      hresult = ('0x{0:X8}' -f $hr)
      error = $_.Exception.Message
    }
  }
}

function Read-HistoryListSafe([string]$TargetAumid) {
  $list = [Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory($TargetAumid)
  $out = @()
  if ($null -ne $list) {
    foreach ($item in $list) {
      if ($null -ne $item) {
        $exp = $null
        try {
          if ($item.ExpirationTime) {
            $exp = $item.ExpirationTime.ToUniversalTime().ToString('o')
          }
        } catch {}
        $out += @{ tag = $item.Tag; group = $item.Group; expiresUtc = $exp }
      }
    }
  }
  return ,$out
}

function New-ToastXmlDocument([string]$TitleText, [string]$BodyText) {
  $safeTitle = [Security.SecurityElement]::Escape($TitleText)
  $safeBody = [Security.SecurityElement]::Escape($BodyText)
  $xmlStr = "<toast><visual><binding template=`"ToastGeneric`"><text>$safeTitle</text><text>$safeBody</text></binding></visual></toast>"
  $doc = New-Object Windows.Data.Xml.Dom.XmlDocument
  $doc.LoadXml($xmlStr)
  return $doc
}

$lnk = Get-DefaultShortcutPath
$aumidRegPath = "HKCU:\Software\Classes\AppUserModelId\$Aumid"
$notifSettingsPath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Notifications\Settings\$Aumid"

switch ($Action) {
  'register-identity' {
    if (-not $ExePath -or -not (Test-Path $ExePath)) { throw "EXE_PATH_MISSING:$ExePath" }
    Ensure-ShellLinkHelper
    $workDir = Split-Path -Parent $ExePath
    $lnkDir = Split-Path -Parent $lnk
    $icoCandidate = Join-Path $workDir 'academiq.ico'
    $iconPath = if (Test-Path $icoCandidate) { $icoCandidate } else { $ExePath }
    $pngCandidate = Join-Path $workDir 'academiq-icon-256.png'
    if (-not (Test-Path $lnkDir)) { New-Item -ItemType Directory -Path $lnkDir -Force | Out-Null }
    [AcademIQShelLinkHelper]::CreateAumidShortcut($lnk, $ExePath, $workDir, $DisplayName, $Aumid, $iconPath)
    $readBackAumid = [AcademIQShelLinkHelper]::ReadAumidFromShortcut($lnk)
    New-Item -Path $aumidRegPath -Force | Out-Null
    Set-ItemProperty -Path $aumidRegPath -Name 'DisplayName' -Value $DisplayName -Type String
    Set-ItemProperty -Path $aumidRegPath -Name 'IconBackgroundColor' -Value '07123E' -Type String
    if (Test-Path $pngCandidate) {
      Set-ItemProperty -Path $aumidRegPath -Name 'IconUri' -Value $pngCandidate -Type String
    }
    Set-ItemProperty -Path $aumidRegPath -Name 'ShowInSettings' -Value 1 -Type DWord
    @{
      ok = ($readBackAumid -eq $Aumid)
      action = 'register-identity'
      aumid = $Aumid
      readBackAumid = $readBackAumid
      shortcutPath = $lnk
      shortcutExists = (Test-Path $lnk)
      aumidKeyExists = (Test-Path $aumidRegPath)
    } | ConvertTo-Json -Compress
  }

  'check-setting' {
    Load-WinRtToastTypes
    $sw = [Diagnostics.Stopwatch]::StartNew()
    $attempts = 0
    $last = $null
    $deadlineMs = [Math]::Max(0, $WaitReadySeconds) * 1000
    do {
      $attempts++
      $last = Read-NotifierSettingSafe -TargetAumid $Aumid
      if ($last.ok) { break }
      if ($sw.ElapsedMilliseconds -ge $deadlineMs) { break }
      Start-Sleep -Milliseconds 300
    } while ($true)
    $sw.Stop()
    @{
      ok = $last.ok
      action = 'check-setting'
      aumid = $Aumid
      setting = $last.setting
      hresult = $last.hresult
      error = $last.error
      attempts = $attempts
      elapsedMs = [int]$sw.ElapsedMilliseconds
    } | ConvertTo-Json -Compress
  }

  'show-immediate' {
    if (-not $Tag) { throw 'TAG_REQUIRED' }
    Load-WinRtToastTypes
    try {
      $doc = New-ToastXmlDocument -TitleText $Title -BodyText $Body
      $toast = New-Object Windows.UI.Notifications.ToastNotification($doc)
      $toast.Tag = $Tag
      $toast.Group = $Group
      $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($Aumid)
      $notifier.Show($toast)
      $shownAt = [DateTimeOffset]::UtcNow.ToString('o')
      Start-Sleep -Milliseconds 350
      $settingInfo = Read-NotifierSettingSafe -TargetAumid $Aumid
      $histList = Read-HistoryListSafe -TargetAumid $Aumid
      @{
        ok = $true
        action = 'show-immediate'
        aumid = $Aumid
        tag = $Tag
        group = $Group
        shownAtUtc = $shownAt
        setting = $settingInfo.setting
        settingHresult = $settingInfo.hresult
        historyCount = $histList.Count
        history = $histList
      } | ConvertTo-Json -Depth 4 -Compress
    } catch {
      $hr = $_.Exception.HResult
      if ($_.Exception.InnerException) { $hr = $_.Exception.InnerException.HResult }
      @{
        ok = $false
        action = 'show-immediate'
        aumid = $Aumid
        tag = $Tag
        hresult = ('0x{0:X8}' -f $hr)
        error = $_.Exception.Message
      } | ConvertTo-Json -Compress
    }
  }

  'schedule' {
    if (-not $Tag) { throw 'TAG_REQUIRED' }
    Load-WinRtToastTypes
    try {
      $doc = New-ToastXmlDocument -TitleText $Title -BodyText $Body
      $fireAt = [DateTimeOffset]::UtcNow.AddSeconds($DelaySeconds)
      $toast = New-Object Windows.UI.Notifications.ScheduledToastNotification($doc, $fireAt)
      $toast.Tag = $Tag
      $toast.Group = $Group
      $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($Aumid)
      $notifier.AddToSchedule($toast)
      $settingInfo = Read-NotifierSettingSafe -TargetAumid $Aumid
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
        setting = $settingInfo.setting
        settingHresult = $settingInfo.hresult
        scheduledCount = $scheduled.Count
        scheduled = $scheduled
      } | ConvertTo-Json -Depth 4 -Compress
    } catch {
      $hr = $_.Exception.HResult
      if ($_.Exception.InnerException) { $hr = $_.Exception.InnerException.HResult }
      @{
        ok = $false
        action = 'schedule'
        aumid = $Aumid
        tag = $Tag
        hresult = ('0x{0:X8}' -f $hr)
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
      $hr = $_.Exception.HResult
      if ($_.Exception.InnerException) { $hr = $_.Exception.InnerException.HResult }
      @{
        ok = $false
        action = 'cancel'
        aumid = $Aumid
        tag = $Tag
        hresult = ('0x{0:X8}' -f $hr)
        error = $_.Exception.Message
      } | ConvertTo-Json -Compress
    }
  }

  'query-history' {
    Load-WinRtToastTypes
    try {
      $settingInfo = Read-NotifierSettingSafe -TargetAumid $Aumid
      $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($Aumid)
      $scheduled = @($notifier.GetScheduledToastNotifications() | ForEach-Object {
        @{ tag = $_.Tag; group = $_.Group; deliveryTimeUtc = $_.DeliveryTime.ToUniversalTime().ToString('o') }
      })
      $histList = Read-HistoryListSafe -TargetAumid $Aumid
      @{
        ok = $true
        action = 'query-history'
        aumid = $Aumid
        setting = $settingInfo.setting
        settingHresult = $settingInfo.hresult
        scheduledCount = $scheduled.Count
        scheduled = $scheduled
        historyCount = $histList.Count
        history = $histList
      } | ConvertTo-Json -Depth 4 -Compress
    } catch {
      $hr = $_.Exception.HResult
      if ($_.Exception.InnerException) { $hr = $_.Exception.InnerException.HResult }
      @{
        ok = $false
        action = 'query-history'
        aumid = $Aumid
        scheduledCount = 0
        historyCount = 0
        hresult = ('0x{0:X8}' -f $hr)
        error = $_.Exception.Message
      } | ConvertTo-Json -Compress
    }
  }

  'apply-reminders' {
    # Product-only batch. Accept opaque occurrence identities and fixed copy.
    if ($Group -notmatch '^aq[0-9a-f]{14}$') { throw 'REMINDER_SCOPE' }
    Load-WinRtToastTypes
    $request = [Console]::In.ReadLine()
    if (-not $request -or $request.Length -gt 8192) { throw 'REMINDER_REQUEST' }
    $batch = $request | ConvertFrom-Json
    $ops = @($batch.operations | Where-Object { $null -ne $_ })
    if ($ops.Count -gt 12 -or ($batch.clear -and $ops.Count)) { throw 'REMINDER_BATCH' }
    foreach ($op in $ops) {
      if ($op.tag -notmatch '^[0-9a-f]{16}$' -or $op.kind -notin @('SCHEDULE', 'CANCEL')) { throw 'REMINDER_OPERATION' }
      if ($op.kind -eq 'SCHEDULE' -and ($op.target -notin @('ASSESSMENT', 'SESSION', 'TASK', 'CUSTOM') -or $op.utc -notmatch '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$')) {
        throw 'REMINDER_TRIGGER'
      }
    }
    $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($Aumid)
    $setting = Read-NotifierSettingSafe $Aumid
    $copy = @{
      ASSESSMENT = 'Assessment deadline reminder'
      SESSION = 'Study session reminder'
      TASK = 'Academic task reminder'
      CUSTOM = 'Academic reminder'
    }
    if ($batch.clear -eq $true) {
      foreach ($queued in @($notifier.GetScheduledToastNotifications() | Where-Object Group -eq $Group)) {
        $notifier.RemoveFromSchedule($queued)
      }
    }
    $results = @(foreach ($op in $ops) {
      $result = 'UNKNOWN'
      try {
        $matching = @($notifier.GetScheduledToastNotifications() | Where-Object { $_.Tag -ceq $op.tag -and $_.Group -ceq $Group })
        if ($op.kind -eq 'CANCEL') {
          foreach ($queued in $matching) { $notifier.RemoveFromSchedule($queued) }
          $remaining = @($notifier.GetScheduledToastNotifications() | Where-Object { $_.Tag -ceq $op.tag -and $_.Group -ceq $Group })
          if ($remaining.Count -eq 0) { $result = 'CANCELLED' }
        } elseif ($setting.setting -eq 'Enabled') {
          $when = [DateTimeOffset]::Parse($op.utc, [Globalization.CultureInfo]::InvariantCulture)
          if ($matching.Count -eq 1 -and [Math]::Abs(($matching[0].DeliveryTime - $when).TotalSeconds) -lt 1) {
            $result = 'REGISTERED'
          } elseif ($matching.Count -eq 0 -and $when -gt [DateTimeOffset]::UtcNow) {
            $xml = New-ToastXmlDocument -TitleText $copy[$op.target] -BodyText 'Open AcademIQ to review your reminders.'
            $toast = New-Object Windows.UI.Notifications.ScheduledToastNotification($xml, $when)
            $toast.Tag = $op.tag
            $toast.Group = $Group
            $notifier.AddToSchedule($toast)
            $verified = @($notifier.GetScheduledToastNotifications() | Where-Object { $_.Tag -ceq $op.tag -and $_.Group -ceq $Group })
            if ($verified.Count -eq 1) { $result = 'REGISTERED' }
          } elseif ($matching.Count -eq 0) {
            $result = 'ABSENT'
          }
        } elseif ($setting.ok -and $matching.Count -eq 0) {
          $result = 'ABSENT'
        }
      } catch {}
      @{ tag = $op.tag; kind = $op.kind; result = $result }
    })
    $scheduled = @($notifier.GetScheduledToastNotifications() | Where-Object Group -ceq $Group | ForEach-Object { $_.Tag })
    $history = $null
    try { $history = @(Read-HistoryListSafe $Aumid | ForEach-Object { $_ } | Where-Object { $_.group -ceq $Group } | ForEach-Object { $_.tag }) } catch {}
    @{
      ok = $true; action = 'apply-reminders'; aumid = $Aumid; group = $Group
      setting = $setting.setting; scheduled = $scheduled; history = $history; results = $results
    } | ConvertTo-Json -Depth 5 -Compress
  }

  'teardown' {
    if ($RequireClean) {
      $installDir = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..\..\..')).Path
      $running = @(Get-CimInstance Win32_Process -Filter "Name='AcademIQ.exe' OR Name='node.exe' OR Name='v16_custody_worker.exe'" -OperationTimeoutSec 5 |
        Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($installDir + '\', [StringComparison]::OrdinalIgnoreCase) })
      if ($running.Count) { exit 13 }
    }
    $schedCleared = 0
    $histCleared = $false
    try {
      Load-WinRtToastTypes
      $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($Aumid)
      foreach ($item in @($notifier.GetScheduledToastNotifications())) {
        $notifier.RemoveFromSchedule($item)
        $schedCleared++
      }
      $histMgr = [Windows.UI.Notifications.ToastNotificationManager]::History
      foreach ($hItem in (Read-HistoryListSafe -TargetAumid $Aumid)) {
        try {
          if ($hItem.group) { $histMgr.Remove($hItem.tag, $hItem.group, $Aumid) }
          else { $histMgr.Remove($hItem.tag) }
        } catch {}
      }
      $histMgr.Clear($Aumid)
      $histCleared = $true
    } catch {
      # Keep going so shortcut & HKCU keys are always removed
    }
    # Query while the test identity is still registered. An unreadable queue is unknown.
    $remSched = $null
    $remHist = $null
    for ($i = 0; $i -lt 20; $i++) {
      try {
        Load-WinRtToastTypes
        $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($Aumid)
        $remSched = @($notifier.GetScheduledToastNotifications()).Count
        $remHist = (Read-HistoryListSafe -TargetAumid $Aumid).Count
        if ($remSched -eq 0 -and $remHist -eq 0) { break }
        if ($remHist -gt 0 -and ($i -eq 5 -or $i -eq 12)) {
          [Windows.UI.Notifications.ToastNotificationManager]::History.Clear($Aumid)
        }
      } catch {
        $remSched = $null
        $remHist = $null
      }
      Start-Sleep -Milliseconds 150
    }
    $observationAvailable = ($null -ne $remSched -and $null -ne $remHist)
    if ($RequireClean -and (-not $observationAvailable -or $remSched -ne 0 -or $remHist -ne 0)) { exit 13 }
    if (Test-Path $lnk) {
      Remove-Item -Path $lnk -Force -ErrorAction SilentlyContinue
      try {
        Ensure-ShellLinkHelper
        [AcademIQShelLinkHelper]::NotifyShortcutDeleted($lnk)
      } catch {}
    }
    if (Test-Path $aumidRegPath) { Remove-Item -Path $aumidRegPath -Recurse -Force -ErrorAction SilentlyContinue }
    if ($Aumid -like 'AcademIQ.PerUser.*' -and (Test-Path $notifSettingsPath)) {
      Remove-Item -Path $notifSettingsPath -Recurse -Force -ErrorAction SilentlyContinue
    }

    $preserveUserSetting = ($RequireClean -and $Aumid -eq 'AcademIQ.Desktop')
    $cleanup = @{
      ok = $observationAvailable -and (-not (Test-Path $lnk)) -and (-not (Test-Path $aumidRegPath)) -and
        ($preserveUserSetting -or -not (Test-Path $notifSettingsPath)) -and ($remSched -eq 0) -and ($remHist -eq 0)
      action = 'teardown'
      observationAvailable = $observationAvailable
      aumid = $Aumid
      scheduledCleared = $schedCleared
      historyCleared = $histCleared
      shortcutExists = (Test-Path $lnk)
      aumidKeyExists = (Test-Path $aumidRegPath)
      notifSettingsKeyExists = (Test-Path $notifSettingsPath)
      remainingScheduledCount = $remSched
      remainingHistoryCount = $remHist
    }
    $cleanup | ConvertTo-Json -Compress
    if ($RequireClean -and -not $cleanup.ok) { exit 13 }
  }
}
