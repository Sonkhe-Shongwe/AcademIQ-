# EV-0253 | P3-M05 trusted manual session controls

Expected parent 1b552dcf02b2ec843ecf82f9d768da56c09a3237. ADR-024 portable synthetic scope. Prior m251 consumed; M04/FX-12 bounded acceptance retained at historical pins; no owner action or interrupted operation pending. Local unpublished state unknown. Parent connector-equivalent state validation passed 150 references and schema/digest/identity/phase checks.

## Implemented

- Use adopted closed PlaceSession and LockSession request schemas. Explicit v14 registry only; no renderer or earlier-profile expansion; no schema migration.
- Placement creates task-linked or independent manual session, optional module association and lock, stable identity and version; edits unlocked manual PLANNED records without event history only. Generated rows may lock/unlock but not convert into manual rows; completed/missed/locked/history-bearing rows cannot be moved. This is conservative bounded scope, not a general calendar editing claim.
- Build proposed snapshot over all current planned work, reuse trusted context and independent hard-constraint validator; explicit availability, commitment/overlap, whole-minute positive interval, eligible association, known cutoffs, dependency order, demand and contiguous work checked. No implicit availability, official date change or task estimate mutation. Workspace-zone placement and maximum 366-day current planned span; conflicting existing work can prevent placement until resolved. No preference admission or silent relaxation.
- Workspace and session version fences, scoped SQL and immutable-history guards, same atomic event/receipt mechanism and outstanding proposal invalidation. Lock/unlock changes lock and version only, leaves interval/history unchanged; permits explicit unlock even when a conflicting existing row requires later review. Prior v13 admission unchanged.

## Verification

Connector V8 exact candidate CommonJS execution with adopted schema, synthetic digest, assertion and DB/transaction test doubles: 11/11 new cases, zero failures. Covers create/edit, protected rows, association, availability/commitments, overlap/adjacency, completed versus missed occupancy, allocation/contiguous work, dependency, cutoff, horizon/zone/scope and lock version/replay. Syntax checks for all four candidate files. Five real v14 SQLite cases authored, not executed: durable placement/edit/replay, conflict rollback, lock/proposal invalidation and acceptance, generated lock/restart, reopened history and earlier profile denial. Actual SQLite, crypto, full affected regression and interface pending. No new milestone or formal credit. No alteration of M04 acceptance or test thresholds.

Candidate blobs:
- src/portable/core/academic_records.cjs: 527126d18d8bacbcf55a22efd16f2714ad2d6d93
- src/portable/core/planning_manual_sessions.cjs: 7fcee4eb8fd6bc5d706196fbdd441f324afcc24a
- tests/portable/planning_manual_sessions.test.cjs: 988ab3fbc6ad2b0f5d8fc07936f4b5b8591c2387
- tests/portable/planning_manual_sessions_store.test.cjs: baff0500f71df8b2119fafd641152ccbd4199624

## Next
Opt-in v14 portable workspace calendar routes and accessible controls for explicit capacity, placement/locking, preview/reject/accept, event/replan and shortfall. Review preference/cutoff admission, then actual HTTP/browser/SQLite/persistence and applicable TG04 evidence. M05 active; P3 4/5 implemented/verified, 3/3 formal, overall 12/33, 3/11 closed. No owner-local action pending. R0, no native/CI/installation/release/A7 authority.
