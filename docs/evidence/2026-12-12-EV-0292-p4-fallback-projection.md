# EV-0292 | P4 FX-15 read-only fallback projection

Parent b342178dd70bfcec355594918df95a7edddd230e; parent tree e3c18e9350622b8165fc6d1b3d61cf337f165997. Live state had no interrupted operation or owner-local action. Owner-local dirty/unpublished custody unknown; no claim of local synchronization. ADR-024 portable A6, R0, native FX-14 held. Direct Git acquisition failed: Could not resolve host github.com. Pinned connector reads of actual reminder target, outbox, command, session projection, worker, activation and workspace contracts informed a standalone component; no full archive in agent environment. No changes to existing source, migration, command or worker.

## Increment and verification

Read-only scoped latest enabled scheduled intention per rule, with trusted target activity/version verification and stable trigger/rule ordering. Upcoming, due exactly at clock, overdue; acknowledgement suppresses attention only and does not imply external delivery. Registration, unsupported, unknown, absent and failure remain separate from actual delivery observation. Earlier unsettled effects are flagged, not cleared or replayed. SQL NULL handling explicitly treats unknown cancellation as unsettled. Cap 1000 candidate rows, pages 1-100, validated clock/offset, no silent truncation; paging is per-read, not a stable cross-transaction snapshot, so refresh after mutation. Corrupt/missing target or current operation fails closed. No external effect, snooze or mutation.

Actual Linux agent Node v22.16.0, SQLite 3.49.1. Source syntax check passed. Node test runner 8 executed, 8 passed, 0 failed, 0 skipped, 0 cancelled; 326.039219 ms runner report. In-memory SQLite fixture uses actual query and synthetic schema plus trusted target doubles, not actual v16 storage. Cases: all four target kinds/clock/order/scope; current-generation acknowledgement; inactive/revised/cancelled/disabled exclusion; native status/observation separation; unresolved older native effects; bounded input/page/fail-closed guard; read-only repeated projection; excessive candidate rejection. No full-store lifecycle, restart/restore, controller, UI, keyboard or target-adapter checks executed. EV-0291 prior 426/426 affected checks remain historical evidence at their revision, not a new aggregate.

Exact local git hash-object and independently read detached tree entries matched:
- src/portable/core/reminder_fallback.cjs: 09f437c5b01763df89b6659139c028b1cefe57bc
- tests/portable/reminder_fallback.test.cjs: bb95556ff400b49893b0084846ca2f6d7f929cd4

State validation uses connector equivalent of pinned validator: complete schema, SHA-256 self-test and parent/candidate canonical digest, identity, phase/package and all reference paths against complete tree plus planned receipt. No product credit for structural verification.

## Next

Actual trusted v16 transaction and epoch wiring, bounded workspace read presentation, real lifecycle/restore/acknowledgement and affected regression checks. Source archive acquisition remains a possible blocker; no need for owner-local execution until necessary. No native activation, installs, paid services, CI, private transfer, release or A7. P4 implemented/verified 0/5 and formal 0/3, unchanged; overall 12/33 checks and 4/11 packages unchanged.
