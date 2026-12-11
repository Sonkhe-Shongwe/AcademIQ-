# EV-0126 | P1 academic backup and sealed restore verified

Expected parent a590de7db754c8a29a8768b9f660e963b744f40e. Owner-pasted output of EV-0125 recovery-006 synthetic WSL batch; seven SOURCE_PIN_OK markers, academic suite 20/20, private_backup 22/22, restore_staging 21/21, EV0125_RECOVERY_BATCH_PASSED 63, final exit 0. Node v22.16.0, SQLite 3.49.1, Linux reported by both P0 regression suites. SQLite experimental warning only. Raw owner log and local files not independently accessed; source pins independently reconciled to published tree:
- src/portable/core/private_backup.cjs: e08b7f14ad8e8b5374c185c82e67e468e16c2904
- src/portable/core/restore_staging.cjs: b21ea90ebe634c2a22b8c4b80f38e83d797ee30b
- tests/portable/academic_backup.test.cjs: a546530b261408249152f0cd5df4be07a52928e0
- tests/portable/private_backup.test.cjs: 85df571e1f59e6f3f7483b468c9f69bd08be286d
- tests/portable/restore_staging.test.cjs: 19deeef937675f0d7d500e853e10a4201fb47a1d
- src/portable/core/sqlite_store.cjs: 11cb59983518af42640e1c303d195ec0a20a1d25
- docs/implementation/A5_REQUEST_SCHEMAS.json: 174369efb65a1a9f9f7856ca37ed7d25c44272aa

## Actual outcomes
Academic backup: every v7 database table matched, deduplicated registered blob and pending stage retained, P0/P1 profiles reject each other's schemas. Scoped revision, duplicate receipt and desired reminder history preserved. New backup preserves archive cancellation while prior backup remains unchanged. Both sealed generations match tables and blob bytes. Missing or tampered blobs, forged manifest/storage key, unmatched reconciled custody, quarantined registry row, newer schema, traversal and incomplete bundle rejected. Child exit before ready leaves unselectable staging; explicit confirmation required; child exit before selection rename retains old generation, after rename selects verified new generation. Selection replay adds no duplicate and leaves both sealed snapshots unchanged; corrupted selected generation fails closed; live source and historical receipt replay unchanged. All 20 passed.
P0 regressions: existing 22 backup tests and 21 restore staging/selection tests passed with zero failures, including abrupt exits, private modes, malformed data, unknown custody, snapshot lease, stale selection, journal gaps and original live-data preservation. Prior EV-0124 42 HTTP and 24 browser, earlier 158 core receipts retained, not rerun or counted as new. No source changes in this receipt. 

## Adjudication
TG05-E04 bounded v7 DB+blob backup/restore staging evidence passed. TG05-E05 sealed selection interruption subset passed, not actual writable activation or migration switch; no cross-epoch reminder reconciliation or target evidence. No broader archive-format interoperability, encryption, native delivery or full TG05 claimed. Existing size, inventory, private POSIX and single-writer limits remain. P1 5/5 (100%) bounded milestones, +0 pp; formal P1 0/3, overall 3/33, P0 3/3, packages 1/11. No new AC/F/TG or A7 acceptance. Next writable portable activation with verified old/new store selection, epoch-safe commands and reminder review, migration interruption and FX-06 supported-target follow-up, then closure adjudication. No additional install, native commitment or P2 progression. R0. Connector-equivalent complete schema, digest, identity, phase/package and 227 reference paths checked; native validator not run.
