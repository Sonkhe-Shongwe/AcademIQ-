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

## EV-0338 correction (current audit only)

Original acquisition completed restore, then STOP EV-0337; **do not execute acquire.ps1 again**. Existing .academiq-local/p4-sdk-0335 cache and lock must be preserved. All 16 raw archive pins and graph are fixed by the owner diagnostic. New audit-only source `tools/diagnostics/p4_sdk_development/audit_existing.ps1`, Git blob `44c1c22d3088753a1c6bc79995d78905ea88aa35`. Fetch exact published candidate, extract this one blob using binary stdout into fresh ignored .academiq-local/p4-sdk-0335/audit-0338; verify hash, parse, invoke once. No restore or build. Runner uses existing scoped cache/CLI paths and 600-second waiting budget; timeout unsettled, no retry. Checks original lock/source, archive SHA256/raw SHA512 sidecar, metadata, independent NuGet content hash and signatures, signed nuspec/licence evidence. Return clipboard JSON. Review actual licence terms and extracted input integrity before separately executing already-authorised no-effect compilation. Registration, execution of library, installation and display held.

## EV-0339 (current)

EV-0338 STOP at SDK consumed; do not replay. Both prior SDK logs show 10.0.404 and no visible stderr; historical exit unknown. Fresh `audit_process.ps1` under existing ADR-048, exact containing commit/blob pin, same binary extraction and parser preflight, fresh ignored `.academiq-local/p4-sdk-0335/audit-0339`. Run once only; direct .NET process capture verifies exit 0 and 37 before SDK or NuGet operations; same 600-second budget, original lock/cache/archives preserved. Return allowlisted JSON. No restore/build/effects; review actual licence and extracted build inputs before compile. No retry on STOP or unsettled.

## EV-0340 (current)

EV-0339 audit AUDIT_READY, 16/16 passed and consumed; no replay. Use exact containing commit/blob of `review_inputs.py` in fresh ignored `.academiq-local/p4-sdk-0335/review-0340` with existing Administrator Windows Python 3.12, `-I -B`; no installs. Read-only archive and extracted cache verification, public vendor licence text collection, generated input hash inventory. Return JSON only; never upload cache/logs or generated input contents. No restore/build/effects. Exact BuildTools licence URL review, terms, generated-input integrity and prior vulnerability evidence review still required before compile. Preserve STOP without replay.

## EV-0341 (current)

EV-0340 REVIEW_READY consumed; 16 packages, 1,869 extracted files, five licence texts hash matched. No repeat. Obtain exact public BuildTools licence from `https://aka.ms/WinSDKLicenseURL` (agent download inaccessible), no licence acceptance on owner's behalf. Fresh ignored `.academiq-local/p4-sdk-0335/review-0341` exact pinned `review_generated.py`, existing Administrator Windows Python 3.12 `-I -B`; read-only structured generated import/asset and restore diagnostic report, no raw paths/logs or MSBuild evaluation. Review output and exact terms before compile. No replay/restore/build/effects. Stop on failure.

## EV-0342 (current)

EV-0341 STRUCTURE_READY consumed; 16 libraries, 1885 listed assets, 29 direct imports scoped, clean restore diagnostic evidence. No replay. Exact external BuildTools licence from signed nuspec URL remains pending; agent web/container inaccessible. Review remaining NuGetPackageRoot, ItemGroup and SourceRoot scope from pinned generated props with read-only redacted report. No MSBuild evaluation, build or effects before admission. ADR-048 unchanged.

## EV-0343 (current)

EV-0342 residual property scope and external licence reviewed; dependency admission for isolated Compile only. Exact containing commit/blob of `compile_isolated.py` in fresh ignored `.academiq-local/p4-sdk-0335/compile-0343`, Administrator Windows x64 existing Python 3.12 `-I -B`, no new installs. Verify pins, preflight exact cache and generated inputs, resource reserve, SDK, one Compile target without restore, fresh intermediate/output, no load/run or external effects. Separate stdout/stderr private, clipboard allowlisted receipt. Preserve STOP/unknown no replay. Review DLL evidence before separate registration authority. ADR-048 unchanged.

## EV-0344 (current)

EV-0343 COMPILE_READY consumed; exit 0, 4096-byte DLL fingerprint recorded, no runtime effects. Preserve inputs, output and logs; no replay. ADR-048 fulfilled. Next registration-only SDK feasibility proposal in [EV-0344](../evidence/2026-12-13-EV-0344-p4-sdk-compile-ready.md) awaits separate explicit approval. No local command currently admitted; no execution or registration/display/install until applicable grant. P4 active, original acceptance unchanged.

## EV-0345 (current)

