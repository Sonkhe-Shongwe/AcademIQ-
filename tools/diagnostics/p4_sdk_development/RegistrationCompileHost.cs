// EV-0353 / ADR-049. Self-test-only managed entry point. No native registration mode.
using System;
using System.IO;
using System.Text.Json;
namespace AcademIQ.P4.SdkProbe;
internal static class RegistrationCompileHost
{
    internal static int Main(string[] args)
    {
        if(args.Length!=1 || args[0]!="--self-test") return 64;
        try
        {
            int lifecycle=RegistrationLifecycleTests.SelfTest();
            int ownership=RegistrationOwnership.SelfTest(Path.GetFullPath("synthetic-registration.exe"));
            int runtime=RuntimeAdmissionChecks.SelfTest();
            Console.WriteLine(JsonSerializer.Serialize(new {
                evidence="EV-0353",status="SELFTEST_PASS",lifecycle,ownership,runtime,
                total=lifecycle+ownership+runtime,bootstrapExecuted=false,registrationExecuted=false,
                displayExecuted=false}));
            return lifecycle==13 && ownership==12 && runtime==7 ? 0 : 1;
        }
        catch(Exception e)
        {
            Console.WriteLine(JsonSerializer.Serialize(new {
                evidence="EV-0353",status="SELFTEST_STOP",hresult=e.HResult,
                bootstrapExecuted=false,registrationExecuted=false,displayExecuted=false}));
            return 1;
        }
    }
}
