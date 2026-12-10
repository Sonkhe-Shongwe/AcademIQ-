# Native P0 store foundation

Trusted core-only first Rust slice under ADR-026. It imports byte-identical portable migration SQL and ledger digests, initializes an empty synthetic database atomically, verifies current schema, ledger and integrity, rejects unknown versions/drift, and enforces foreign keys. It deliberately refuses v1 upgrade until verified backup is implemented. No file-opening interface, Windows ACL, renderer binding, durable command adapter, restore activation or P1 domain tables yet.

Exact candidates: rusqlite 0.43.0 with bundled SQLite, libsqlite3-sys 0.40.0 (SQLite 3.54.1 declared upstream), SHA-256 via sha2 0.11.3 already present in the prior native lock. Default optional rusqlite features disabled. Exact registry artifacts and selected transitive rights/build scripts must be reconciled before first compile. Existing Tauri executable, lock, cache and evidence are preserved. Local preparation uses the stable .academiq-local/p0-native/store subdirectory and existing parent Cargo cache; no second active project or TEMP workspace. Ten Rust tests authored, not yet executed. SQL projection checks are separate evidence, not Rust verification.

Run tracked research/probes/p0_native/prepare_store.py from verified primary clone to stage exact source and prepare dependency review only. Then review store-dependency-review.zip before offline locked compilation. Do not run against real data.

EV-0060: exact Windows dependency review reconciled. Run tracked `research/probes/p0_native/test_store.py` after synchronization and state validation. No further fetch or resolution; numbered logs in permanent workspace. Ten Rust tests pending.

EV-0061: Windows schema tests passed 10/10. Added fixed-scope synthetic transaction module, receipt replay and version CAS, atomic event/receipt, rollback injection and disk reopen tests. Nine new tests pending. Updated runner stages known source transition and creates a numbered fixture inside permanent workspace. No new dependency graph, v1 upgrade, Windows ACL or desktop integration yet.

EV-0062: Windows schema+transaction suite passed 19/19. Added synthetic-only backup-protected v1->v2 upgrade, unique retained snapshot, equality/integrity checks, transactional rollback and competing writer guard. Nine new tests pending; unchanged dependencies. General prepare_schema still refuses v1; actual Windows ACL, production migration and live restore activation remain pending.

EV-0063: full synthetic schema/transaction/migration suite 28/28 passed on Windows. Integrated desktop candidate now consumes this exact store. No production recovery or private-storage acceptance yet.

EV-0065: two test-only abrupt child exit tests prepared, before and after commit, with parent reopen/retry and bounded child wait. Import warning corrected in source. Expect 30 tests, Windows execution pending; previous 28 verified. No power loss or native file custody claim.