ADR-049 adopted; exact pinned Microsoft registration/cleanup implementation reviewed. `RegistrationOwnership.cs` source-only ownership checks; 12 compiled self-tests authored, unexecuted. Owner-local read-only inventory of exact SDK release macros, existing runtime components and icon cache readiness; clipboard redacted receipt. Then complete candidate and target guard review within existing grant; no effect before admission. No replay of ADR-048, Show, install, settings, production or P5. See [EV-0345](../evidence/2026-12-13-EV-0345-p4-sdk-registration-authorized.md).

## EV-0346 (read-only inventory)

Live state next action unchanged. Use the exact published `runtime_inventory.ps1` source, Administrator Windows PowerShell 5.1 x64, primary clone and existing verified `.academiq-local/p4-sdk-0335/packages`. Parse the pinned script before invoking it once. Return only the compact JSON; no restore, installation, bootstrap, registration or display. `INVENTORY_READY` means collection finished, not runtime admission. Review macros, package versions, architecture/status and cache readiness before finishing candidate. See [EV-0346](../evidence/2026-12-13-EV-0346-p4-runtime-inventory-prepared.md).

## EV-0347 (current)

EV-0346 inventory completed after launcher/elevation STOPs; no repeat. Exact 2.7.2 stable macros and x64 framework confirmed; Main/Singleton/DDLM not returned and current state incomplete. Icon cache absent; exact SDK UnregisterAll creates missing directory even with explicit icon. No manual creation/deletion or registration pending explicit disposition. See [EV-0347](../evidence/2026-12-13-EV-0347-p4-runtime-inventory-reconciled.md). No new effects or acceptance.

## EV-0348 (current)

EV-0348: Owner expressly approves incidental creation of standard per-user Windows App SDK cache directory through supported SDK registration and cleanup only, leave directory in place, verify dedicated AcademIQ object cleanup, preserve all existing safeguards, acceptance requirements and R0. This is a narrow amendment to ADR-049, not a new attempt or broader grant. No manual directory creation/removal, no other shared effects admitted; original exact binding, least privilege, permission, ownership, cleanup, no Show/install/settings/production/P5/CI/release/A7 and no replay conditions remain. Run only the new pinned `component_inventory.ps1` in Administrator Windows PowerShell 5.1 x64 from primary clone. Parse before execution, return compact JSON. No repeat EV-0346, no native effect. See [EV-0348](../evidence/2026-12-13-EV-0348-p4-cache-disposition-component-inventory.md).

## EV-0349 (current)

EV-0348 completed 6/6 classifier tests, zero component matches, cache parent present. Do not repeat. Exact SDK modern route may bypass DDLM. Run pinned `bootstrap_route_inventory.ps1` in Administrator Windows PowerShell 5.1 x64 using existing Python 3.12 x64; read-only OS export resolution, targeted current-account versus machine-wide package identity only. No dependency API invocation, restore, install, registration or display. Return compact JSON. No blind repeated scan if unresolved. [Evidence](../evidence/2026-12-13-EV-0349-p4-bootstrap-route-review.md).

## EV-0350 (current)

EV-0349 STOP CommandNotFoundException, no exports or package evidence. No replay. Use new pinned `bootstrap_route_native.ps1` with RepoRoot, existing Administrator Windows PowerShell x64; scoped fresh ignored route-0350 scratch, two self-tests, stages, no dependency API invocation. Return compact receipt, no retry if STOP. [Evidence](../evidence/2026-12-13-EV-0350-p4-bootstrap-inventory-command-stop.md).

## EV-0351 (current)

EV-0350 preflight WORKSPACE_PATH_UNSAFE STOP, no export or package results. Standalone inventory parked, no replay. No owner-local command currently admitted. Next source-only actual registration helper and no-effect compile/binding admission using proven EV-0343 pattern; retain all ADR-049 safeguards and EV-0348 narrow cache disposition. [Evidence](../evidence/2026-12-13-EV-0351-p4-route-inventory-parked.md).

## EV-0352 (current)

SDK registration lifecycle, real adapter and 13 synthetic tests authored. Library project unchanged; no entry point, real admission implementation or owner-local command. Preserve previous compile and all receipts. Next exact runtime/permission/ownership admission and one batched no-effect compile runner; no standalone inventory replay. [Evidence](../evidence/2026-12-13-EV-0352-p4-registration-lifecycle-source.md).

## EV-0353 (current)

Fresh isolated compile-only batch: `compile_registration.py` in `.academiq-local/p4-sdk-0335/compile-0353`, existing absolute Python 3.12 x64, Administrator PowerShell, arguments exact containing commit and absolute git.exe. Preserve original cache, source, generated inputs and compile-0343 output. Verify runner Git blob and stage raw source by pinned SHA256; no restore/install/load/run, no registration or bootstrap. Self-test-only managed entry point, no real registration mode. Return compact receipt; no blind retry. [Evidence](../evidence/2026-12-13-EV-0353-p4-registration-compile-prepared.md).

