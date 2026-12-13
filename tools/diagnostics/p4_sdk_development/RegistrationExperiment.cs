#nullable enable
// EV-0356 / ADR-049. Integrated registration experiment implementation, not CLI admitted.
// A verified outer launcher must establish the task/ACL, exact platform prerequisites,
// apphost/bootstrap/output provenance and bounded plan before any call to Run.
using System;
using System.Diagnostics;
using System.IO;
using System.Security.Cryptography;
using System.Security.Principal;

namespace AcademIQ.P4.SdkProbe;

internal sealed record RegistrationAttemptPlan(
    string Directory,string ExpectedSid,int ExpectedSession,
    DateTimeOffset NotBeforeUtc,DateTimeOffset DeadlineUtc,
    string ExeHash,string IconHash,string BootstrapHash);

internal static class RegistrationExperiment
{
    private static bool HashMatches(string file,string expected)
    {
        if(expected.Length!=64 || !SdkRegistrationSession.PlainExistingPath(new FileInfo(file)))
            return false;
        using var f=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read);
        return string.Equals(Convert.ToHexString(SHA256.HashData(f)),expected,StringComparison.Ordinal);
    }
    private static bool InWindow(RegistrationAttemptPlan p) =>
        p.DeadlineUtc>p.NotBeforeUtc && p.DeadlineUtc-p.NotBeforeUtc<=TimeSpan.FromMinutes(3) &&
        DateTimeOffset.UtcNow>=p.NotBeforeUtc && DateTimeOffset.UtcNow<p.DeadlineUtc;

    // Platform and ACL admission are not inferred from a plan or the SDK IsSupported result.
    // This delegate is an internal future launcher boundary and must perform actual independent readback.
    internal static bool Run(RegistrationAttemptPlan plan,Func<bool> verifiedPlatformAndCustody)
    {
        string dir=Path.GetFullPath(plan.Directory);
        string exe=Path.Combine(dir,"AcademIQ.P4.SdkProbe.exe");
        string icon=Path.Combine(dir,"AcademIQ-registration.png");
        string bootstrap=Path.Combine(dir,"Microsoft.WindowsAppRuntime.Bootstrap.dll");
        string cache=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Microsoft","WindowsAppSDK");
        using var process=Process.GetCurrentProcess();
        using var identity=WindowsIdentity.GetCurrent();
        if(!SdkRegistrationSession.PlainExistingPath(new DirectoryInfo(dir)) ||
           !string.Equals(Environment.ProcessPath,exe,StringComparison.OrdinalIgnoreCase) ||
           !string.Equals(identity.User?.Value,plan.ExpectedSid,StringComparison.Ordinal) ||
           process.SessionId!=plan.ExpectedSession || !InWindow(plan) ||
           !RuntimeAdmissionChecks.LimitedInteractiveToken() ||
           !RuntimeAdmissionChecks.UnpackagedIdentity() ||
           !HashMatches(exe,plan.ExeHash) || !HashMatches(icon,plan.IconHash) ||
           !HashMatches(bootstrap,plan.BootstrapHash) || !verifiedPlatformAndCustody())
            return false;
        string claim=Path.Combine(dir,"experiment.claim.json");
        string result=Path.Combine(dir,"experiment.result.json");
        foreach(string n in new[]{"experiment.claim.json","experiment.result.json","registration.issue.json",
            "permission.request.json","permission.response.json"})
            if(!PrivateAttemptFiles.Absent(Path.Combine(dir,n)) ||
               !PrivateAttemptFiles.Absent(Path.Combine(dir,n+".pending"))) return false;
        // Exclusive claim before SDK binding. No retry, including when interrupted.
        // Move without overwrite makes the claim durable before subsequent effects.
        PrivateAttemptFiles.CreateJson(claim,new { status="CLAIMED" });
        var lease=new RuntimeBootstrapLease();
        RegistrationReceipt? receipt=null;
        int? failure=null,shutdownFailure=null;
        bool closed=false;
        try
        {
            if(lease.Bind(bootstrap,plan.BootstrapHash))
            {
                var admission=new BoundAdmission(plan,lease,verifiedPlatformAndCustody);
                var session=new SdkRegistrationSession(admission,exe,icon,cache);
                receipt=new RegistrationLifecycle().Run(new ClaimedOperations(session,dir,plan));
            }
        }
        catch(Exception e) { failure=e.HResult; }
        finally
        {
            if(lease.Initialized)
            {
                try { closed=lease.Close(); }
                catch(Exception e) { shutdownFailure=e.HResult; }
            }
        }
        bool passed=receipt?.BoundedSuccess==true && closed && failure==null && shutdownFailure==null;
        PrivateAttemptFiles.CreateJson(result,new {
            status=passed?"REGISTRATION_FEASIBILITY_PASS":"REGISTRATION_FEASIBILITY_STOP",
            bootstrapIssued=lease.Issued,bootstrapHResult=lease.InitializeHResult,
            bootstrapInitialized=lease.Initialized,shutdownIssued=lease.ShutdownIssued,
            graphEmptyAfterShutdown=lease.GraphEmptyAfterShutdown,
            registration=receipt?.Registration.ToString()??"NotIssued",
            cleanup=receipt?.Cleanup.ToString()??"NotIssued",ownership=receipt?.OwnershipVerified??false,
            sdkEnabled=receipt?.SdkEnabled??false,independent=receipt?.Independent.ToString()??"Unknown",
            failure=failure??receipt?.FailureHResult,cleanupHResult=receipt?.CleanupHResult,shutdownFailure,
            displayExecuted=false });
        return passed;
    }
    private sealed class BoundAdmission : IRegistrationAdmission
    {
        private readonly RegistrationAttemptPlan plan;
        private readonly RuntimeBootstrapLease lease;
        private readonly Func<bool> verify;
        private readonly PermissionExchange exchange;
        internal BoundAdmission(RegistrationAttemptPlan p,RuntimeBootstrapLease l,Func<bool> v)
        { plan=p;lease=l;verify=v;exchange=new PermissionExchange(p.Directory,p.DeadlineUtc.AddSeconds(-20)); }
        public bool VerifyBeforeIdentity(string executable,string icon,string cache) =>
            lease.Bound && RuntimeAdmissionChecks.ExactBoundFramework() &&
            RuntimeAdmissionChecks.LimitedInteractiveToken() && InWindow(plan) &&
            plan.DeadlineUtc-DateTimeOffset.UtcNow>TimeSpan.FromSeconds(30) && verify();
        public IndependentPermission ReadPermission(string identity,string displayName) =>
            exchange.Read(identity,displayName);
    }
    private sealed class ClaimedOperations : IRegistrationOperations
    {
        private readonly SdkRegistrationSession session;
        private readonly string directory;
        private readonly RegistrationAttemptPlan plan;
        internal ClaimedOperations(SdkRegistrationSession s,string d,RegistrationAttemptPlan p)
        { session=s;directory=d;plan=p; }
        public bool Prepare()=>session.Prepare();
        public void Register()
        {
            if(!InWindow(plan) || plan.DeadlineUtc-DateTimeOffset.UtcNow<=TimeSpan.FromSeconds(30))
                throw new InvalidOperationException("REGISTRATION_WINDOW_EXPIRED");
            PrivateAttemptFiles.CreateJson(Path.Combine(directory,"registration.issue.json"),new { status="ISSUED",identity=session.CandidateIdentity,exeHash=plan.ExeHash });
            session.Register();
        }
        public bool VerifyOwnership()=>session.VerifyOwnership();
        public bool SdkPermissionEnabled()=>session.SdkPermissionEnabled();
        public IndependentPermission ReadIndependentPermission()=>session.ReadIndependentPermission();
        public bool CleanupOwned()=>session.CleanupOwned();
    }
}
