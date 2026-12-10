# EV-0069 | Private path full pass and private SQLite custody preparation

Date 2026-12-10. Expected parent 31a4dd22e1c3d73449926f77def3ddc09645f129. Existing ADR-026 scope, R0 and original acceptance checks retained.

## Observed target results

Independently read owner upload native-store-test-001(1).log, 3058 bytes, SHA-256 c51930abd1ecf02bb4e15b17424bb1209283105dc60afc6a01d2f951562c4ec4. Windows MSVC debug compile 2.29s, 40 passed, 0 failed/ignored/measured/filtered, 1.46s. All ten private-path cases and all 30 previous regressions passed; both abrupt child exit markers retained. PRIVATE_INHERITANCE_FIXTURE before=0x9004 after=0x8404 proves DACL protection bit cleared while DACL present; PRIVATE_UNPROTECTED_REJECTED proves exact guard rejection in the corrected fixture. Previous failure retained in EV-0068. Pass count 39 -> 40 (+2.56%); pass rate 97.5% -> 100% (+2.5 percentage points). No raw owner paths published. Uploaded filename differs from expected prior sequence; no inference about local log deletion, migration or custody. Log lacks exact local HEAD, validator stdout and outer runner post-check marker. Observed test results are verified from the supplied bytes, not independent attestation of the entire local execution.

## New bounded source batch (unexecuted)

Added [private_store.rs](../../src/native/p0_store/src/private_store.rs), a synthetic Windows SQLite wrapper using the existing private-path guard. Fixed database name; new private root and explicit owner/System DACL file reservation without overwrite, read/write SQLite open without CREATE, WAL/FULL and foreign-key checks, current schema and exact synthetic workspace validation, existing open refuses missing/empty/unknown schema. Guard checked before and after mutation; post-operation custody failure blocks further commands and requires reconciliation rather than claiming rollback. Connection held alongside private root handles, explicit close and post-close verification. Existing guard and transaction logic unchanged; CreateFileW declaration available to wrapper. Ten tests authored for persistence/replay, actual WAL/SHM validation, no-overwrite, missing/empty rejection, hardlink and wrong-type sidecar rejection, pre-mutation recheck/blocked retry, nonfixture workspace and invalid clock.

No Rust compilation/Windows execution here. SQLite-created sidecar ACL and owner inheritance are empirical prerequisites, not assumed proven. This is not a race-free VFS, concurrent process lease, protection against same-user/admin mutation, actual import/promotion, backup/restore or production custody. Non-elevated target and integration remain outstanding. No new dependency.

Runner stages only exact prior private_path.rs blob or new canonical bytes, plus new private_store.rs; existing lock/cache and both executables preserved. Fixture selection avoids reusing either log or fixture number. New log records Git HEAD and SHA-256 of canonical staged source, plus final success marker after artifact checks. Prior 40 tests retained, 50 expected; no new tests executed. Prior evidence 206 portable, 2 desktop journeys and 252 dependency identities unchanged.

## Earned progress and next action

Lifecycle 62.5%, P0 source proxy 90.9%, A6 proxy 8.3%; P0 formal 0/3, delivery 0/33, AC 0/12, F 0/4, TG 0/8, unchanged. New private SQLite tests 0/10. Next guarded sync, validator and 50-test runner; upload new log even on failure. Expected prior markers plus PRIVATE_SQLITE_REPLAY_VERIFIED, PRIVATE_SQLITE_SIDECARS_VERIFIED, PRIVATE_SQLITE_PREMUTATION_REJECTED and NATIVE_STORE_TESTS_PASSED 50/50. Then native file promotion/reconciliation, backup/restore activation, bounded workers and integrated resources. No new downloads, OS changes, integrated rebuild, P1 or A7. R0.
