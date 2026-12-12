# EV-0247 | P3-M04 session event lifecycle

Expected parent 2111622016739b7fa4f73859a7edeafa57a249bc. ADR-024 portable synthetic scope. No interrupted operation or pending owner run; owner-local unpublished state unknown. Parent connector-equivalent validation passed 138 state reference entries, schema/digest/identity/phase checks.

## Source and semantics
- Adopted C05.2, C06.3, C09.1/2, A5 physical model/session_event and A5_DATA_AND_RECOVERY keep task estimates, actual time, session lifecycle and assessment submission independent. RecordSessionEvent admits COMPLETE/MISSED from PLANNED and REOPEN from COMPLETED/MISSED. Explicit actual minutes 0..525600 or null for complete/missed; REOPEN requires null since it is a state correction, not new effort. Earlier observations retained, no automatic sum/estimate reduction or assessment mutation; reporting aggregation remains later work.
- Scoped session/version fence plus workspace version; last event must agree with current state, terminal rows without history rejected rather than invent history. Increment session version and append immutable event in same transaction as existing workspace increment, proposal invalidation, domain event and receipt. Existing session lock/interval/association retained. Reopened rows remain protected by EV-0245 event identity projection.
- Explicit v14 operation registry and trusted history read only. Earlier profiles and renderer not expanded, no migration. Manual placement/locking operations remain separate and unadmitted. No native/release authority.

## Executed evidence
Connector V8 execution of candidate CommonJS using adopted request schema, assertion substitute, injected digest and transactional DB test double: 9/9 new checks, zero failed. Completion, nullable/zero missed effort, reopening, history, stale/replay, scope, simulated rollback and corrupt lineage/version overflow verified in isolation. Syntax checks passed all four changed files. Three new actual SQLite cases added to prior four (seven pending); actual Node/SQLite, recovery, production SHA-256 and FX-12 not executed. No new formal credit.

Candidate blobs:
- src/portable/core/academic_records.cjs: d00091000edff57867e1875bce37f2d68d6ae66e
- src/portable/core/planning_session_events.cjs: 6af364bcc2f8f5e004ace2d2980c5d6f926c91ec
- tests/portable/planning_proposals_store.test.cjs: 4c239ccf886da962d802bdbc312c6129c41f4fa1
- tests/portable/planning_session_events.test.cjs: 6a1e08bb6374837843884d032512efaaee9011cc

## Next
Review cutoff/preferences and affected integration against adopted contracts; prepare focused pinned actual Node/SQLite, v14 recovery and FX-12 batch. P3-M04 incomplete; P3 3/5 implemented/verified, 2/3 formal; overall 11/33, packages closed 3/11. No new TG/AC/F/A7 credit, R0. No owner-local run pending yet.
