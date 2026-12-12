# EV-0282 | P4 actual full-store worker verification

Parent 7d929d2eea18f6bc7af0cc1ea237bf1cc501ffe9; exact tree 691af294d19edcb4e3584b023a4124989f0e3495. Owner supplied public published commit ZIP (SHA-256 ed102e5b398ad4af161d75c506b5e90dfd107988361a7ed45e6d495dce2894a9), not a private working tree. ZIP integrity passed; 724 tracked file bytes reconstructed into Git trees with regular 100644 mode, exact root tree match. Extracted safely into isolated agent workspace. Live main/authority verified, no interrupted operation in published state, owner-local unpublished custody unknown. Native validator and complete Draft 2020-12 JSON Schema validation passed for updated state, independently bound to Git blob 1ef476faa2b42470e2b3e5245e36013de6cadc6d. No scope/denominator change.

## Actual verification

Linux agent UID 0, Node v22.16.0, built-in SQLite 3.49.1. No Windows or ordinary-user evidence. Synthetic disk-backed stores, actual full application dispatcher, SQLite and trusted worker; synthetic external registration Set only. Five previously blocked actual full-store worker tests passed first attempt (TAP 705.336853 ms; not owner-device performance). Verified workspace/profile restriction, pinned trigger/version after durable issue, lost cancellation response and restart fence, repeated receipt, stale schedule compensation, real command/snapshot/closed-store lease. All affected regressions passed without source correction.

| Suite | Passed |
| --- | ---: |
| reminder_worker_full_store | 5/5 |
| reminder_store | 11/11 |
| reminder_full_store | 16/16 |
| reminder_outbox | 13/13 |
| reminder_targets | 9/9 |
| reminder_trigger | 20/20 |
| reminder_command | 14/14 |
| reminder_lifecycle | 16/16 |
| task_reminder_integration | 11/11 |
| assessment_reminder_integration | 12/12 |
| module_reminder_archive | 8/8 |
| reminder_dispatcher | 10/10 |
| reminder_reconciliation | 11/11 |
| reminder_worker | 4/4 |
| work_lifecycle | 16/16 |
| task_management | 10/10 |
| task_dependency_transactions | 11/11 |
| assessment_records | 17/17 |
| module_records | 30/30 |
| planning_workload_store | 9/9 |
| Total (20 suites) | 253/253 |

All exit codes zero, fail-fast 60-second worker and 30-second individual regression bounds. 32 full-store, 128 component, 93 legacy checks; no claim of distinct non-overlapping behaviours or formal acceptance. Exact source pins inherited from parent tree; no source, fixture, dependency or migration change. Raw synthetic logs and per-suite summary held in agent ignored fixture tree; not uploaded or asserted backed up. Source acquisition failure in EV-0281 resolved; original failure preserved.

## Residuals and next

Fixed-store external operation receipt persistence and reconciliation now verified in actual v15 store with synthetic adapter. Prior worker quiescence and settled external operation finality remain trusted preconditions, not established across real processes or native adapter. Session reminder rules still gated: planning_proposals.cjs accept deletes replaceable generated PLANNED session rows, whereas reminder_targets.cjs retains session FK RESTRICT and immutable rule identity/history. Resolve preservation/retirement and atomic reconciliation without weakening adopted requirements; active restore epoch remains open. No full P4 milestone or FX-13 closure until residuals addressed and original scope reviewed. P4 0/5 implemented/verified milestones, 0/3 formal, overall 12/33, 4/11 closed. Next session lifecycle and epoch. R0 ADR-024; native FX-14, production controller/UI, CI, installs, private data, paid services, release and A7 held. No new owner-local action.
