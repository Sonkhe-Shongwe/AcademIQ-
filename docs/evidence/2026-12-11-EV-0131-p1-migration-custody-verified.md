# EV-0131 | P1 portable migration custody verified

Expected parent 75f0a77cd3d62eddc127420867abe3b87cd0e4ee. Owner-uploaded complete EV-0130 migration-008 clipboard text inspected directly (305 lines, SHA256 d0993222cb7d2cc13628989d02dff61fedf31bbafea8ed478d566acee87943eb). Raw uploaded text not republished. All 22 SOURCE_PIN_OK markers, five SUITE_PASSED markers, EV0130_MIGRATION_CUSTODY_BATCH_PASSED 95 and final exit 0. No failure markers. P0 regression reports Node v22.16.0, SQLite 3.49.1, Linux; SQLite experimental warnings informational. Owner-reported runtime, not independent local execution. Exact pinned runner blob 65b04d16e307935258217cd4603547c61fc81cd8 and all 22 reported source identities independently reconciled to the published tree:
- docs/implementation/A5_REQUEST_SCHEMAS.json: 174369efb65a1a9f9f7856ca37ed7d25c44272aa
- src/portable/core/academic_activation.cjs: d6ec40d1b75a468e6178fefddf2a346e510b7915
- src/portable/core/academic_lifecycle.cjs: 821c6de406a9670821f3f345499a7d73e1b15ed8
- src/portable/core/academic_records.cjs: 7951d0d260a9b95b2ccd2dcb4704eca740a60ac1
- src/portable/core/command_boundary.cjs: 5cde9a273f2e689ee1350404b359c0c14c3af408
- src/portable/core/file_custody.cjs: dc5879b4c0ecde9390638ce644cc1cbdb9542351
- src/portable/core/foundation_runtime.cjs: 883274169d443ee7bf56238beb6e1894ebe6b4b9
- src/portable/core/migration_custody.cjs: 7b957785f43edcaf0ebbafa470c888e2bf0157a6
- src/portable/core/module_records.cjs: fa0aa5b9eeae2f4eba791b097a72c5e0d010dbcc
- src/portable/core/private_backup.cjs: 6c6be165d8deecd572ddb9413ad068f90d0ba57f
- src/portable/core/restore_staging.cjs: b21ea90ebe634c2a22b8c4b80f38e83d797ee30b
- src/portable/core/revision_records.cjs: 5087ec2a891e9f482a9dbdd01347cd0b96e6c720
- src/portable/core/source_records.cjs: 20e07565ea31e54d9164a0ff478fd0e76994400f
- src/portable/core/sqlite_store.cjs: 11cb59983518af42640e1c303d195ec0a20a1d25
- src/portable/core/storage_guards.cjs: 3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0
- src/portable/core/work_lifecycle.cjs: 8188bd186f2e735f4f88a2d988c37f64f94355f9
- src/portable/core/workspace_reads.cjs: f57c603076fdf94b62a8c88a4a11c5fd769c999f
- tests/portable/academic_activation.test.cjs: 682b620aff50363c8f0a1d379aeeec7b86fbcd42
- tests/portable/academic_backup.test.cjs: a546530b261408249152f0cd5df4be07a52928e0
- tests/portable/academic_migration_custody.test.cjs: 843543b408adeefb3828770c8bf2d69fb55df272
- tests/portable/private_backup.test.cjs: 85df571e1f59e6f3f7483b468c9f69bd08be286d
- tests/portable/restore_staging.test.cjs: 19deeef937675f0d7d500e853e10a4201fb47a1d

## Actual outcomes

- New v6 migration custody: 10/10. Exact v6 DB and registered/pending custody verified, schema-profile separation, missing registered and corrupt pending file block migration, actual child exits before and after v7 commit preserve complete old/new records and sealed prior backup, restart/retry retains original hashes and exact revision replay, independent reconstruction of v6 bundle and migration to v7, original v7 fixture unchanged and completed v7 migration refused by v6 route.
- Academic backup 20/20, P0 backup 22/22, P0 restore staging 21/21, academic activation 22/22. Total affected regression 85/85. Current shared backup code regression verified; previous EV-0126/0128 evidence retained, not counted as new unique checks. All 95 passed in this batch.
- No product source changes this receipt. Bounded offline pre-v7 DB+blob proof closes the identified portable migration custody gap. Caller must serialize writers; not automatic startup integration, general v6 restore, native scheduling, actual worker quiescence, power-loss or Windows target proof.

## Next

ADR-031 portable prerequisite satisfied; existing rights/toolchain/cache preflight and distinct P1 synthetic Windows native target work per [target plan](../implementation/P1_TARGET_VERIFICATION_PLAN.md). No new dependencies/installation, production data, irreversible commitment, deployment, release, A7 or P2. Preserve P0 artifacts; no replay of portable tests without an actual changed dependency. P1-C03/FX-06 supported-target and applicable TG05 evidence still missing; formal P1 2/3, overall 5/33, P1 5/5 bounded milestones, packages 1/11 unchanged. No new formal/AC/F/TG credit. R0. Connector-equivalent schema/digest/identity/phase/package and 234 unique reference paths checked; native validator not executed.
