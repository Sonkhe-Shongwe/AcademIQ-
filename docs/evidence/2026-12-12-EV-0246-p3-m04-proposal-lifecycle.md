# EV-0246 | P3-M04 persistent proposal lifecycle

Expected parent 3ba74d2468f6ca63809dae78372943d1656fa69c. ADR-024 portable synthetic scope. No interrupted operation or pending owner run; owner-local unpublished state unknown. Parent connector-equivalent validation passed 134 state reference entries, schema/digest/identity/phase checks.

## Source
- Trusted explicit v14 proposal port uses existing schema and workspace transaction. Preview generates deterministic independently validated candidate, persists request and candidate, returns UNKNOWN without acceptable proposal on unresolved capacity. Reject is lifecycle-only and idempotent by proposal identity; neither preview nor reject changes confirmed rows or workspace version.
- Accept uses current workspace version and exact input digest, reconstructs deterministic candidate from fresh snapshot, independently validates stored candidate and stages protected session delta. Marks proposal accepted before shared record invalidation, guarded deletion of replaceable generated sessions only, core-generated durable IDs, existing atomic domain event and command receipt coordinator. Identical acceptance command replay returns original receipt. No new migration; v13 operation list and default renderer unchanged. Explicit v14 operation list and controller preview route only; no new UI exposure.
- Conservative limits: 1000 outstanding proposals, 500 changed session rows, 2 MiB proposal payload; no unreviewed preferences admitted, no invented official cutoff. Valid partial candidate retains explicit unscheduled work. Deterministic recomputation rejects valid-but-different stored candidate. Preview request replay may create separate bounded proposals; acceptance is same-key replay safe. No real transaction claim yet.
- Session event lifecycle, reviewed cutoff/preferences, recovery and real runtime verification remain open.

## Evidence
Connector V8 isolated execution of candidate CommonJS sources and actual adopted request schemas with synthetic hash substitute, assertion and transactional DB test doubles: 10/10 new checks, zero failed. Includes FX-12-shaped preview/reject, accept, protected history/official fact preservation, stale and repeat safety, changed input/candidate substitution, insertion/receipt rollback simulations, UNKNOWN and partial cases. Syntax checks passed four changed source/test files plus new real store fixture. Four actual Node SQLite cases authored (cancel, accept, restart/replay, old operation-set denial) but not executed. No true SQLite/crypto/rollback/restart result or FX-12 pass claimed. Prior evidence retained at its exact pins.

Candidate blobs:
- src/portable/core/academic_activation.cjs: a4ca5cd91eb2a726221f4657c66fe73349bf91cd
- src/portable/core/academic_records.cjs: f1fbb0ab68d50465d34f9253e9dc5f313820f918
- src/portable/core/planning_proposals.cjs: 413203a63fc07b4a97046884065833bc7f1aa941
- tests/portable/planning_proposals.test.cjs: e3a9f9f4912186526a0c4c576a9728c8e89af118
- tests/portable/planning_proposals_store.test.cjs: fb5c5f3f938cbb6c3559632892e53d584f827989

## Next
Implement RecordSessionEvent complete/missed/reopen with independently reviewed actual-effort semantics and receipt/history protection; then review cutoff/preference boundary and batch actual affected Node/SQLite, v14 recovery and FX-12 runtime. No owner-local action pending. P3-M04 incomplete, P3 3/5 implemented/verified, 2/3 formal; overall 11/33, packages closed 3/11. No new TG/AC/F/A7 credit, R0. No CI or native work.
