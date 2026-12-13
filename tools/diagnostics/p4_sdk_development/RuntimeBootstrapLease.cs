#nullable enable
// EV-0355 / ADR-049. Source-only explicit SDK bootstrap lease. No executable mode calls this.
// A later launcher must independently admit exact files, notification platform, permission path,
// least privilege, durable one-shot custody, and recovery before this is invoked.
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;

namespace AcademIQ.P4.SdkProbe;

internal sealed class RuntimeBootstrapLease
{
    [UnmanagedFunctionPointer(CallingConvention.Winapi, CharSet=CharSet.Unicode)]
    private delegate int Initialize(uint release, [MarshalAs(UnmanagedType.LPWStr)] string? tag,
        ulong minimumVersion, int options);
    [UnmanagedFunctionPointer(CallingConvention.Winapi)]
    private delegate void Shutdown();
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, ExactSpelling=true, SetLastError=true)]
    private static extern IntPtr LoadLibraryExW(string file, IntPtr reserved, uint flags);
    [DllImport("kernel32.dll", ExactSpelling=true, SetLastError=true)]
    [return:MarshalAs(UnmanagedType.Bool)]
    private static extern bool FreeLibrary(IntPtr module);
    private IntPtr module;
    private Shutdown? shutdown;
    internal bool Issued { get; private set; }
    internal bool Initialized { get; private set; }
    internal bool Bound { get; private set; }
    internal bool ShutdownIssued { get; private set; }
    internal bool GraphEmptyAfterShutdown { get; private set; }
    internal int? InitializeHResult { get; private set; }

    // Expected hash is supplied by the future verified package staging contract, not CLI/user input.
    // It must be derived from the already audited exact NuGet archive, and independently verified.
    internal bool Bind(string dllPath, string expectedSha256)
    {
        if (Issued || module != IntPtr.Zero || ShutdownIssued)
            throw new InvalidOperationException("BOOTSTRAP_ALREADY_ISSUED");
        if (!RuntimeAdmissionChecks.LimitedInteractiveToken() ||
            !RuntimeAdmissionChecks.UnpackagedIdentity() ||
            !RuntimeAdmissionChecks.ModernRouteAvailable() ||
            !RuntimeAdmissionChecks.DynamicGraphEmpty())
            return false;
        if (!Path.IsPathFullyQualified(dllPath) ||
            !string.Equals(Path.GetFileName(dllPath),"Microsoft.WindowsAppRuntime.Bootstrap.dll",StringComparison.OrdinalIgnoreCase) ||
            !SdkRegistrationSession.PlainExistingPath(new FileInfo(dllPath)) ||
            expectedSha256.Length!=64)
            return false;
        // Keep file open without write/delete sharing until native loader has mapped it.
        using var stream=new FileStream(dllPath,FileMode.Open,FileAccess.Read,FileShare.Read);
        if (!string.Equals(Convert.ToHexString(SHA256.HashData(stream)),expectedSha256,StringComparison.Ordinal))
            return false;
        module=LoadLibraryExW(dllPath,IntPtr.Zero,0x00000900); // DLL directory + System32 only
        if(module==IntPtr.Zero) return false;
        try
        {
            var initialize=Marshal.GetDelegateForFunctionPointer<Initialize>(
                NativeLibrary.GetExport(module,"MddBootstrapInitialize2"));
            shutdown=Marshal.GetDelegateForFunctionPointer<Shutdown>(
                NativeLibrary.GetExport(module,"MddBootstrapShutdown"));
            Issued=true;
            // Exact stable release and minimum; no UI, debug break, fail-fast or package identity NOOP.
            int hr=initialize(RuntimeAdmissionChecks.Release,null,RuntimeAdmissionChecks.Version,0);
            InitializeHResult=hr;
            if(hr<0) return false;
            Initialized=true;
            Bound=RuntimeAdmissionChecks.ExactBoundFramework();
            return Bound;
        }
        finally
        {
            // Do not free an initialized or uncertain bootstrap while SDK code may be live.
            // Failed/unknown activation must be settled by process exit and the external runner.
            if(!Issued && module!=IntPtr.Zero)
            {
                if(!FreeLibrary(module)) throw new InvalidOperationException("BOOTSTRAP_LIBRARY_RELEASE_FAILED");
                module=IntPtr.Zero;
            }
        }
    }
    // Called only after all SDK usage is finished; no retry of uncertain shutdown.
    // Keep the loaded native module mapped until process exit.
    internal bool Close()
    {
        if(!Initialized || ShutdownIssued || shutdown==null) return false;
        ShutdownIssued=true;
        shutdown();
        Bound=false;
        GraphEmptyAfterShutdown=RuntimeAdmissionChecks.DynamicGraphEmpty();
        return GraphEmptyAfterShutdown;
    }
}
