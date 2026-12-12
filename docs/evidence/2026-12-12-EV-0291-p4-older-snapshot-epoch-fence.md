# EV-0291 | P4 older overlapping v16 restore epoch fence

Parent 639f446e701d7dae5b422676e8983ceaa8da2d22; tree c74ac57f1b5fd954f9871fa826f7e39f24c29634. Retained source/test trees matched live 94004d6f637a64e82b0f7e9e5bab97ae358bc22b / af298934db056204b0e07ab3406003690668df37; parent state exact blob efbecb2774d5b4dcb9bb9a96e5a83421abe8b17f. Native parent validator and full schema passed. Agent workspace is reconstructed, not owner clone; local documentation not all byte-exact, updated from pinned live connector reads. No interrupted operation; owner-local custody uninspected. ADR-024 portable A6 R0 only, no native work, installation, CI, private transfer, release, A7 or denominator change.

## Product increment

Replace bounded overlapping-generation refusal with a trusted private-copy epoch fence. Preflight merged high-water capacity and rule version before candidate copy; carry absent historical occurrence identities across disjoint epochs. Continue to refuse unsettled external effects in both stores and verified copies. Under the existing exclusive controller lease, reconcile only a fresh unpublished verified candidate in one SQLite BEGIN IMMEDIATE. Verify exact v16 schema, temporarily remove only the ordinary generation trigger for each exceptional cancellation insert, bind trusted identity and checked high-water+1, immediately reinstall byte-identical trigger SQL, and independently verify entire schema before commit. Other constraints and outbox triggers remain active. Ordinary insert guard is unchanged outside this private transaction; v1-v16 migration prefix and all other source files unchanged. Record each jump (occurrenceId, from, fencedThrough, to) in restore review domain event; preserve original sealed backup and previous active history separately. Do not fabricate missing generations, issue obsolete native operations or infer finality. Same-root trusted controller only; arbitrary direct opens and power loss outside proved scope.

## Verification

Linux agent UID 0, Node v22.16.0, SQLite 3.49.1, actual disk-backed synthetic stores and full adopted A5 contract. First targeted controller run 7/7 (12.595 s); final 7/7 (15.692 s under four-worker regression load). Replaced one former overlap-denial case with actual overlapping restore after a disjoint epoch; two additional cases for interruption inside trigger transaction and exhausted generation preflight. Existing four other controller cases rerun, including FX-13 synthetic adapter receipts and before/after journal publication crash. Final batch 35 suites all exit zero in 15.809 s. 426/426 checks, 7 controller +419 other affected; not cumulative historical addition. Initial batch counter omitted two legacy structured-JSON suites; independently parsed both actual receipts, confirmed 22+21 passed, zero failed and all individual cases true, corrected total 383+43=426. No assertion failures.

Actual overlap verifies generation 1 -> 4 after prior generation 3 (including absent identity across disjoint epoch), prior backup retains 1/2/3, other three target kinds 1 -> 3, old operations superseded, stale epoch denied, sealed generation and previous backup proofs unchanged, domain event jump metadata, post-commit ordinary skip refused, restart and activation receipt replay, next ordinary generation 5 issued once through trusted worker. Child process exits immediately after dropping trigger (exit 43); opening unpublished candidate recovers exact schema and original generation 1, ordinary skip still refused, old selection and queue unchanged and no second journal commit. Fresh operation then succeeds. Synthetic max-generation sealed history fixture rejected before active copy. Unsettled registered/unknown effect and lost cancel response protections retained. No real OS adapter effects.

| Suite | Checks |
|---|---:|
| session_reminder_activation | 7 |
| session_reminder_custody | 10 |
| session_retirement_store | 17 |
| session_linked_reminder_store | 9 |
| session_reminder_seam | 10 |
| reminder_command | 14 |
| session_reminder_command | 9 |
| reminder_lifecycle | 16 |
| reminder_full_store | 16 |
| reminder_worker_full_store | 5 |
| reminder_dispatcher | 10 |
| task_reminder_integration | 11 |
| assessment_reminder_integration | 12 |
| module_reminder_archive | 8 |
| task_management | 10 |
| task_dependency_transactions | 11 |
| assessment_records | 17 |
| module_records | 30 |
| planning_proposals_store | 14 |
| planning_manual_sessions_store | 5 |
| reminder_store | 11 |
| reminder_worker | 4 |
| reminder_reconciliation | 11 |
| private_backup | 22 |
| academic_backup | 20 |
| restore_staging | 21 |
| assessment_upgrade | 8 |
| personal_target_upgrade | 12 |
| task_management_upgrade | 9 |
| task_dependency_upgrade | 10 |
| academic_migration_custody | 10 |
| academic_migration_interruption | 5 |
| assessment_custody | 12 |
| academic_activation | 22 |
| assessment_activation | 8 |

Exact tested changed blobs:
- src/portable/core/academic_activation.cjs 8bbcb972f4c659f7cf94a56dc509af7950362cd7
- tests/portable/session_reminder_activation.test.cjs f89c7dad3410eb8f175218225063b5c3be321da0

Native state validator and complete Draft 2020-12 schema passed exact state blob bcb58ca1a9b068c804f016ca6460041063fb40e7, canonical digest ab8ac5659f247dc0a105d9b58ece7b8fce1e34e992a5cfb75c9e758ba4eecfdc. Git diff check passed. Receipt placeholder existed for local reference validation; final receipt supplied in public checkpoint. Synthetic raw logs/fixtures retained in ignored agent workspace, not owner-local or durable backup. Public source/tests/docs only.

## Remaining

FX-15 read-only in-app fallback projection and bounded controller/workspace presentation; actual adapter finality, native FX-14 held, applicable TG and closure evidence. Unsettled effects still refused. P4 0/5 and 0/3; overall 12/33 and 4/11 accepted. No owner-local action pending.
