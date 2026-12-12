# EV-0244 | P3-M04 protected session write-set candidate

Expected parent cf1469c52d4be85061387efbe337d6680349091a. P3-M04 / FX-12, bounded portable ADR-024. Startup connector-equivalent state validation passed pinned complete schema, canonical digest, identity, phase/package relation and 129 reference entries; no interrupted operation or pending owner run. Owner-local unpublished state unknown. EV-0243 remains decisive M03 evidence; no replay.

## Implementation and test evidence

- New isolated planning_session_delta.cjs: trusted pure reconciliation of a validated candidate and current baseline; no SQL, receipt, renderer route or confirmed state mutation. Retain exact semantic allocations under original persistent IDs; never remove completed, missed, locked, manual, out-of-horizon or event-bearing records. Replacement only of unprotected generated planned sessions; provisional IDs are not durable IDs.
- Risk: current allocator/validator treat unlocked task-linked manual and reopened event-bearing rows as movable. The new guard fails closed; full context/allocator protection must be integrated next rather than deleting history. Session event foreign keys and immutable triggers retained.
- Actual Node 22.16.0 synthetic isolated execution, 11/11 passed, 0 failed, elapsed 117.879059 ms suite wall time. Source SHA-256 fbdb344a3bc4583eedd1d9037e723e851ff8d1066c99945c580b1958b9a47ac9; test SHA-256 1f12d441237d7ce6f736a1340f88acc9d5aaa6390faea75edb9f3682f032bdc3. Git blob pins b24286f830a2d97e89257a934a21303e481bf628 and 97f02d68faedbbdb371002c2ef528bb2ffef78ac. Tests run on exact isolated bytes in available Linux environment, not owner Windows/WSL or integrated SQLite. No benchmark, integrated acceptance, full regression, or ordinary-user claim.
- No new formal check or milestone earned. P3 implemented/verified 3/5, formal 2/3, overall 11/33, packages closed 3/11. Correct stale summary to reflect already earned EV-0243, not new credit. No denominator or authority change.

## Next

Integrate trusted history/manual projection and allocator/validator policy, then preview/reject/accept stored proposal, fresh version/digest and independent validation, atomic ID allocation/write/receipt, session event lifecycle, recovery and original FX-12. M05 actual calendar journey, reviewed preference/cutoff admission and full TG04 remain open. No owner-local action required yet. R0; no native work, installs, CI, private data transfer, deployment, release or A7.
