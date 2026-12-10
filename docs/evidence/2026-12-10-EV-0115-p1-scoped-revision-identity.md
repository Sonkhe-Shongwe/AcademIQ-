# EV-0115 | P1-M03 scoped revision identity and module isolation

Expected parent b8ed1633a514f977952c6eae0bfa2fe0686f82c7. ADR-024 bounded portable A6; no native, production data, renderer import, extraction or A7 authority. R0. Recovered retained disposable Linux test workspace; parent executable Git blob IDs matched. Direct Git network unavailable in runner; connector used for Git publication. No owner-local access or migration.

## Delivered and verified
Immutable migration 6 adds adopted document_blob, source_revision and early source_anchor/evidence_link/extraction_job/fact_candidate relational dependencies for FX-05. Previous 1-5 migrations unchanged; verified v5 snapshot and retained source. Concrete schema refinement: source_revision explicitly includes module_id, composite FK to source_association and same-module previous revision, unique root/successor, because scope in import_key alone does not enforce database isolation. Nullable blob preserved for future manual source route; only DOCUMENT registration admitted. No extraction/candidate writer or actual anchor creation service. Test-only synthetic SQL rows demonstrate the adopted relational candidate/evidence/job scope and actual paginated projection. Same-module job/evidence semantic matching and typed review/worker validation remain P5 obligations.

Trusted openRevisionRegistry re-observes already reconciled existing file custody; no raw renderer bytes/paths, no unverified hash assertion, no second import route. Bind observed length/hash/key to exact workspace custody manifest digest in DB; retain version checks, receipt and event transaction. Same command exact replay returns historical result; different payload rejected. New command, same source/module/hash/effective-date reuses existing revision; shared source other module gets distinct revision sharing physical blob. Changed content appends scoped lineage. Application/octet-stream is placeholder media type for permitted synthetic bytes, not verified document media classification. No renderer handle or production import authorization. Missing file blocks new registration; availability checks and reconciliation for previously registered blobs, full backup/restore and concurrent custody risks remain open. Single-writer POSIX scope.

## Executed evidence
Linux Node 22.16.0 / SQLite 3.49.1, synthetic bytes, existing dependency-free Node runtime; no installs. Final exact candidate: node tests/portable/revision_records.test.cjs 19/19; node tests/portable/academic_records.test.cjs 33/33; module_records 30/30; source_records 17/17; sqlite_store 26/26. 125 executed, zero failures; 106 regression, not new assertions. New suite verified v5 backup, unreconciled receipt refusal, actual private promotion, historical replay/mismatch, identical bytes new custody operation dedup, shared source separate module revision/same blob, unauthorized scope, new revision and lineage, Gregorian/version checks, renderer route denied, omitted receipt rollback, forged custody rejection, distinct fixture candidate values (10/20), cross-module FK job/evidence/candidate and lineage refusals, restart, missing blob refusal and integrity/FK checks. Original FX-05 1/5/10 workspace and shared logical link tests rerun. Twelve-operation adopted request projection canonical SHA-256 14d41bdb5275da43a5dbde8895452c39740f8d00c95fe4f681964694a23fbea9; internal trusted registration not in renderer allowlist. Exact tested source/test pins matched to candidate:
- src/portable/core/academic_records.cjs: b30cc0d3a34ae85ed1c81cee5166fa8aac9f27b8
- src/portable/core/module_records.cjs: 0f5ab5cc3c9fb1124031b23586eecddeb02c63ec
- src/portable/core/source_records.cjs: 20e07565ea31e54d9164a0ff478fd0e76994400f
- src/portable/core/revision_records.cjs: 5087ec2a891e9f482a9dbdd01347cd0b96e6c720
- src/portable/core/file_custody.cjs: dc5879b4c0ecde9390638ce644cc1cbdb9542351
- src/portable/core/sqlite_store.cjs: b8f3cd739993b384a049cf5bdad48773825afe9c
- src/portable/core/command_boundary.cjs: 5cde9a273f2e689ee1350404b359c0c14c3af408
- src/portable/core/storage_guards.cjs: 3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0
- tests/portable/academic_records.test.cjs: ba6706eddd494ff455ce3e7d7acf2d75cf278b0f
- tests/portable/module_records.test.cjs: 55ad5baa778ceb275dc59d1bb09b46201700daee
- tests/portable/source_records.test.cjs: 871e9823e34eb05d3e1216fe517c123bb97785c8
- tests/portable/revision_records.test.cjs: 82d5989bc4a9fdcbf526b84ec110858643775689
- tests/portable/sqlite_store.test.cjs: 682284d1dcdd4991766279972173f60a2f010d50
- docs/implementation/A5_REQUEST_SCHEMAS.json: 174369efb65a1a9f9f7856ca37ed7d25c44272aa (canonical projection tested)

## Disposition
P1-M03 bounded portable milestone verified (FX-05 predicates with trusted synthetic registration and fixture candidate facts). P1 2/5 to 3/5 (+20 pp implemented and verified). Formal P1-C01/C02/C03 unearned pending package adjudication; no P5 milestone credit. P0 9/9, 3/3; total formal 3/33, 1/11 packages closed. Not native P1, UI, full TG05, extraction, actual renderer import, or P1 complete backup/restore. Next M04 archive/restore and historical continuity; retain FX-06 and real work/reminder obligations. Connector-equivalent complete schema, canonical digest, identity, phase/package and 212 unique reference path checks passed; native owner-local validator not claimed. Public-safe synthetic disclosure only; R0.
