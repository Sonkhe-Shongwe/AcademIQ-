#nullable enable
// EV-0353 / ADR-049. Native readback primitives, not wired to an effect-capable entry point.
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.Principal;
using Microsoft.Win32.SafeHandles;

namespace AcademIQ.P4.SdkProbe;
internal static class RuntimeAdmissionChecks
{
    internal const uint Release = 0x00020007;
    internal const ulong Version = 0x0002000700020000;
    internal const string Family = "Microsoft.WindowsAppRuntime.2_8wekyb3d8bbwe";
    internal const string FullName = "Microsoft.WindowsAppRuntime.2_2.7.2.0_x64__8wekyb3d8bbwe";
    private const uint DynamicHeadDirect = 0x00100030;
    private const int InsufficientBuffer = 122, NoPackage = 15700;
    [StructLayout(LayoutKind.Sequential)]
    private struct PackageId
    {
        internal uint Reserved, Architecture;
        internal ulong Version;
        internal IntPtr Name, Publisher, ResourceId, PublisherId;
    }
    [StructLayout(LayoutKind.Sequential)]
    private struct PackageInfo
    {
        internal uint Reserved, Flags;
        internal IntPtr Path, FullName, Family;
        internal PackageId Id;
    }
    [DllImport("kernel32.dll", ExactSpelling=true)]
    private static extern int GetCurrentPackageInfo(uint flags, ref uint bytes, IntPtr buffer, out uint count);
    [DllImport("kernel32.dll", ExactSpelling=true, CharSet=CharSet.Unicode)]
    private static extern int GetCurrentPackageFullName(ref uint length, IntPtr name);
    [DllImport("kernel32.dll", ExactSpelling=true, CharSet=CharSet.Unicode, SetLastError=true)]
    private static extern IntPtr LoadLibraryExW(string name, IntPtr file, uint flags);
    [DllImport("kernel32.dll", ExactSpelling=true, CharSet=CharSet.Ansi, SetLastError=true)]
    private static extern IntPtr GetProcAddress(IntPtr module, string name);
    [DllImport("kernel32.dll", ExactSpelling=true, SetLastError=true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool FreeLibrary(IntPtr module);
    [DllImport("advapi32.dll", ExactSpelling=true, SetLastError=true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool GetTokenInformation(SafeAccessTokenHandle token, int type,
        IntPtr data, int length, out int returned);
    [DllImport("advapi32.dll", ExactSpelling=true)]
    private static extern IntPtr GetSidSubAuthorityCount(IntPtr sid);
    [DllImport("advapi32.dll", ExactSpelling=true)]
    private static extern IntPtr GetSidSubAuthority(IntPtr sid, uint index);

    // Exact Windows API selector used by pinned SDK 2.7.2; only resolve exports.
    internal static bool ModernRouteAvailable()
    {
        if (!OperatingSystem.IsWindows() || !Environment.Is64BitProcess) return false;
        if (!Exports("kernelbase.dll", new[] {"TryCreatePackageDependency2"})) return false;
        return Exports("api-ms-win-appmodel-runtime-l1-1-5.dll", new[] {
            "TryCreatePackageDependency", "DeletePackageDependency", "AddPackageDependency",
            "RemovePackageDependency", "GetResolvedPackageFullNameForPackageDependency",
            "GetIdForPackageDependencyContext", "GetCurrentPackageInfo3"});
    }
    private static bool Exports(string library, string[] names)
    {
        IntPtr module = LoadLibraryExW(library, IntPtr.Zero, 0x800); // system32
        if (module == IntPtr.Zero) return false;
        try { return names.All(n => GetProcAddress(module, n) != IntPtr.Zero); }
        finally { if (!FreeLibrary(module)) throw new Win32Exception(Marshal.GetLastWin32Error()); }
    }
    private static int ReadTokenInt(SafeAccessTokenHandle token, int type)
    {
        IntPtr p = Marshal.AllocHGlobal(4);
        try
        {
            if (!GetTokenInformation(token,type,p,4,out int size) || size != 4)
                throw new InvalidOperationException("TOKEN_INTEGER_QUERY_FAILED");
            return Marshal.ReadInt32(p);
        }
        finally { Marshal.FreeHGlobal(p); }
    }
    private static int Integrity(SafeAccessTokenHandle token)
    {
        bool first=GetTokenInformation(token,25,IntPtr.Zero,0,out int size);
        if (first || Marshal.GetLastWin32Error()!=InsufficientBuffer || size<16 || size>4096)
            throw new InvalidOperationException("TOKEN_INTEGRITY_SIZE");
        IntPtr p=Marshal.AllocHGlobal(size);
        try
        {
            if (!GetTokenInformation(token,25,p,size,out int actual) || actual<16 || actual>size)
                throw new InvalidOperationException("TOKEN_INTEGRITY_QUERY");
            IntPtr sid=Marshal.ReadIntPtr(p);
            if(sid==IntPtr.Zero) throw new InvalidOperationException("TOKEN_SID_MISSING");
            IntPtr c=GetSidSubAuthorityCount(sid);
            if(c==IntPtr.Zero) throw new InvalidOperationException("TOKEN_SID_COUNT");
            byte count=Marshal.ReadByte(c);
            if(count==0) throw new InvalidOperationException("TOKEN_SID_EMPTY");
            IntPtr rid=GetSidSubAuthority(sid,(uint)(count-1));
            if(rid==IntPtr.Zero) throw new InvalidOperationException("TOKEN_SID_RID");
            return Marshal.ReadInt32(rid);
        }
        finally { Marshal.FreeHGlobal(p); }
    }
    internal static bool LimitedInteractiveToken()
    {
        if(!OperatingSystem.IsWindows() || !Environment.Is64BitProcess || !Environment.UserInteractive) return false;
        using var identity=WindowsIdentity.GetCurrent();
        using var process=Process.GetCurrentProcess();
        using var token=identity.AccessToken;
        return identity.IsAuthenticated && process.SessionId>0 &&
            ReadTokenInt(token,18)==3 && ReadTokenInt(token,20)==0 &&
            ReadTokenInt(token,12)==process.SessionId && Integrity(token)==0x2000 &&
            !new WindowsPrincipal(identity).IsInRole(WindowsBuiltInRole.Administrator);
    }
    internal static bool UnpackagedIdentity()
    {
        uint n=0;
        return GetCurrentPackageFullName(ref n,IntPtr.Zero)==NoPackage;
    }
    // No dynamic package graph is required both before activation and after supported shutdown.
    internal static bool DynamicGraphEmpty()
    {
        uint bytes=0;
        int rc=GetCurrentPackageInfo(DynamicHeadDirect,ref bytes,IntPtr.Zero,out uint count);
        return (rc==NoPackage || rc==0) && bytes==0 && count==0;
    }
    internal static bool ExactFramework(string? family,string? fullName,uint arch,ulong version,uint flags) =>
        string.Equals(family,Family,StringComparison.OrdinalIgnoreCase) &&
        string.Equals(fullName,FullName,StringComparison.OrdinalIgnoreCase) &&
        arch==9 && version==Version && (flags & 0x00100001)==0x00100001;

    // After explicit binding, verify the actual process dynamic graph, not merely an installed package.
    // This readback is not a bootstrap or proof of notification platform readiness.
    internal static bool ExactBoundFramework()
    {
        uint bytes=0;
        int rc=GetCurrentPackageInfo(DynamicHeadDirect,ref bytes,IntPtr.Zero,out _);
        if(rc!=InsufficientBuffer || bytes==0 || bytes>4*1024*1024) return false;
        uint capacity=bytes;
        IntPtr p=Marshal.AllocHGlobal(checked((int)capacity));
        try
        {
            rc=GetCurrentPackageInfo(DynamicHeadDirect,ref bytes,p,out uint count);
            int stride=Marshal.SizeOf<PackageInfo>();
            if(rc!=0 || bytes>capacity || count>1024 || (ulong)count*(uint)stride>bytes) return false;
            int matches=0;
            for(int i=0;i<(int)count;i++)
            {
                var info=Marshal.PtrToStructure<PackageInfo>(IntPtr.Add(p,checked(i*stride)));
                string? family=ReadStringInBuffer(info.Family,p,bytes);
                string? full=ReadStringInBuffer(info.FullName,p,bytes);
                if(string.Equals(family,Family,StringComparison.OrdinalIgnoreCase))
                {
                    if(!ExactFramework(family,full,info.Id.Architecture,info.Id.Version,info.Flags)) return false;
                    matches++;
                }
            }
            return matches==1;
        }
        finally { Marshal.FreeHGlobal(p); }
    }
    private static string ReadStringInBuffer(IntPtr value,IntPtr buffer,uint bytes)
    {
        long offset=value.ToInt64()-buffer.ToInt64();
        if(value==IntPtr.Zero || offset<0 || offset%2!=0 || offset+2>bytes)
            throw new InvalidOperationException("PACKAGE_POINTER_OUTSIDE_BUFFER");
        int limit=(int)Math.Min(256L,(bytes-offset)/2);
        for(int i=0;i<limit;i++)
            if(Marshal.ReadInt16(value,i*2)==0) return Marshal.PtrToStringUni(value,i)!;
        throw new InvalidOperationException("PACKAGE_STRING_UNTERMINATED");
    }
    internal static int SelfTest()
    {
        const uint flags=0x00100001;
        bool[] results={
            ExactFramework(Family,FullName,9,Version,flags),
            !ExactFramework(Family,FullName,0,Version,flags),
            !ExactFramework(Family,FullName,9,Version+1,flags),
            !ExactFramework(Family,FullName,9,Version,1),
            !ExactFramework(Family,FullName,9,Version,0x00100000),
            !ExactFramework("Unrelated",FullName,9,Version,flags),
            !ExactFramework(Family,FullName+".other",9,Version,flags)
        };
        if(results.Any(x=>!x)) throw new InvalidOperationException("RUNTIME_SELFTEST_FAILED");
        return results.Length;
    }
}
