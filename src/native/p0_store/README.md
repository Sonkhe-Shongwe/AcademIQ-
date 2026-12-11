# Native P0 store foundation

**Status:** bounded P0 accepted at EV-0110. Trusted core-only synthetic Rust slice under ADR-026; not final production runtime selection or permission to execute installers. [P0 closure](../../../docs/evidence/2026-12-10-EV-0110-p0-bounded-closure.md) and [scorecard](../../../docs/PROJECT_STATUS_CURRENT.md) own earned evidence.

## Delivered foundation

- Byte-identical portable migration SQL and ledger digests; atomic initialization, schema/ledger/integrity checks, unknown-version/drift rejection and foreign keys.
- Fixed-scope transaction adapter with exact replay, receipt digest, CAS, event/receipt atomicity, rollback and reopen. Explicit synthetic backup-protected v1-to-v2 upgrade with retained unique snapshot and competing writer guard.
- Windows private path and ACL guards; private SQLite WAL/FULL custody; file promotion with no overwrite and interruption reconciliation; verified private backups, isolated restore staging, sealed selection and writable activation preserving prior stores and backup.
- Bounded native process/job lifecycle, deadline and cancellation/reap, resource caps, restart reconciliation and post-drain activation. Same-boot uncertain crash remains blocked.

Exact candidate rusqlite 0.43.0 with bundled SQLite, libsqlite3-sys 0.40.0 (SQLite 3.54.1 declared upstream), sha2 0.11.3. Preserve reviewed project-local locks, cache and evidence; no new dependencies or final redistribution clearance.

## Evidence and limits

[EV-0092](../../../docs/evidence/2026-12-10-EV-0092-worker-milestone-closure.md): 116/116 plus actual restart 1/1. [EV-0094](../../../docs/evidence/2026-12-10-EV-0094-m09-regression-pass-staging-resume.md): fixture 027, 116/116 (seven ignored), 14/14 source pins and 26/26 required markers. [EV-0110](../../../docs/evidence/2026-12-10-EV-0110-p0-bounded-closure.md): installed synthetic recovery, private custody and measured resource envelope. Prior failures and corrective runs retained in [evidence register](../../../docs/evidence/README.md) and [exact previous README](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/fdef67e3b53b7b661d864e74e2179a773d683849/src/native/p0_store/README.md).

Single trusted writer and synthetic scope. No arbitrary renderer SQL/path, real academic domain tables, production data, power-loss guarantee, general long-path support, ordinary-user claim, race-free VFS, same-user/admin isolation, scheduler reconciliation or general security certification. P1 native synthetic follow-up is separately bounded by ADR-031; preserve this P0 profile and use the [distinct P1 adapter](../p1_target/README.md).

No routine test rerun, staging, build or installation. Use [live state](../../../CONTINUATION_STATE.json), [closed P0 handoff](../../../docs/implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and [workspace policy](../../../docs/implementation/LOCAL_WORKSPACE_CURRENT.md) before any newly authorized work.
