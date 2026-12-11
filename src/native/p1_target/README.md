# P1 native academic target | EV-0140 target runner

ADR-031 permits only bounded synthetic FX-06 and applicable TG05 target work. P0 v2 store/executable, portable POSIX guards and existing reviewed Cargo locks/cache must remain unchanged. No real owner database, installer, new dependencies, production stack commitment, deployment, A7 or P2.

## Current candidate

| Source | Prepared capability |
| --- | --- |
| academic_schema.rs + migrations/003-007.sql | Exact portable DDL, fresh/verified v7 only; migration ledger, schema, integrity/FK; reject v2, older/future and unversioned nonempty profiles |
| academic_lifecycle.rs | Fixed M1 fixture, one completed and one open task, desired reminder; archive/restore/explicit review, exact reviewed state, scoped versions, atomic receipt/event, stale/conflicting request rejection |
| academic_private.rs | Actual reused P0 Windows owner-token scope, protected private root, exclusive database reservation, WAL/FULL, pre/post sidecar validation, blocked retry after custody failure and explicit close |
| academic_custody.rs | Fixed registered and pending synthetic bytes, manifest/receipt/hash/ACL/inventory checks and scoped source/revision linkage, fails closed on incomplete setup or custody mismatch |
| academic_backup.rs | Guarded DB+blob snapshot, all 21 table comparison, manifest/seal validation and isolated sealed restore staging |
| academic_activation.rs | Separate writable copy, preserved old backup, cooperative lease, chained selected epoch and cancellation high-water fence |
| desktop/ | Separate Tauri candidate, four allowed commands, guarded fixture facade and keyboard confirmation UI |

36 authored native tests (3 schema, 9 lifecycle, 3 Windows storage, 5 custody, 8 backup/staging, 8 activation/facade), uncompiled/unexecuted. Fixed synthetic scope only; no verified writable restoration, native scheduling or Windows desktop runtime yet. Single cooperative controller, not same-user/admin adversary protection.

## Distinct staging and build boundary

Stage schema/lifecycle modules into a separate copied store `src/` and declare them as private root modules in its copied lib.rs. Stage academic_activation.rs, academic_backup.rs, academic_custody.rs and academic_private.rs alongside private_store.rs, append `#[path = "academic_private.rs"] pub mod academic_private;` to copied private_store.rs only. Keep v2 migration files and exact 003-007 templates. Do not modify tracked P0. P1 staging and build outputs under ignored primary-clone workspace, distinct executable and Tauri identifier; local crate identities may be retained only to reuse the exact reviewed integrated lock. Share reviewed cache only. No second active clone.

[EV-0133](../../../docs/evidence/2026-12-11-EV-0133-p1-native-preflight-verified.md) reports 9/9 prior artifact pins and 252/252 cached dependency archive checks, existing Rust/MSVC/SDK and WebView2 registration, elevation, exit 0. No repeated preflight. Actual selected graph/features and unpacked cache integrity remain before offline locked compile; registration is not WebView startup or ordinary-user proof. No new installs/downloads. Stop on failure, preserve all artifacts.

Stage desktop/ into separate integrated P1 crate (retain reviewed package identity, adjust only local store path and binary name). Reuse exact reviewed icon and lock, no installer. [EV-0140](../../../docs/evidence/2026-12-11-EV-0140-p1-native-target-runner.md) prepares the deterministic build/verification runner. Next execute the actual keyboard/archive/restart/restore/review using the [owner handoff](../../../docs/implementation/P1_NATIVE_VERIFICATION_HANDOFF.md); consolidate indispensable owner-local execution. [Target plan](../../../docs/implementation/P1_TARGET_VERIFICATION_PLAN.md) governs scope; [live state](../../../CONTINUATION_STATE.json) governs routing. [EV-0134](../../../docs/evidence/2026-12-11-EV-0134-p1-native-lifecycle-candidate.md) is the lifecycle candidate receipt; [EV-0136](../../../docs/evidence/2026-12-11-EV-0136-p1-native-custody-candidate.md) adds guarded custody; [EV-0137](../../../docs/evidence/2026-12-11-EV-0137-p1-native-backup-staging-candidate.md) adds sealed backup/staging; [EV-0138](../../../docs/evidence/2026-12-11-EV-0138-p1-native-activation-candidate.md) adds writable activation source; [EV-0139](../../../docs/evidence/2026-12-11-EV-0139-p1-native-desktop-candidate.md) adds desktop bridge and UI. Prior exact design preserved [here](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/e7e355d060d3f8e5eca8540540b16109df7688d2/src/native/p1_target/README.md).
