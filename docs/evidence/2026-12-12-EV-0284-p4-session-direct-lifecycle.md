# EV-0284 | P4 trusted session projection and direct lifecycle

Parent b44ee57f1f820a0f2affe86ee423ccd96e07e7e4; tree f0a07031a1bfd3d5a22d215453f666ddececaa53. Live main and authority verified; no interrupted operation, owner-local custody unknown. Reused isolated synthetic agent workspace from EV-0283, local prior state blob matched parent. Published patch reconstructed against exact parent files; changed tested blob hashes independently matched connector blobs. Updated state passed native validator and full Draft 2020-12 JSON Schema, exact state blob b30372dd8bd279a469f0f1b104ceaa7eef959632. No authority, scope or denominator change.

## Product changes

Trusted v16 session projection derives start instant from stored session interval, checks scoped workspace, version, retirement, PLANNED state and linked module/task eligibility, and returns immutable projection. Explicit internal SESSION trigger and lifecycle opt-in only; public reminder command still denies SESSION. Direct manual place/edit/lock and completion/missed/reopen hooks prepare exact affected scope and enabled rule versions before mutation, reconcile existing intents after mutation within the same receipt/event transaction. Relative trigger moves with committed start, explicit trigger retains its instant, lock revises target generation, completion/missed suppress, reopen does not reactivate. Existing disabled history unchanged. v1-v16 migration content and older profiles unchanged. Linked-target mutation hooks and reviewed impact remain pending; do not admit public SESSION yet.

## Actual runtime

Linux UID 0 Node v22.16.0 SQLite 3.49.1. Real synthetic disk-backed v16 store, actual planner/dispatcher/worker, seeded session rules only. First existing seven cases passed after code edit; expanded suite 12/12, zero failures/skips, TAP 2047.812171 ms (not owner-device performance). Five additional cases: scoped projection/retirement/public denial; lock and stale scope; complete then reopen; missed then reopen; manual move relative and explicit trigger. Existing seven retirement cases rerun. No product corrections required. All 13 affected suites passed:
| Suite | Passed |
| --- | ---: |
| reminder_trigger | 20/20 |
| reminder_lifecycle | 16/16 |
| reminder_command | 14/14 |
| reminder_full_store | 16/16 |
| reminder_worker_full_store | 5/5 |
| reminder_dispatcher | 10/10 |
| task_reminder_integration | 11/11 |
| assessment_reminder_integration | 12/12 |
| module_reminder_archive | 8/8 |
| planning_manual_sessions | 11/11 |
| planning_manual_sessions_store | 5/5 |
| planning_session_events | 9/9 |
| planning_proposals_store | 14/14 |

151/151 regressions (script internal counts, not TAP wrapper counts); 163/163 across 14 suites including 12 actual store cases. Historical batches not summed. Raw synthetic logs and fixture files remain in agent ignored workspace; no guaranteed durable backup. Tested changed source pins:
- src/portable/core/session_reminder_projection.cjs 31e8ca50fdd1a8f49f835c9cd27fe1ffb61a8153
- src/portable/core/reminder_trigger.cjs 4091a6c969dbb337c6909ddeda1438bdd734c25d
- src/portable/core/reminder_lifecycle.cjs 0f0765e1fbdd7e363ee5e7c7e5e659f9062ba11b
- src/portable/core/academic_records.cjs aa03964ba9c599455cd6546ca225457dbff4285a
- src/portable/core/planning_session_events.cjs f44fd7886de244bdbf4e289605c0a5a43c65feb5
- src/portable/core/planning_manual_sessions.cjs 1d82765c4520666af3f645bbca65ae0bc8ef43aa
- tests/portable/session_retirement_store.test.cjs 3e348a28f8d30db4f09523c22bfd125589d11d31

## Residuals

Projection checks linked eligibility but linked-task/assessment/module mutation paths do not yet reconcile session reminders. Complete those paths and reviewed impact before scoped SESSION command admission. No new profile migration or automatic upgrade, sealed v16 backup/restore staging and active restore epoch still pending, cross-process lease/native finality not proven. Public UI, native delivery and FX-14 held. No milestone/formal credit: P4 0/5, 0/3; overall 12/33, 4/11 closed. R0 ADR-024; no owner-local action, private transfer, CI, installation, paid service, deployment, release or A7.
