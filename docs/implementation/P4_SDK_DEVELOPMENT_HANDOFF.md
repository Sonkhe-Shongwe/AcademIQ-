# P4 | SDK acquisition and no-effect compile (ADR-048 / EV-0335)

Only when admitted by live state. Expected parent c3b42c9d36f8c4d371dbc3a2576d6b052e1d158a. Exact five source files under tools/diagnostics/p4_sdk_development/ at published candidate. Owner-local Administrator Windows PowerShell 5.1, primary clone, fresh ignored .academiq-local/p4-sdk-0335/source. Fetch without merging, verify exact live revision, extract raw Git blobs via binary stdout, verify hashes, parse acquisition runner. No archive line-ending conversion, no repeat on STOP/interruption.

Source blob pins:
```json
{
  "AcademIQ.P4.SdkProbe.csproj": "571f9f09b065d3834ce2deab5fe47039beed68de",
  "NotificationContract.cs": "518088a5de01bf9f8adf07976890ed8f09353b7d",
  "NuGet.Config": "d324c23b132b2c24595e480ce0514845f3b10b80",
  "acquire.ps1": "ab1a0fe5dc99011c1d6610e6dfdc5faa4eb4cc38",
  "global.json": "71f2b8fa1c8ad0e40484e7c83c48ee22e2ab9dba"
}
```

Run acquire.ps1 only. It pins .NET SDK 10.0.404 and WindowsAppSDK [2.7.2], official NuGet feed only, process-scoped caches/temp/CLI home and opt-outs, 500 MB RAM/3 GiB free disk thresholds, 600-second waiting budget, fresh marker, restore lock and all-mode audit warnings as errors, compares NuGet-recorded content hash against lock, computes archive SHA256 and verifies signatures with dotnet nuget verify --all, collects bounded licence metadata and file hashes. No build or artifact execution; no registration or display. On timeout operation unsettled; preserve logs and do not rerun. Raw logs remain private. Clipboard receives allowlisted JSON only; send receipt. No assumption licence granted merely because metadata present; agent reviews exact graph and license terms before compile. Library source has no entry point, no OS API invocation or activation. Automatic deployment/initializers disabled in project properties. After graph/licence review, same grant permits no-effect locked/no-restore library compilation, never executing library or registration. A separate exact registration grant is needed later. Owner-local compilation and acquisition pending, no formal credit.
