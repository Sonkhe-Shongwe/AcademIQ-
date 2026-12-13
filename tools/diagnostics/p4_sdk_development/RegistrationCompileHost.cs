// EV-0359 / ADR-049. Guarded native mode source; target execution remains unadmitted.
using System;
using System.IO;
using System.Text.Json;
namespace AcademIQ.P4.SdkProbe;
internal static class RegistrationCompileHost
{
    internal static int Main(string[] args)
    {
        if(args.Length!=1) return 64;
        if(args[0]==NativeLaunchAdmission.Argument)
        {
            try { return NativeLaunchAdmission.Run(); }
            catch(Exception) { return 67; } // no unbounded exception text or private path output
        }
        if(args[0]!="--self-test") return 64;
        try
        {
            int lifecycle=RegistrationLifecycleTests.SelfTest();
            int ownership=RegistrationOwnership.SelfTest(Path.GetFullPath("synthetic-registration.exe"));
            int runtime=RuntimeAdmissionChecks.SelfTest();
            int permission=PermissionObservation.SelfTest();
            int exchange=PermissionExchange.SelfTest();
            int admission=NativeLaunchAdmission.SelfTest();
            Console.WriteLine(JsonSerializer.Serialize(new {
                evidence="EV-0359",status="SELFTEST_PASS",lifecycle,ownership,runtime,permission,exchange,admission,
                total=lifecycle+ownership+runtime+permission+exchange+admission,bootstrapExecuted=false,registrationExecuted=false,
                displayExecuted=false}));
            return lifecycle==13 && ownership==12 && runtime==7 && permission==10 && exchange==9 && admission==14 ? 0 : 1;
        }
        catch(Exception e)
        {
            Console.WriteLine(JsonSerializer.Serialize(new {
                evidence="EV-0359",status="SELFTEST_STOP",hresult=e.HResult,
                bootstrapExecuted=false,registrationExecuted=false,displayExecuted=false}));
            return 1;
        }
    }
}
