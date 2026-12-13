#nullable enable
// EV-0345 / ADR-049 source-only ownership contract; no entry point or OS writes.
// The future launcher must independently establish runtime, token, scope and one-shot custody.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Microsoft.Win32;

namespace AcademIQ.P4.SdkProbe;

internal static class RegistrationOwnership
{
    internal const string Prefix = "AcademIQ.P4.Reg049.";
    internal const string AppIds = @"Software\Classes\AppUserModelId\";
    internal const string Classes = @"Software\Classes\CLSID\";
    internal const string Settings = @"Software\Microsoft\Windows\CurrentVersion\Notifications\Settings\";
    internal const string ActivationSuffix = " ----AppNotificationActivated:";

    internal static string NewIdentity() => Prefix + Guid.NewGuid().ToString("N");

    internal static bool IsCandidateIdentity(string id) =>
        id != null && id.StartsWith(Prefix, StringComparison.Ordinal) &&
        Guid.TryParseExact(id.Substring(Prefix.Length), "N", out var g) &&
        g != Guid.Empty;

    internal static bool ExactCommand(string command, string executable) =>
        !string.IsNullOrWhiteSpace(executable) &&
        Path.IsPathFullyQualified(executable) &&
        !executable.Contains('"') &&
        string.Equals(command, "\"" + executable + "\"" + ActivationSuffix,
            StringComparison.OrdinalIgnoreCase);

    internal static bool CanOwnActivator(string clsid, string command, string executable,
        ISet<string> userBefore, ISet<string> machineBefore) =>
        Guid.TryParseExact(clsid, "B", out var g) && g != Guid.Empty &&
        !userBefore.Contains(clsid) && !machineBefore.Contains(clsid) &&
        ExactCommand(command, executable);

    private static bool Exists(RegistryKey root, string path)
    {
        using var key = root.OpenSubKey(path, false);
        return key != null;
    }

    // Absence must distinguish a missing object from an inaccessible one.
    // Access or unexpected filesystem errors propagate; callers fail closed.
    private static bool FileObjectAbsent(string path)
    {
        try { _ = File.GetAttributes(path); return false; }
        catch (FileNotFoundException) { return true; }
        catch (DirectoryNotFoundException) { return true; }
    }

    internal static bool IdentityAbsent(string id, string executable, string localIconCache)
    {
        if (!IsCandidateIdentity(id) || !Path.IsPathFullyQualified(executable))
            return false;
        var pathKey = executable.Replace('\\', '.');
        return !Exists(Registry.CurrentUser, AppIds + id) &&
            !Exists(Registry.LocalMachine, AppIds + id) &&
            !Exists(Registry.ClassesRoot, @"AppUserModelId\" + id) &&
            !Exists(Registry.CurrentUser, AppIds + pathKey) &&
            !Exists(Registry.LocalMachine, AppIds + pathKey) &&
            !Exists(Registry.CurrentUser, Settings + id) &&
            FileObjectAbsent(Path.Combine(localIconCache, id + ".png"));
    }

    internal static HashSet<string> SnapshotClasses(RegistryKey root)
    {
        using var key = root.OpenSubKey(Classes.TrimEnd('\\'), false);
        if (key == null) throw new InvalidOperationException("CLASS_SNAPSHOT_UNAVAILABLE");
        return new HashSet<string>(key.GetSubKeyNames(), StringComparer.OrdinalIgnoreCase);
    }

    // Read only. A new GUID plus exact LocalServer32 path and dedicated app key are
    // necessary ownership evidence, not proof of private notification platform state.
    internal static string? OwnedActivator(string id, string executable,
        ISet<string> userBefore, ISet<string> machineBefore)
    {
        if (!IsCandidateIdentity(id) || Exists(Registry.LocalMachine, AppIds + id))
            return null;
        using var app = Registry.CurrentUser.OpenSubKey(AppIds + id, false);
        if (app?.GetValue("CustomActivator", null, RegistryValueOptions.DoNotExpandEnvironmentNames)
            is not string clsid) return null;
        if (!Guid.TryParseExact(clsid, "B", out _) || Exists(Registry.LocalMachine, Classes + clsid))
            return null;
        using var server = Registry.CurrentUser.OpenSubKey(Classes + clsid + @"\LocalServer32", false);
        var command = server?.GetValue("", null, RegistryValueOptions.DoNotExpandEnvironmentNames) as string;
        return command != null && CanOwnActivator(clsid, command, executable, userBefore, machineBefore)
            ? clsid : null;
    }

    internal static bool VisibleCleanup(string id, string clsid, string executable, string localIconCache) =>
        IsCandidateIdentity(id) && Guid.TryParseExact(clsid, "B", out _) &&
        IdentityAbsent(id, executable, localIconCache) &&
        !Exists(Registry.CurrentUser, Classes + clsid) &&
        !Exists(Registry.LocalMachine, Classes + clsid) &&
        !Exists(Registry.ClassesRoot, @"CLSID\" + clsid);

    // Called only by future compiled no-effect self-test, not automatically at startup.
    internal static int SelfTest(string absoluteFixture)
    {
        var id = Prefix + "0123456789abcdef0123456789abcdef";
        var clsid = "{01234567-89ab-cdef-0123-456789abcdef}";
        var empty = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var prior = new HashSet<string>(empty, StringComparer.OrdinalIgnoreCase) { clsid.ToUpperInvariant() };
        var cmd = "\"" + absoluteFixture + "\"" + ActivationSuffix;
        bool[] results = {
            IsCandidateIdentity(id), !IsCandidateIdentity("Unrelated.App"),
            !IsCandidateIdentity(Prefix + new string('0',32)),
            !IsCandidateIdentity(id + ".extra"),
            ExactCommand(cmd, absoluteFixture),
            !ExactCommand(cmd + " extra", absoluteFixture),
            !ExactCommand(cmd, absoluteFixture + ".other"),
            CanOwnActivator(clsid, cmd, absoluteFixture, empty, empty),
            !CanOwnActivator(clsid, cmd, absoluteFixture, prior, empty),
            !CanOwnActivator(clsid, cmd, absoluteFixture, empty, prior),
            !CanOwnActivator("invalid", cmd, absoluteFixture, empty, empty),
            !CanOwnActivator(clsid, "unrelated.exe", absoluteFixture, empty, empty)
        };
        if (results.Any(x => !x)) throw new InvalidOperationException("OWNERSHIP_SELFTEST_FAILED");
        return results.Length;
    }
}
