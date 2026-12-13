#nullable enable
// EV-0352 / ADR-049. Actual SDK registration adapter; no executable entry point.
// No target admission implementation is supplied yet. Do not wire to CLI or invoke.
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using Microsoft.Win32;
using Microsoft.Windows.AppNotifications;
namespace AcademIQ.P4.SdkProbe;

// Future implementation must establish the exact runtime graph and actual limited
// interactive token, verified fresh helper custody, notification platform readiness,
// independent read-only permission path and one-shot receipt before admitting effects.
// This interface alone is NOT evidence of those requirements.
internal interface IRegistrationAdmission
{
    bool VerifyBeforeIdentity(string executable, string icon, string cache);
    IndependentPermission ReadPermission(string identity, string displayName);
}

internal sealed class SdkRegistrationSession : IRegistrationOperations
{
    private readonly IRegistrationAdmission admission;
    private readonly string executable, icon, cache, identity, displayName;
    private HashSet<string>? userBefore, machineBefore;
    private AppNotificationManager? manager;
    private string? ownedClsid;
    private bool prepared, issued, returned, cleanupIssued;

    [DllImport("shell32.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
    private static extern int SetCurrentProcessExplicitAppUserModelID(string appId);
    [DllImport("shell32.dll", ExactSpelling = true)]
    private static extern int GetCurrentProcessExplicitAppUserModelID(out IntPtr appId);

    internal SdkRegistrationSession(IRegistrationAdmission admission, string executable,
        string icon, string cache)
    {
        this.admission = admission ?? throw new ArgumentNullException(nameof(admission));
        this.executable = executable;
        this.icon = icon;
        this.cache = cache;
        identity = RegistrationOwnership.NewIdentity();
        displayName = "AcademIQ registration feasibility " + identity.Substring(RegistrationOwnership.Prefix.Length);
    }

    // Typed filesystem checks instead of PowerShell provider metadata on DirectoryInfo.Parent.
    // Caller must also establish containment, hash pins and exclusive attempt custody.
    internal static bool PlainExistingPath(FileSystemInfo item)
    {
        while (item != null)
        {
            item.Refresh();
            if (!item.Exists || (item.Attributes & FileAttributes.ReparsePoint) != 0)
                return false;
            if (item is FileInfo file) item = file.Directory!;
            else if (item is DirectoryInfo directory) item = directory.Parent!;
            else return false;
        }
        return true;
    }

    internal string CandidateIdentity => identity;

    public bool Prepare()
    {
        if (prepared || issued) return false;
        // No actual SDK or process identity calls before external admission.
        if (!admission.VerifyBeforeIdentity(executable, icon, cache)) return false;
        if (!Path.IsPathFullyQualified(executable) || !Path.IsPathFullyQualified(icon) ||
            !Path.IsPathFullyQualified(cache) ||
            !string.Equals(Environment.ProcessPath, executable, StringComparison.OrdinalIgnoreCase) ||
            !PlainExistingPath(new FileInfo(executable)) || !PlainExistingPath(new FileInfo(icon)))
            return false;
        if (!string.Equals(Path.GetExtension(icon), ".png", StringComparison.OrdinalIgnoreCase))
            return false;
        string expectedCache = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Microsoft", "WindowsAppSDK");
        if (!string.Equals(Path.GetFullPath(cache), expectedCache, StringComparison.OrdinalIgnoreCase))
            return false;
        // The cache may be absent only within the narrow owner-approved SDK creation disposition.
        // GetAttributes distinguishes missing from inaccessible, unlike Directory.Exists.
        try
        {
            var attrs = File.GetAttributes(cache);
            if ((attrs & FileAttributes.Directory) == 0 ||
                !PlainExistingPath(new DirectoryInfo(cache))) return false;
        }
        catch (FileNotFoundException)
        {
            if (!PlainExistingPath(new DirectoryInfo(Path.GetDirectoryName(cache)!))) return false;
        }
        catch (DirectoryNotFoundException)
        {
            if (!PlainExistingPath(new DirectoryInfo(Path.GetDirectoryName(cache)!))) return false;
        }
        if (!RegistrationOwnership.IdentityAbsent(identity, executable, cache)) return false;
        userBefore = RegistrationOwnership.SnapshotClasses(Registry.CurrentUser);
        machineBefore = RegistrationOwnership.SnapshotClasses(Registry.LocalMachine);
        // Set explicit process-local identity before obtaining the manager.
        Marshal.ThrowExceptionForHR(SetCurrentProcessExplicitAppUserModelID(identity));
        IntPtr p = IntPtr.Zero;
        try
        {
            Marshal.ThrowExceptionForHR(GetCurrentProcessExplicitAppUserModelID(out p));
            if (!string.Equals(Marshal.PtrToStringUni(p), identity, StringComparison.Ordinal)) return false;
        }
        finally { if (p != IntPtr.Zero) Marshal.FreeCoTaskMem(p); }
        if (!AppNotificationManager.IsSupported()) return false;
        manager = AppNotificationManager.Default;
        prepared = true;
        return true;
    }

    public void Register()
    {
        if (!prepared || issued || manager == null) throw new InvalidOperationException("REGISTER_NOT_ADMITTED");
        issued = true;
        manager.Register(displayName, new Uri(icon, UriKind.Absolute));
        returned = true;
    }

    public bool VerifyOwnership()
    {
        if (!returned || userBefore == null || machineBefore == null) return false;
        ownedClsid = RegistrationOwnership.OwnedActivator(identity, executable, userBefore, machineBefore);
        return ownedClsid != null;
    }

    public bool SdkPermissionEnabled() =>
        ownedClsid != null && manager != null && manager.Setting == AppNotificationSetting.Enabled;

    public IndependentPermission ReadIndependentPermission() =>
        ownedClsid != null ? admission.ReadPermission(identity, displayName) : IndependentPermission.Unknown;

    public bool CleanupOwned()
    {
        if (!returned || cleanupIssued || ownedClsid == null || manager == null ||
            userBefore == null || machineBefore == null) return false;
        // Re-read ownership immediately before SDK cleanup. Never delete registry keys or cache manually.
        var current = RegistrationOwnership.OwnedActivator(identity, executable, userBefore, machineBefore);
        if (!string.Equals(current, ownedClsid, StringComparison.OrdinalIgnoreCase)) return false;
        cleanupIssued = true;
        manager.UnregisterAll();
        return RegistrationOwnership.VisibleCleanup(identity, ownedClsid, executable, cache);
    }
}
