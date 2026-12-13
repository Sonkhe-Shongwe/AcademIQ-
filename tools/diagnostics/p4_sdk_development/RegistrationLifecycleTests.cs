// EV-0352 / ADR-049: synthetic no-effect lifecycle tests; not yet compiled/run.
using System;
namespace AcademIQ.P4.SdkProbe;

internal static class RegistrationLifecycleTests
{
    private sealed class Fake : IRegistrationOperations
    {
        internal bool Admit = true, Own = true, Sdk = true, Clean = true;
        internal IndependentPermission Independent = IndependentPermission.Enabled;
        internal string ThrowAt = "";
        internal int Registrations, Cleanups;
        private void Fail(string stage)
        { if (ThrowAt == stage) throw new InvalidOperationException("SYNTHETIC_FAILURE"); }
        public bool Prepare() { Fail("prepare"); return Admit; }
        public void Register() { Registrations++; Fail("register"); }
        public bool VerifyOwnership() { Fail("ownership"); return Own; }
        public bool SdkPermissionEnabled() { Fail("sdk"); return Sdk; }
        public IndependentPermission ReadIndependentPermission() { Fail("permission"); return Independent; }
        public bool CleanupOwned() { Cleanups++; Fail("cleanup"); return Clean; }
    }

    internal static int SelfTest()
    {
        int count = 0;
        void Check(bool condition)
        {
            if (!condition) throw new InvalidOperationException("LIFECYCLE_SELFTEST_FAILED");
            count++;
        }
        RegistrationReceipt Run(Fake f) => new RegistrationLifecycle().Run(f);
        var f = new Fake(); var r = Run(f);
        Check(r.BoundedSuccess && f.Registrations == 1 && f.Cleanups == 1);
        f = new Fake { Admit = false }; r = Run(f);
        Check(r.Registration == RegistrationSettlement.NotIssued && f.Registrations == 0 && f.Cleanups == 0);
        f = new Fake { ThrowAt = "prepare" }; r = Run(f);
        Check(r.FailureHResult != null && f.Registrations == 0 && f.Cleanups == 0);
        f = new Fake { ThrowAt = "register" }; r = Run(f);
        Check(r.Registration == RegistrationSettlement.Unknown && f.Registrations == 1 && f.Cleanups == 0);
        f = new Fake { Own = false }; r = Run(f);
        Check(!r.BoundedSuccess && f.Cleanups == 0);
        f = new Fake { ThrowAt = "ownership" }; r = Run(f);
        Check(r.FailureHResult != null && f.Cleanups == 0);
        f = new Fake { Independent = IndependentPermission.Unknown }; r = Run(f);
        Check(!r.PermissionProven && !r.BoundedSuccess && f.Cleanups == 1);
        f = new Fake { Independent = IndependentPermission.Disabled }; r = Run(f);
        Check(!r.PermissionProven && f.Cleanups == 1);
        f = new Fake { Sdk = false }; r = Run(f);
        Check(!r.PermissionProven && f.Cleanups == 1);
        f = new Fake { ThrowAt = "permission" }; r = Run(f);
        Check(r.FailureHResult != null && !r.BoundedSuccess && f.Cleanups == 1);
        f = new Fake { Clean = false }; r = Run(f);
        Check(r.Cleanup == CleanupSettlement.Unknown && !r.BoundedSuccess && f.Cleanups == 1);
        f = new Fake { ThrowAt = "cleanup" }; r = Run(f);
        Check(r.CleanupHResult != null && !r.BoundedSuccess && f.Cleanups == 1);
        f = new Fake(); var lifecycle = new RegistrationLifecycle(); lifecycle.Run(f);
        bool rejected = false;
        try { lifecycle.Run(f); } catch (InvalidOperationException) { rejected = true; }
        Check(rejected && f.Registrations == 1 && f.Cleanups == 1);
        return count;
    }
}
