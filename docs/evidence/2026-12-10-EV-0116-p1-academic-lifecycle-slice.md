# EV-0116 | P1-M04 partial academic lifecycle slice

Expected parent 928b3f3dc1712354704dab5dcce01cfc1bf3a411. ADR-024 portable scope; R0; no owner-local, native, production or release operations. Recovered exact disposable Linux workspace executable parent pins. No schema migration or dependency change.

## Delivered
Implement adopted RestoreAcademicRecord for programme, period and module in existing dispatcher, transaction, version, receipt and event boundary. Explicit confirmation, exact affected versions (workspace, record, programme and all module periods), scoped identity, archived-only compare-and-set and active ancestor requirement. Restore order is explicit: programme, every required period, then module; no cascade or new identity. Bounded entity-specific historical event projection; it is not a complete related-source event timeline. Trusted moduleActivity eligibility checks archived module, parent and all memberships. Existing active module/source/revision/candidate projections reject archived scope. History and all relationship/source/candidate rows retained unchanged. No actual task/reminder engine or native side effect; activity policy alone does not prove FX-06 completed-work and pending-reminder suppression/review.

## Executed verification
Linux Node 22.16.0 / SQLite 3.49.1, synthetic data, no install. node tests/portable/academic_lifecycle.test.cjs 17/17; M01 33/33, M02 30/30, source_records 17/17, revision_records 19/19, sqlite_store 26/26. 142 checks executed; 125 regressions, zero failures. Tested active restore rejection, parent archive guards, inactive projections, archive/history pagination, archived hierarchy, restart, ancestor ordering, explicit confirmation and typed scope, programme and period restoration, stale/missing expected versions, missing receipt rollback, exact stable module and related records including actual reconciled synthetic document revision and fixture candidate rows, immutable lifecycle events, replay/mismatch after restart, cross-workspace rejection and integrity/FK checks. SQL fixture candidates are not extracted or confirmed facts. Adopted 13-operation request projection canonical SHA-256 0a4a12d509f03051677a0e950e7caf9f73878fed0b7ea619fc339823e46be719. Exact Git pins:
- src/portable/core/academic_records.cjs: 3a315ff3e5b80c4c8f01d47ab248e85023994ea7
- src/portable/core/academic_lifecycle.cjs: 821c6de406a9670821f3f345499a7d73e1b15ed8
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
- tests/portable/academic_lifecycle.test.cjs: 0f6537bf07901a365d27dbbced142c8d81db8ccc
- tests/portable/sqlite_store.test.cjs: 682284d1dcdd4991766279972173f60a2f010d50
- docs/implementation/A5_REQUEST_SCHEMAS.json: 174369efb65a1a9f9f7856ca37ed7d25c44272aa (canonical projection tested)

## Disposition
M04 partial: actual completed-task history and pending work/reminder intent suppression/review remain outstanding; task/reminder engines not yet implemented. No fake scheduler or FX-06 acceptance. Continue with strictly necessary adopted portable lifecycle dependencies; no P2/P4 progress credit. P1 3/5 (60%) unchanged, P0 9/9, formal 3/33, packages 1/11. Full FX-06 keyboard journey, P1 backup/restore, TG05, native and P5 obligations retained. Connector-equivalent complete schema, digest, identity, phase/package, 213 unique reference paths checked; native validator not claimed. Public-safe synthetic data only, R0.
