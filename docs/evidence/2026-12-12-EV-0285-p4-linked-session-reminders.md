# EV-0285 | P4 linked session reminder lifecycle and reviewed impact

Parent 728c6d223ab91dec806bed25139d47fd9c56a593; tree d8fe176d378b604967cca3200f8e3441f2e281a8. Live main, native state and authority checked, no interrupted operation; owner-local custody unknown. Reused isolated agent workspace from EV-0284; prior state blob matched live parent. Three changed source files reconstructed against exact remote parent and matched local tested blob hashes, as did the new test. Updated state passed native validator and full Draft 2020-12 schema; validated state blob 3854e1d6cda5004e0c4bc864a94d002eb42974bd. No authority, scope or denominator change.

## Product changes

Explicit v16 session lifecycle selectors include session rules linked to tasks, assessments through tasks, and modules, with workspace-scoped joins and bounded combined selection. Task mutations and dependencies bind the expanded affected version scope. Reviewed split/archive digest and display impact include session rule identity, target version, generation and history. Module archive impact includes linked and standalone session rules (including disabled history), session target versions and exact affected scope. Existing assessment review automatically includes active selected session rules and generation/trigger evidence. Existing reconciliation transaction suppresses terminal/withdrawn/archived work, preserves unchanged committed session trigger and target version for nonterminal changes, never automatically re-enables cancelled reminders, and preserves unrelated rules. Submission does not imply completion of linked work. Existing v15 and earlier profile shapes retained; no migration changes or public SESSION admission. Existing cap of 200 combined rules applies to reviewed task/module impact; no expanded authority.

## Actual runtime

Linux agent UID 0, Node v22.16.0, SQLite 3.49.1. Real synthetic disk-backed v16 application store, actual commands, dispatcher, review, receipt and planner. Session rule rows seeded solely in fixture SQL before admission. First six tests passed, expanded suite 8/8, zero failures/skips, TAP 1693.148303 ms (not owner hardware). No corrective product source edits required. Verified task completion/reopen and missing scope rejection, both dependency endpoints, task archive impact and stale digest, assessment correction/submission/withdrawal semantics, module archive/restore including standalone module session, fault rollback, split preservation, stale assessment and module review. 15 affected regression suites passed:

| Suite | Passed |
| --- | ---: |
| session_retirement_store | 12/12 |
| reminder_lifecycle | 16/16 |
| reminder_command | 14/14 |
| reminder_full_store | 16/16 |
| reminder_worker_full_store | 5/5 |
| reminder_dispatcher | 10/10 |
| task_reminder_integration | 11/11 |
| assessment_reminder_integration | 12/12 |
| module_reminder_archive | 8/8 |
| task_management | 10/10 |
| task_dependency_transactions | 11/11 |
| assessment_records | 17/17 |
| module_records | 30/30 |
| planning_proposals_store | 14/14 |
| planning_manual_sessions_store | 5/5 |

191/191 affected checks plus eight new actual store tests = 199/199 across 16 suites; historical counts not added. Legacy script internal PASS counts, not TAP wrappers. Raw synthetic logs and fixtures in agent ignored workspace, no durable backup claim. Exact tested source and test blob hashes:
- src/portable/core/reminder_lifecycle.cjs 915ecf9666feb217355b72aeeaf737d7b7eb5ab0
- src/portable/core/task_transactions.cjs b3e169b576a4b1ea89c546da8bbbf23fa390bd1d
- src/portable/core/module_reminder_archive.cjs 61ebca07542e4991020bd498cf8a6266a5fa10be
- tests/portable/session_linked_reminder_store.test.cjs ac6452390fb6aaad05ef460ba397556606322f40

## Residuals

Remaining replan/manual reviewed scope and public SESSION command admission require explicit actual v16 tests, including cancellation/acknowledgement/retirement, denied legacy profiles and receipt replay. Sealed v16 migration/backup/restore staging and active restore epoch pending. No cross-process lease or native finality proof; actual Windows notification delivery held. P4 0/5 milestones, 0/3 formal; overall 12/33 and 4/11 closed. R0 ADR-024, no install, CI, private transfer, paid service, release or A7. No owner-local action needed.
