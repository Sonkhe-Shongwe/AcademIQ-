# EV-0040 | P0 SQLite schema and private-directory hardening

Date 2026-12-10. Expected parent e0362785190e6f1d999ed800cf967af1de7e6145. ADR-024 phased portable scope. Same existing Node 22.16.0 / built-in experimental SQLite 3.49.1 Linux runtime and rights preflight as EV-0039, no new dependency, installation, native selection, private transfer or expenditure.

## Implementation

[Storage guards](../../src/portable/core/storage_guards.cjs) derive expected SQLite schema from the immutable migration list in an in-memory database and compare actual sorted schema type/name/table/SQL rows at startup, backup validation and within each migration transaction. Unexpected columns, tables, indexes and triggers fail closed even with valid ledger checksums. No old migrations changed.

The trusted POSIX database path now requires an absolute canonical path in a non-symlinked, current-UID-owned directory with no group/other permission bits. It rejects nonregular files, symlinks including dangling ones, multiply linked files, other-owner files and group/other-writable database and SQLite sidecar files before opening; new database and verified migration snapshot use 0600. Existing regular files need not be 0600 if enclosed by the private directory; no native ACL claim. Windows and other runtimes without getuid fail closed rather than infer privacy. This is a portable development choice, not a final Windows storage design.

## Actual tests

[Raw results and exact SHA-256 pins](2026-12-10-EV-0040-storage-guards-results.json). New suite 20/20 on Linux with synthetic temporary fixtures. Tests exercise path traversal spelling, unsafe directory, directory alias, database and sidecar symlinks, hard links, group-write mode, unexpected schema changes, private v1 backup and a real competing process holding a SQLite write reservation. Lock conflict preserves the v1 ledger and schema version; retry after lock release upgrades successfully. Old SQLite suite 26/26 rerun using the unchanged test file and the previously reconstructed exact dispatcher function (not the entire real wire boundary). The old conflicting-index rollback case now fails earlier during schema preflight; its original actual DDL rollback evidence stays in EV-0039, not claimed as freshly executed in this batch. Original 51 boundary assertions remain verified at EV-0039; boundary code unchanged, not rerun for this batch.

## Limitations and continuation

POSIX metadata checks are not a sandbox, encryption, Windows ACL validation or protection against concurrent same-UID tampering/path races. Schema comparison does not authenticate row contents. Competing writer test is one bounded contention scenario, not exhaustive multiprocess migration testing or crash/power-loss proof. Full file custody staging/receipt promotion, backup manifests, restore switch, response DTO and actual adopted request-boundary-to-store integration remain pending. No owner-local custody or native validator verification. Direct Git network unavailable; use connector.

77 -> 97 distinct verified P0 source assertion instances (+20, +26.0% relative), 46/46 executed this batch. No full delivery/AC/F/TG acceptance credit. A2 isolated feasibility 194/194 unchanged; A5 documentary checks 70/70 unchanged; P0 0/3, delivery 0/33, AC 0/12, F 0/4, TG 0/8. R0. Next: A6 P0: implement closed success response DTO validation and actual adopted request-boundary-to-SQLite integration tests, then durable private file custody/recovery and verified backup manifests. Preserve existing schema and rights prerequisites, native/A7/release holds; no routine owner action.
