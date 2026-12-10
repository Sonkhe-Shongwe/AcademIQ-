# EV-0113 | Reconciled P1-M02 module management and membership

Expected parent: 55e2fb452711bac9df2807bdf3e75e90db952522. Previous turn prepared candidate tree 9a7f1dafd1f138810d2134655f84c52add3ae66a but did not publish. Live main remained at parent; exact staged five changed blobs recovered and matched to disposable local source; three unchanged executable dependencies/test files also matched. Owner-local custody unknown; no native operations or installer replay. ADR-024 portable A6, R0.

## Implementation and verification
Add immutable migration 4 for module_instance and module_period; scoped composite FKs and unique partial home index, exactly one home enforced by core for active modules. Core-generated stable IDs, repeated codes, optional metadata, real date validation, explicit membership including year period plus semesters; no inferred membership. Membership edit requires old and new period versions, workspace and programme and module versions. Reviewed archive retains membership/history, excludes active projections and prevents parent/period archive with active module. No module-dependent tasks/reminder implementation yet. P0 migrations 1/2 and P1 migration 3 unchanged; v3 upgrade backed up; native P0 remains v2.

Actual reconciliation rerun in Linux Node 22.16.0 / SQLite 3.49.1, synthetic data, no install: node tests/portable/module_records.test.cjs 30/30, node tests/portable/academic_records.test.cjs 33/33, node tests/portable/sqlite_store.test.cjs 26/26, zero failures. This repeats the prior reported results to recover evidence for unpublished work, not new assertions. Adopted ten-operation schema projection with byte/depth ceilings matched canonical SHA-256 20e1fc3d274f4e5ab1797333e1366ce89c67d7bba91eafdc0c59eb6555acf1cc. Original request schema retained. The two overlapping FX-04 periods, repeated CS101, distinct IDs, one home and two links, rename, year module in three period views, replay, stale versions, cross-scope, duplicate home, rollback, archive, v3 migration and restart passed. SQL integrity ok and FK check empty. P0 abrupt exit tests pass. Exact pins:
- src/portable/core/academic_records.cjs: 1ba17387173010f876dad5a8d9d4e1d9f42af019
- src/portable/core/module_records.cjs: 0f5ab5cc3c9fb1124031b23586eecddeb02c63ec
- src/portable/core/sqlite_store.cjs: e3828a1ddb6dccad19cd670472ca250b336a311a
- src/portable/core/command_boundary.cjs: 5cde9a273f2e689ee1350404b359c0c14c3af408
- src/portable/core/storage_guards.cjs: 3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0
- tests/portable/academic_records.test.cjs: 4aa6105aa6af8c76eb79f6767db858aaea42fd08
- tests/portable/module_records.test.cjs: b8d18c75d076e947f0cfbeb1e140b5bdcd9f4ff4
- tests/portable/sqlite_store.test.cjs: 682284d1dcdd4991766279972173f60a2f010d50
- docs/implementation/A5_REQUEST_SCHEMAS.json: 174369efb65a1a9f9f7856ca37ed7d25c44272aa

P1 1/5 to 2/5 (+20 pp implemented and verified). FX-04 portable predicate evidence, formal P1 checks 0/3 pending package adjudication. Overall 3/33, P0 9/9, 1/11 packages closed. No native P1, UI, full TG05, actual document ingestion, P1 restore or production acceptance. M03 next; preserve P5 import/custody boundary. Connector equivalent schema, digest, identity, phase/package and 210 unique path checks passed; no owner-local validator claim. Public-safe synthetic disclosure only. No dependencies or expenditure.