## EV-0354 (current)

EV-0353 compile exit 0, artifact predicate STOP, no replay. Run exact pinned `recover_registration_compile.py` in fresh ignored `.academiq-local/p4-sdk-0335/recover-0354`, Administrator PowerShell with existing absolute Python 3.12 x64. Verify old artifact metadata and source/logs, then conditional self-test-only managed entry point on existing 10.0.15 runtime. No rebuild or SDK activation, registration, display. Return compact receipt. [Evidence](../evidence/2026-12-13-EV-0354-p4-managed-compile-recovery.md).

## EV-0355 (current)

EV-0354 SELFTEST_READY 32/32, artifact recovered, consumed. No replay. New explicit SDK bootstrap lease and independent permission decision source added, 10 further tests authored and nullable contexts enabled. No target command yet: finish actual read-only observer, verified runtime/apphost staging, one-shot task/launcher admission and consolidate affected no-effect build. No native effects until all safeguards admitted. [Evidence](../evidence/2026-12-13-EV-0355-p4-selftest-complete-bootstrap-source.md).

## EV-0356 (current)

Integrated source plus bounded permission exchange, 51 tests expected. Main remains self-test-only. One new pinned `build_registration_candidate.py` in fresh ignored `.academiq-local/p4-sdk-0335/build-0356`, existing absolute Python 3.12 x64, arguments containing commit and absolute git.exe. Preserve original graph/cache and prior artifacts, one offline Build target with exact existing apphost pack and runtime. Validate artifact and apphost/bootstrap staging, execute only isolated managed self-tests. No apphost launch, bootstrap, task, registration or display. Return compact receipt; STOP/unknown preserved, no blind retry. [Evidence](../evidence/2026-12-13-EV-0356-p4-integrated-candidate-build.md).

## EV-0357 (current)

EV-0356 full Build exit 1 NETSDK1112, exact pack not reported; no replay. Read only the package identifier following NETSDK1112 from existing `.academiq-local/p4-sdk-0335/build-0356/compile.stdout.log` and `compile.stderr.log`; no full logs, new build, restore or install. Preserve original inputs and receipts. [Evidence](../evidence/2026-12-13-EV-0357-p4-runtime-pack-build-stop.md).

## EV-0358 (current)

Exact missing Microsoft.Windows.SDK.NET.Ref pack; one corrected build_registration_corrected.py in fresh ignored build-0358, same existing absolute Python 3.12 x64 and exact Git pins. Remove global RuntimeFrameworkVersion, use TargetLatestRuntimePatch, disable pack downloads and retain exact runtimeconfig and apphost checks. No restore/install or native effects. Return compact receipt including missing pack names on failure; park full Build route if unsuccessful. [Evidence](../evidence/2026-12-13-EV-0358-p4-framework-version-correction.md).

## EV-0359 (current)

EV-0358 CANDIDATE_BUILD_READY, 51/51, exact output fingerprints retained; no replay. NativeLaunchAdmission source and guarded entry point added, 65 tests expected, uncompiled. Correct Singleton family MicrosoftCorporationII.WinAppRuntime.Singleton; earlier filters missed it. No local command admitted. Finish outer task/observer controller, independent output provenance and changed-source compilation using the corrected Build approach. No native effects before admission. [Evidence](../evidence/2026-12-13-EV-0359-p4-candidate-build-verified-native-admission.md).

## EV-0360 (current)

Native controller source authored, not admitted to execute. Run exact pinned `build_native_admission.py` from fresh ignored build-0360, existing absolute Python 3.12 x64 and git.exe, Administrator PowerShell, containing commit argument. Uses proven corrected Build, 65 pure tests and output-origin review; no native launch. Return compact receipt. Do not execute `run_registration_experiment.ps1` until exact output and controller admission reviewed. [Evidence](../evidence/2026-12-13-EV-0360-p4-native-controller-prepared.md).

## EV-0361 (current)

EV-0360 integrated Build and 65/65 passed, 47 outputs, 38/40 origins; no replay. One exact pinned `recover_runtime_pack_origins.py` in fresh ignored origins-0361 with existing absolute Python 3.12 x64, Administrator PowerShell. Verify existing output inventory and selected runtime-pack deps/manifest bytes only; no rebuild or native launch. New origin file consumed by updated controller only after receipt review and admission. [Evidence](../evidence/2026-12-13-EV-0361-p4-native-build-verified-origin-recovery.md).
