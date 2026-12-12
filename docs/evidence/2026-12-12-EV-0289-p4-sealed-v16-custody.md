# EV-0289 | P4 sealed v16 custody

Parent 0863576dff2beed4d401630f447807e303d2bbf2; tree 136ea5766898dede1ce6c2226ff8dc958e0a0eb5. Retained agent workspace source tree 9f00fe1b3abd467533b46871b21715353ae73ff4 and test tree 0afd035bfb06626efd6c4812bd2bf748f7286372 exactly matched live parent, as did A5 contract, governance and state schema/state blob. Local documentation copies not all byte-exact; authoritative documentation updates composed from pinned live connector reads. No interrupted operation, owner-local custody uninspected. ADR-024 portable A6, R0, no native activation, installation, CI, private transfer, deployment, release, A7 or denominator change.

## Product implementation

Explicit v16 sealed backup/validation, restore staging/validation, and v15-to-v16 upgrade receipt. The migration uses only the verified copy, preserves the exact v1-v15 migration prefix and leaves the original database and prior backup bytes intact. Independent upgrade validation compares every prior table row (streaming ordered SQLite values, including 64-bit integers and blobs), verifies an empty newly added retirement table and unchanged file custody. Complete marker written only after checks. Explicit v16 backup/restore validates scoped reminder identity, latest desire/queue, observations, session target versions and retirement lineage; historical generation gaps remain allowed. Adversarial v15 SESSION history is rejected rather than legitimized through upgrade. Direct upgrade, legacy mismatch, replay of incomplete operation and v16 live selection remain denied. No active restore epoch or adapter finality inferred.

## Verification

Actual Linux agent UID 0, Node v22.16.0, SQLite 3.49.1, real disk-backed synthetic stores. New custody suite initially failed after eight checks because a same-slot replan correctly retained the original session. Changed fixture availability to require replacement. Second run passed nine then the retirement trigger correctly denied re-enabling a retired reminder; fixture now asserts that denial and separately reseals corrupted replacement-plan metadata. Final new suite 10/10. No weakening of safeguards. Bounded four-worker regression run, 34 suites all exit zero, 419/419 checks (10 new, 250 affected reminder/application reruns, 159 earlier backup/restore/upgrade and activation checks). Legacy private_backup 22 and restore_staging 21 counted from structured JSON reports; remaining 376 checks from TAP or explicit check markers. Batch duration 13.108 s. No cumulative historical addition.

| Suite | Checks |
|---|---:|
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

New cases cover migration prefix/direct denial, exact existing rows/custody/original bytes, sealed restore and profile refusal, wrong digest/duplicate/wrong profile, seeded v15 SESSION refusal, resealed forged prior-row change refusal, abrupt exit before completion marker, actual working-copy old receipt replay and SESSION admission with unknown registration preserved, real retirement and backup/restore preservation, invalid retirement lineage/file tamper. No live store activation, no real OS notification or cross-process finality evidence.

Exact tested changed blobs:
- src/portable/core/private_backup.cjs b49aed65626810554dbd38868b0f07852033bbf1
- src/portable/core/restore_staging.cjs 647637ef603688f86405cbd35fdac6f64502ddde
- src/portable/core/assessment_upgrade.cjs dbc35e61616263cb3dca06e84b70faf3ae7d881f
- src/portable/core/reminder_lineage.cjs a7aa26a494810f16b7274833d3b6005c3c1c04af
- tests/portable/session_reminder_custody.test.cjs d46dea1b755249badf1990d99ce596b4e519d4f8

Native continuation validator and full Draft 2020-12 schema passed on state blob 2b561d5df575fced0454f36f6d5d95429881c301; canonical digest ba430afc096ba921a0de3b629e164329d85d17447f1f6a159d082acb273fac8b. Receipt placeholder existed locally for reference validation; final content supplied in public checkpoint. Git diff check passed. Synthetic raw logs/fixtures in isolated agent workspace, not owner-local or durable backup. Public checkpoint source/tests/documentation only.

## Remaining

Trusted active restore epoch and lost cancellation receipt reconciliation FX-13, fallback FX-15, applicable TG and finality/lease evidence. Native FX-14 held. P4 0/5 milestones and 0/3 formal checks; overall 12/33 and 4/11 accepted. No owner-local action pending.
