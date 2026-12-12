# EV-0267 | P4-M01 durable reminder outbox foundation

Parent 9cbf5ed7019087bdbb3186fb6aec24b1d8507319; ADR-024 portable scope. P3 closed EV-0266; no pending owner-local operation; prior grants consumed, local unpublished work unknown. Audit adopted A5 physical model, request schemas, command contracts, FX-13–15, TG02/TG05, work_lifecycle/task_transactions, v14 planning store and sealed upgrade/backup/restore/activation paths. Existing v7+ task-only FOLLOW_UP rules and generation history are real persisted foundations; native_ref always null, no native dispatch. Current v14 still lacks reminder_operation and reminder_observation. General target union (ASSESSMENT/TASK/SESSION/CUSTOM), absolute and resolved-relative triggers, dedicated CancelReminder/AcknowledgeReminder not yet admitted in that legacy route. Earlier architectural snooze wording has no dedicated adopted command; review, do not silently add.

## Delivered
Additive candidate migration (not yet registered in active store profile), exact adopted operation/observation table names, composite scoped FK, unique occurrence/generation/kind, typed operation/result states, append-only observation sequence and identity, immutable intent generations. Backfill latest enabled scheduled legacy desire only; no fabricated dispatch or delivery, obsolete history untouched. On new generation, same transaction supersedes never-issued prior schedule, queues cancellation once for earlier issued/unknown/potentially registered generation and queues replacement desire only if scheduled. PENDING is durable work, NOT admission to native execution; M02 must fence cancellation uncertainty, lost receipts, stale results, retries and epoch reconciliation before any adapter can issue. No new API, active migration, worker, native registration, external delivery or product claim. Existing v14 source unchanged. State vocabulary and deterministic operation ID are engineering choices under existing contract, not new scope or acceptance criteria.

## Actual isolated SQLite evidence
Node v22.16.0 / SQLite 3.49.1 Linux connector-side local runtime, synthetic minimal projection of existing workspace/task/rule/intent tables; exact reminder rule/intent DDL from legacy work migration, simplified workspace/task parents; no full schema/ledger/activation. Executed node --check on source and actual Node test program. All 13 checks passed:
1. Backfill latest enabled scheduled desire only, zero observations.
2. Revision supersedes unissued and queues new.
3. Cancellation suppresses unissued without replacement.
4. Unknown old schedule queues single cancel; further revision no duplicate.
5. Registered old generation requires cancellation; no fabricated observation.
6. Observed absent old schedule does not need cancel.
7. Reject gap/changed occurrence.
8. Scoped FK and unique operation.
9. Reject invalid operation state/result shape.
10. Identity and history immutability.
11. Scoped sequential append-only observations.
12. Intent and outbox rollback together.
13. Disk reopen with integrity/FK checks.
Synthetic states inserted via SQL in fixture, not actual external receipts. Exact tested Git blobs independently matched to staged tree:
- src/portable/core/reminder_outbox.cjs: 51e0f900d38b7c73d0ed5105aa7818656e67139b
- tests/portable/reminder_outbox.test.cjs: 00688d5326f153bfda8095b79142b13f02336829

## Remaining M01
Prepare explicit v15 staged migration/backup/restore/activation and version/receipt integration without editing existing migration prefix; validate old data and occurrence lineage before migration; widen existing rule target union only with correct scoped FKs and preserved history; implement admitted ConfigureReminder/CancelReminder/AcknowledgeReminder semantics and target version binding, no date-only time invention; connect task/assessment/session and archive/lifecycle changes atomically; verify exact full-store legacy migration, command replay/rollback, sealed backup and restore epoch fencing. Native operation issuing and cancellation unknown gating are M02; no adapter until verified. Further detailed recovery and closure in [P4 implementation plan](../implementation/P4_REMINDER_IMPLEMENTATION_CURRENT.md). No new milestone/formal acceptance credit: P4 0/5, 0/3, overall 12/33, closed 4/11. Full TG02/TG05/AC/F open. R0, no install, native expansion, CI, private transfer, production data, paid services, release or A7. Parent connector-equivalent structural validation 181 references.
