# EV-0114 | P1-M03 partial workspace/source slice

Expected parent 4d50c429a9c3f8c4d14ebb1e2ab5ef212bed8bdd. ADR-024 bounded portable A6; no native, production, file ingestion or A7 authority. R0.

## Implemented and independently executed
Add migration 5 for logical academic_source and source_association, with composite workspace foreign keys. Existing migrations 1-4 unchanged. RegisterSource and AssociateSource through existing contract boundary, guarded versions, atomic receipt and event. Link increments both source and module version. Module overview returns active module, programme ID, memberships and paged associated logical sources. Explicitly shared source identity may be linked to multiple modules; unassociated module sees none. Archive retains historical links and blocks active overview/association. No import, document blob, revision or facts admitted; duplicate association is not duplicate document import.

Linux Node 22.16.0 / SQLite 3.49.1, synthetic data; node tests/portable/source_records.test.cjs 17/17, M01 33/33, M02 30/30, P0 store 26/26. 106 executed, zero failures. Exact 1/5/10-module workspace counts; source registration, shared source, private link, paging, durable replay, duplicate link, unknown scope, stale versions, missing receipt rollback, archive, restart, cross-workspace FK, integrity and FK checks. Tested contract projected from adopted twelve operations with canonical SHA-256 14d41bdb5275da43a5dbde8895452c39740f8d00c95fe4f681964694a23fbea9. Exact local Git blob identities matched to candidate:
- src/portable/core/academic_records.cjs: e676492a2df9a372b826a807e55c217c0a85f2fb
- src/portable/core/module_records.cjs: 0f5ab5cc3c9fb1124031b23586eecddeb02c63ec
- src/portable/core/source_records.cjs: 20e07565ea31e54d9164a0ff478fd0e76994400f
- src/portable/core/sqlite_store.cjs: b0173ca5e61ef3565f76ab5aec946048d20a80cd
- src/portable/core/command_boundary.cjs: 5cde9a273f2e689ee1350404b359c0c14c3af408
- src/portable/core/storage_guards.cjs: 3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0
- tests/portable/academic_records.test.cjs: d565c869964c1dce6ae9346db14032d608aeec5d
- tests/portable/module_records.test.cjs: 8626c9a632b2d438d97e4a5712594cd690212ae7
- tests/portable/source_records.test.cjs: 0653a42aea515a791087f536376611872b14d8ea
- tests/portable/sqlite_store.test.cjs: 682284d1dcdd4991766279972173f60a2f010d50
- docs/implementation/A5_REQUEST_SCHEMAS.json: 174369efb65a1a9f9f7856ca37ed7d25c44272aa

P1 remains 2/5 (40%) implemented and verified; M03 partial, no milestone increment. FX-05 duplicate scoped import revision and distinct module facts outstanding. Formal P0 3/3, overall 3/33, packages 1/11 unchanged. No native/actual renderer, owner-local evidence, full TG05 or P1 acceptance. Next: finish M03 without weakening staged file custody and P5 actual ingestion scope. Connector-equivalent schema, canonical digest, identity, phase/package and 211 unique path checks passed; no native validator claim. Synthetic public-safe disclosure only; no cost.
