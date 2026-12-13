#nullable enable
// EV-0355 / ADR-049. Pure interpretation of independent Windows Settings observation.
// No settings launch, mutation, registry policy inference or observation is performed here.
using System;
namespace AcademIQ.P4.SdkProbe;
internal enum ObservedSwitch { Unknown, Off, On }
internal static class PermissionObservation
{
    // Future observer must bind these inputs to the exact live registration, independently
    // inspect System > Notifications, and prove the global and unique exact-name sender switches.
    // Unknown/absent/duplicate sender, stale receipt, or incomplete observation is never Enabled.
    internal static IndependentPermission Evaluate(string identity, string expectedDisplayName,
        string observedDisplayName, int exactMatches, bool currentAttempt,
        ObservedSwitch global, ObservedSwitch sender)
    {
        if(!RegistrationOwnership.IsCandidateIdentity(identity) ||
           !string.Equals(expectedDisplayName,"AcademIQ registration feasibility "+
             identity.Substring(RegistrationOwnership.Prefix.Length),StringComparison.Ordinal) ||
           !currentAttempt || exactMatches!=1 ||
           !string.Equals(expectedDisplayName,observedDisplayName,StringComparison.Ordinal))
            return IndependentPermission.Unknown;
        if(global==ObservedSwitch.Off || sender==ObservedSwitch.Off)
            return IndependentPermission.Disabled;
        return global==ObservedSwitch.On && sender==ObservedSwitch.On
            ? IndependentPermission.Enabled : IndependentPermission.Unknown;
    }
    internal static int SelfTest()
    {
        const string id="AcademIQ.P4.Reg049.0123456789abcdef0123456789abcdef";
        const string name="AcademIQ registration feasibility 0123456789abcdef0123456789abcdef";
        IndependentPermission Eval(string observed,int matches,bool fresh,ObservedSwitch global,ObservedSwitch sender) =>
            Evaluate(id,name,observed,matches,fresh,global,sender);
        bool[] results={
            Eval(name,1,true,ObservedSwitch.On,ObservedSwitch.On)==IndependentPermission.Enabled,
            Eval(name,1,true,ObservedSwitch.Off,ObservedSwitch.On)==IndependentPermission.Disabled,
            Eval(name,1,true,ObservedSwitch.On,ObservedSwitch.Off)==IndependentPermission.Disabled,
            Eval(name,1,true,ObservedSwitch.Unknown,ObservedSwitch.On)==IndependentPermission.Unknown,
            Eval(name,1,true,ObservedSwitch.On,ObservedSwitch.Unknown)==IndependentPermission.Unknown,
            Eval(name,0,true,ObservedSwitch.On,ObservedSwitch.On)==IndependentPermission.Unknown,
            Eval(name,2,true,ObservedSwitch.On,ObservedSwitch.On)==IndependentPermission.Unknown,
            Eval(name,1,false,ObservedSwitch.On,ObservedSwitch.On)==IndependentPermission.Unknown,
            Eval(name+" extra",1,true,ObservedSwitch.On,ObservedSwitch.On)==IndependentPermission.Unknown,
            Evaluate("Unrelated",name,name,1,true,ObservedSwitch.On,ObservedSwitch.On)==IndependentPermission.Unknown
        };
        foreach(bool result in results) if(!result) throw new InvalidOperationException("PERMISSION_SELFTEST_FAILED");
        return results.Length;
    }
}
