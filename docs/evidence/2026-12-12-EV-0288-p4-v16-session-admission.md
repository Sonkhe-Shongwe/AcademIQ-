# EV-0288 | P4 explicit v16 SESSION command admission

Parent ee909f05b59e16dab430146ef15d8343ebfce242; tree 516d9cf96b51143f5c4a33df409b67373ec273b9. Owner supplied exact public archive; 736 files safely extracted, Git tree reconstructed exactly, ZIP comment matches live HEAD. Parent native validator passed. Authority ADR-024 portable A6, R0; no interrupted operation, owner-local custody uninspected. No new approval, native work, installation, CI, private data, deployment, release, A7, or denominator change.

## Product change

Compose the already verified trusted session projection into reminderCommandPort only for the explicit v16 store (v15 receives null). Actual application dispatcher, receipt and transaction now admit scoped ConfigureReminder, CancelReminder and AcknowledgeReminder targeting SESSION. No migrations or registry operation names changed; v1-v15 migration prefix unchanged. No controller/native adapter activation or snooze. Preserve workspace version fence for replan and manual operations, generation/receipt lineage, academic scope, retirement and observation-only acknowledgement.

## Verification

Linux agent UID 0, Node v22.16.0, SQLite 3.49.1, full adopted A5 contract, real disk-backed application stores. Baseline 30/30 (retirement 12, linked 8, component seam 10). After composition, first retirement 16/16, linked 9/9, expanded retirement 17/17; no failed assertions. Final affected suites:

| Suite | Passed |
| --- | ---: |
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

250/250 across 21 suites, all exit zero; 26 actual session-store checks (6 new), 224 other affected checks. Historical counts not added. Six new tests cover actual configure/ack/cancel receipts across restart and changed payload rejection; stale reviewed plan, retirement and pending cancellation for unknown registration; manual rescheduling and stale acknowledgement; atomic rollback after command apply; linked reassignment and new task lifecycle; actual v15 denial for all three operations with adversarial fixture-seeded session history. Existing v14 denial and task legacy path retained. Existing seeded lifecycle cases retained, old v16 held-denial test now expects stale scope rejection. No actual OS notification delivery or active restore proof.

Exact tested changed blobs:
- src/portable/core/academic_records.cjs 2e19c1d87bfa23a7377b3d4201d24b2480307011
- tests/portable/session_retirement_store.test.cjs 72a2971916254e98977b9c2ea5eab219386fccc2
- tests/portable/session_linked_reminder_store.test.cjs 33cda884bc900eb325d9ad6466f87b7bb14f0f5a

Git diff check passed. Native continuation validator and full Draft 2020-12 schema passed on candidate state blob 44fde3e75215ba9c1164a9745bff7528fdc5c7d4, canonical digest 72fd274709e929e4d3d88fbdb37d199778de144d79d66d862bc2aa65c295ab76. Receipt reference existed during validation; final public receipt content supplied in this checkpoint. Raw logs/fixtures and source in isolated agent workspace, not owner-local or durable backup. Public checkpoint contains source, synthetic tests and documentation only.

## Remaining

Sealed v15-to-v16 migration, backup and restore staging; active restore epoch and original FX-13/15; cross-process lease, adapter finality and native FX-14 held. No formal credit: P4 0/5 milestones and 0/3 checks; overall 12/33 and 4/11 accepted. No owner-local action pending.
