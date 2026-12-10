# P0 | Isolated native probe proposal

Status: bounded feasibility execution authorized by ADR-025; candidate not a final stack decision or production authorization. [EV-0047](../evidence/2026-12-10-EV-0047-windows-toolchain-candidate.md). Owner prioritizes P0 closure first. Use installed Windows toolchain, no global installs or unrelated changes.

## Candidate and scope

First candidate is the original A5 Tauri/Rust/WebView2 route, with exact proposed direct pins tauri = "=2.13.0" and tauri-build = "=2.8.0", upstream source commit [9379ff1](https://github.com/tauri-apps/tauri/tree/9379ff12ec0d87b969bb3e845acc5e34f19f5b31), explicit installed Rust 1.99.1 MSVC. Use a tiny original static HTML/CSS/JS frontend, not npm/React or Python dependencies for this feasibility probe. No production frontend redesign. One narrow read-only typed synthetic status command, no filesystem/shell/SQL/network plugin, no arbitrary paths or private data. Use an isolated directory from the owner's usual Administrator PowerShell, dedicated synthetic profile, no user data/registry settings changes. Actual application behavior without elevation remains a distinct target test. Initially a local executable only, no installer or release; install/upgrade/remove evidence remains separate. The .NET 10 SDK is a fallback candidate only if a decisive Tauri blocker appears.

## Ordered execution, subject to applicable authority

1. Owner checks primary clone cleanliness and uses fetch plus fast-forward-only merge; refuse divergence or unpublished changes. Run existing structural validator and report SHA/status without private paths. Do not disable hooks.
2. Obtain bounded owner approval for isolated synthetic native probe and any needed project-scoped R0 dependency downloads; no install/global changes. Prepare exact source in an isolated workspace. Resolve lockfile offline if cache permits; on missing cache, report exact issue and use only approved registry fetch. Inventory lockfile versions, checksums, actual license texts and notices, build scripts and dependencies before executing build. Record toolchain/artifact origins, measured sizes and unresolved rights. No distribution claim. Stop if rights/cost unresolved.
3. Compile and run the isolated probe with pinned toolchain/locked dependencies; verify actual WebView2 window, local offline assets, keyboard tab/activation, narrow bridge rejection, clean exit. Measure five cold and twenty warm samples if safe, private bytes, process tree, available memory and responsive behavior under reference profile; distinguish shared memory. Test no privileged execution and no external network requirement. No claim of product shell acceptance from synthetic probe.
4. If feasible, prepare explicit native stack disposition and target P0 adapter/ACL/worker tests with preserved command, database, file and recovery invariants. Actual live restore activation and epoch handling remain outstanding. Verify installer/upgrade/uninstall only when authorized, then evaluate each original P0-C01/C02/C03 acceptance check. Preserve all TG and AC requirements. No P1 deferral or A7/release authority.

No source scaffold or build is represented as executed. Exact dependency lock and rights audit are required before build; no need for further broad hardware inventory. [Target handoff](P0_TARGET_VERIFICATION_HANDOFF.md).

## Authorized preparation (EV-0048)

[Probe source and instructions](../../research/probes/p0_native/README.md) are staged for isolated Windows execution. Fresh project-local cache selected to avoid modifying shared dependency state; necessary public registry downloads authorized, no global installs. Six audit tests and five mocked frontend/config checks passed; actual dependencies, Rust build and native run unexecuted. Only owner-local guarded synchronization and preparation run are next. Send Cargo.lock, audit.json and license-texts.zip, not local-path metadata.json. Review complete selected dependency rights and build-script inventory before locked offline compile. No additional generic diagnostics or native commitment. [Evidence](../evidence/2026-12-10-EV-0048-native-probe-preparation.md).

EV-0051 dependency preparation complete; [reconciled evidence](../evidence/2026-12-10-EV-0051-native-dependency-audit.md). Keep existing lock and cache. Remaining targeted archive export with export_review.py covers build-script bodies and license text exceptions before compilation. No new downloads or broad inventory. Release rights remain separate.

EV-0052: owner-reported review export successful (39 packages / 162 files). Owner adopted [permanent workspace policy](LOCAL_WORKSPACE_CURRENT.md). Migrate existing probe once to `.academiq-local/p0-native`; retain old copy inactive. All future owner-local operations use the stable path, not TEMP. No new preparation/fetch; review archive remains pending upload before compilation.

EV-0053: uploaded review ZIP independently reconciled and bounded entry-point/rights review complete for local feasibility. [Evidence](../evidence/2026-12-10-EV-0053-native-build-readiness.md). First offline locked debug compilation and optional launch prepared under ADR-025 using tracked `build_probe.ps1 -Launch` and the permanent `.academiq-local/p0-native` workspace. Exact loader distribution and broader transitive review remain open for production/release; no native acceptance inferred.

EV-0054: [owner-reported native build and bridge pass](../evidence/2026-12-10-EV-0054-native-build-and-bridge.md). Existing executable ready for offline keyboard/exit checks and target resource characterization; no rebuild needed. Final platform choice and full acceptance remain held.

EV-0055: owner screenshot reports full SHA and exit 0. Run tracked `measure_probe.ps1` in primary clone for three preliminary warm-ish debug resource samples; report prior offline/keyboard outcome honestly. Pilot precedes full target characterization; no rebuild or downloads. [Evidence](../evidence/2026-12-10-EV-0055-native-exit-resource-pilot.md).

EV-0056: [uploaded native build and partial resource result](../evidence/2026-12-10-EV-0056-native-resource-pilot-result.md). Owner-confirmed offline keyboard pass, first sample within provisional private-memory envelope, early exit before script close. Retry once without manual interaction using the same executable and permanent workspace. No final platform decision or product acceptance.

EV-0057: [resource retry and lifecycle diagnosis](../evidence/2026-12-10-EV-0057-resource-retry-lifecycle.md). Generic pilot retry consumed. Use tracked `diagnose_lifetime.ps1` once, same executable, no interaction, no CIM sampling during observation. If repeated early exit, native lifecycle instrumentation is next. Tauri/Rust preferred, native adapter authority pending; no final acceptance.

EV-0058: [targeted lifetime result](../evidence/2026-12-10-EV-0058-native-lifetime-result.md), no reproduced early exit, accepted close and finished; exit code/lifetime reporting inconclusive. No further generic synthetic pilot. [Native P0 adapter authority proposal](P0_NATIVE_ADAPTER_PROPOSAL.md) awaits owner disposition. Preserve lifecycle risk and final resource/installation obligations.

ADR-026 / EV-0059: native P0 implementation granted; original probe retained as historical working baseline. Native store source prepared; review exact new dependency graph before compiling Rust tests. Integrated lifecycle instrumentation remains pending. See [native adapter](P0_NATIVE_ADAPTER_PROPOSAL.md).
