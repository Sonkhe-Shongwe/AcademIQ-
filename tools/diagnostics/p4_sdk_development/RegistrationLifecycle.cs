// EV-0352 / ADR-049. Registration-only lifecycle, no executable entry point.
using System;
namespace AcademIQ.P4.SdkProbe;

internal enum IndependentPermission { Unknown, Disabled, Enabled }
internal enum RegistrationSettlement { NotIssued, Unknown, Returned }
internal enum CleanupSettlement { NotIssued, Unknown, VisibleAbsenceVerified }

// Implementations are internal to the isolated candidate, never a public or CLI trust boundary.
internal interface IRegistrationOperations
{
    bool Prepare();
    void Register();
    bool VerifyOwnership();
    bool SdkPermissionEnabled();
    IndependentPermission ReadIndependentPermission();
    bool CleanupOwned();
}

internal sealed class RegistrationReceipt
{
    internal string Stage = "PREPARE";
    internal RegistrationSettlement Registration = RegistrationSettlement.NotIssued;
    internal CleanupSettlement Cleanup = CleanupSettlement.NotIssued;
    internal bool OwnershipVerified;
    internal bool SdkEnabled;
    internal IndependentPermission Independent = IndependentPermission.Unknown;
    internal int? FailureHResult;
    internal int? CleanupHResult;
    internal bool PermissionProven => SdkEnabled && Independent == IndependentPermission.Enabled;
    internal bool BoundedSuccess => Registration == RegistrationSettlement.Returned &&
        OwnershipVerified && PermissionProven &&
        Cleanup == CleanupSettlement.VisibleAbsenceVerified &&
        FailureHResult == null && CleanupHResult == null;
}

internal sealed class RegistrationLifecycle
{
    private bool consumed;
    // One invocation per instance; durable one-shot custody still belongs to the future launcher.
    internal RegistrationReceipt Run(IRegistrationOperations operations)
    {
        if (consumed) throw new InvalidOperationException("LIFECYCLE_ALREADY_CONSUMED");
        consumed = true;
        var r = new RegistrationReceipt();
        try
        {
            if (!operations.Prepare()) { r.Stage = "ADMISSION_STOP"; return r; }
            r.Stage = "REGISTER";
            r.Registration = RegistrationSettlement.Unknown; // before effect, not after
            operations.Register();
            r.Registration = RegistrationSettlement.Returned;
            r.Stage = "OWNERSHIP";
            r.OwnershipVerified = operations.VerifyOwnership();
            if (!r.OwnershipVerified) { r.Stage = "OWNERSHIP_STOP"; return r; }
            r.Stage = "PERMISSION";
            r.SdkEnabled = operations.SdkPermissionEnabled();
            r.Independent = operations.ReadIndependentPermission();
            r.Stage = r.PermissionProven ? "PERMISSION_PROVEN" : "PERMISSION_UNPROVEN";
        }
        catch (Exception e) { r.FailureHResult = e.HResult; }
        finally
        {
            // A thrown Register or ambiguous ownership never authorizes cleanup.
            if (r.Registration == RegistrationSettlement.Returned && r.OwnershipVerified)
            {
                r.Cleanup = CleanupSettlement.Unknown;
                try
                {
                    if (operations.CleanupOwned())
                        r.Cleanup = CleanupSettlement.VisibleAbsenceVerified;
                }
                catch (Exception e) { r.CleanupHResult = e.HResult; }
            }
        }
        return r;
    }
}
