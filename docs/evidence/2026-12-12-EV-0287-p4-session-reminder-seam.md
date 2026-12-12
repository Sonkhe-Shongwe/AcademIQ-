# EV-0287 | P4 SESSION reminder real component seam

Parent 11afb6ae26d1fff2a205219c6912252cde192e4a; tree c2fff17cca9c84079ab7cadd5c788c88b74189e4. Live main and authority reconciled, no interrupted operation, owner-local unpublished custody unknown. ADR-024 portable A6 R0 only. No production source change, migration, scope/authority/denominator change, native admission, installation, CI, private transfer, release or A7.

## Actual verification

Reused isolated agent workspace from EV-0286. Direct Git ls-remote failed DNS; exact public ZIP via available download route was inaccessible. Reconstructed additional exact pinned core source by connector reads; one local session_retirement transcription mismatch corrected before tests. Verified all 14 actual core source and two retained test Git blob hashes. Local A5 subset retains exact original limits/envelope and ConfigureReminder, CancelReminder, AcknowledgeReminder and RecordSessionEvent operation schemas, independently byte-verified against connector extraction (SHA256 0b7cc1079836ff141ba4dd9677799943d6d22ffb0547a5e5a5ccf30339f576d4); full contract Git blob 7c2415a2995aa83f135e1a0078a704dffd41d91b. No other operation exercised.

Actual Linux Node v22.16.0, SQLite 3.49.1. New disk-backed SQLite seam runs the real boundary, scoped reminder dispatcher, command, session projection, retirement DDL and port, reminder lifecycle, session event and academic lifecycle ports, planning consistency and actual reminder migration/outbox triggers. Synthetic minimal academic readers, scoped transaction, receipt and domain record wrapper, and synthetic plan rows; actual store, task transaction port, planner and manual placement not run. No claim of v16 application or legacy application profile admission. First seam 10/10 (TAP 886.991806 ms), final combined 33/33 (10 new, 9 retained session command, 14 legacy command) TAP 827.21969 ms, no failures, skips or todos. Syntax passed. Historical EV-0285/0286 counts not added.

Verified committed start and exact version scope, standalone/foreign/malformed target, inactive module/task, fixture opt-in absent denial for all fresh commands, receipt replay after DB reopen, changed-payload idempotency rejection, missing/extra/stale version rollback, revision/acknowledgement observation only, actual completion/reopen suppression without unrelated changes, retirement of command-created rule and pending cancellation of unknown registration, failure at receipt write rolls back command, outbox, workspace and proposal invalidation. Actual invalidation primitive called by fixture record; real AcceptPlan/PlaceSession not executed. Retirement called directly inside fixture transaction, not as planner command. Synthetic DBs and raw TAP retained in agent workspace; no durable backup claimed.

Exact source pins:
- src/portable/core/command_boundary.cjs 5cde9a273f2e689ee1350404b359c0c14c3af408
- src/portable/core/reminder_dispatcher.cjs a999ee4a469683d4acd374d99a935892cc820676
- src/portable/core/session_reminder_projection.cjs 31e8ca50fdd1a8f49f835c9cd27fe1ffb61a8153
- src/portable/core/session_retirement.cjs 2027c76fbd9a4a9cd595514c7dd03844cc870046
- src/portable/core/reminder_command.cjs 7c3b547d3db55b8613803ec126ed9e696e63b9c4
- src/portable/core/reminder_trigger.cjs 4091a6c969dbb337c6909ddeda1438bdd734c25d
- src/portable/core/reminder_targets.cjs 3bcb70375fddc123cec40eafea5e2988ea50130d
- src/portable/core/reminder_outbox.cjs 51e0f900d38b7c73d0ed5105aa7818656e67139b
- src/portable/core/typed_time.cjs e39bba4610463187cd3d4fbee1f81366441eafb2
- src/portable/core/planning_inputs.cjs 477c8e3a26c5994f76bfc70b03f50df7bc554386
- src/portable/core/academic_lifecycle.cjs 821c6de406a9670821f3f345499a7d73e1b15ed8
- src/portable/core/planning_session_events.cjs f44fd7886de244bdbf4e289605c0a5a43c65feb5
- src/portable/core/reminder_lifecycle.cjs 915ecf9666feb217355b72aeeaf737d7b7eb5ab0
- src/portable/core/planning_consistency.cjs 2b01bfc59def0c245834bfaac46ed26b1dcee911
- tests/portable/reminder_command.test.cjs 436a42dc42d462fd9983005c23aead5170b155be
- tests/portable/session_reminder_command.test.cjs 8ba400878af802a2c591a6df5a9ae930dc182c78
- tests/portable/session_reminder_seam.test.cjs fb311827a8e61b8c9bb90997454906ec602e8700

Connector-equivalent complete pinned state schema, canonical SHA256, identity, phase/package and 150 reference entries validated; native validator not run. State digest 3c6fbe48d2ff560bbf425e99aa4529c0b69df08e3448c5a74acdbbc4c7e63503.

## Decisive residual

Full application source acquisition remains the blocker. Recover exact published main archive (owner attachment of public archive if agent download remains blocked); no need for private data or local execution. Verify full tree before composing explicit v16 projection, execute actual dispatcher/receipt/manual/replan/retirement/restart and legacy denial tests, then seal v16 migration/backup/restore and active epoch. No source or formal acceptance change. P4 0/5 and 0/3; overall 12/33 and 4/11 closed; native delivery held.
