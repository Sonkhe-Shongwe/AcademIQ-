# EV-0278 | P4-M01 exact contract and consolidated verification readiness

Parent 07447af1550b4925634faed3bbc926e52ee7100e. Live public repository identity/main confirmed; pinned governance and connector-equivalent schema/digest/phase/package and 128 referenced path entries checked. No interrupted operation; owner-local unpublished custody unknown. ADR-024 portable only; no authority or denominator change.

## Executed
Recovered the complete 110349-byte adopted A5_REQUEST_SCHEMAS.json from connector content using compact lossless reconstruction. Local git hash-object 7c2415a2995aa83f135e1a0078a704dffd41d91b matches canonical full file exactly; replaces local subset, no tracked schema change. Linux Node v22.16.0, real command_boundary and built-in SQLite. Dispatcher suite 10/10 on whole contract, TAP 249.965355 ms, then seven affected suites together: 91/91, zero failed/skipped, TAP 553.778785 ms. Breakdown trigger 20, command 14, lifecycle 16, task 11, assessment 12, module 8, dispatcher 10. These are reruns, not 101 distinct cases; previous subset limitation resolved, synthetic academic/transaction/event/receipt doubles still present as documented in each suite. No full application or disk-backed store acceptance inferred. Local source/test/contract hashes independently compared with parent tree, 24 exact matches:

- src/portable/core/assessment_records.cjs f60d328a37b42a2de69d211d58a83713048710f2
- src/portable/core/assessment_review.cjs c299ae7f5937d9039bb3f3094ed0cfa19ad9cf03
- src/portable/core/command_boundary.cjs 5cde9a273f2e689ee1350404b359c0c14c3af408
- src/portable/core/module_records.cjs fa0aa5b9eeae2f4eba791b097a72c5e0d010dbcc
- src/portable/core/module_reminder_archive.cjs e94189aa79379fb5605816ef7921d13d7f5e8e94
- src/portable/core/personal_target.cjs c768eec8fbf3e796eacc97369d167da9afca90bd
- src/portable/core/reminder_command.cjs 2ebb1daf6288dee9ed0c6faa45220ad60d89aee7
- src/portable/core/reminder_dispatcher.cjs a999ee4a469683d4acd374d99a935892cc820676
- src/portable/core/reminder_lifecycle.cjs 193a931a9a3d0b0cd483160324f80be5424d0257
- src/portable/core/reminder_outbox.cjs 51e0f900d38b7c73d0ed5105aa7818656e67139b
- src/portable/core/reminder_targets.cjs 3bcb70375fddc123cec40eafea5e2988ea50130d
- src/portable/core/reminder_trigger.cjs 3b7fbbed5c01c0aa99aa0ebda5f7e6b5647ec51a
- src/portable/core/task_dependency.cjs 7ed49498e98ed0fa46a443e4491b78fe3bfb8ffb
- src/portable/core/task_management.cjs 0900e87801918b7765697233c79c5f27d07bc509
- src/portable/core/task_transactions.cjs 93bc41e2b0b3b64502f350f847ac39328ca83439
- src/portable/core/typed_time.cjs e39bba4610463187cd3d4fbee1f81366441eafb2
- tests/portable/assessment_reminder_integration.test.cjs cb5f92b6aa61c9914a79bda0270c6b22840f14d2
- tests/portable/module_reminder_archive.test.cjs 115b1684e98e2a2d619135fe82d9c4b7b951d185
- tests/portable/reminder_command.test.cjs 436a42dc42d462fd9983005c23aead5170b155be
- tests/portable/reminder_dispatcher.test.cjs 041662546a16e4b9d3e929f4a7ccd336e0e0ce42
- tests/portable/reminder_lifecycle.test.cjs 7a7ea98d93b7bdaa0ae6f7a5d2662b78f143a09c
- tests/portable/reminder_trigger.test.cjs b440b7a4cb4cd11c495706d3090c849b4a799254
- tests/portable/task_reminder_integration.test.cjs 39b19fc237b765442a1d4adb9ed12785cdbd4b6f
- docs/implementation/A5_REQUEST_SCHEMAS.json 7c2415a2995aa83f135e1a0078a704dffd41d91b

## Authored full-store verification
New tests/portable/reminder_full_store.test.cjs, exact local/connector blob 4ab77bf2d99b7460fc5b28f8878108efc1499e8c. Syntax check passed, 16 named fail-fast cases authored against actual openReminderStore/openWorkloadStore, explicit P4 registry/scope reader, adopted contract, actual SQLite DB, transaction, receipt and event, no test doubles. Synthetic data; ignored local fixture directory; no native adapter. Fresh migration 15, three target scopes, persistent configure/cancel/ack receipts and replays, missing/stale/extra scope, held session/snooze, missing atomic receipt rollback of reminder and task mutation, task/dependency revisions, assessment review/correction/personal target/submission/reopen/withdrawal, module review/archive/restore, sealed backup/restart/integrity and actual legacy profile. Fixed future synthetic dates 2099, no wall-clock latency assertions. Retain existing EV-0269 eleven sealed-upgrade/storage/legacy tests unchanged. Combined 27 authored full-store checks, zero executed. New test harness is not yet runtime-proven; no new production source, controller, UI, migration or native activation.

## Decisive blocker and recovery
Agent runtime direct Git clone/ls-remote failed DNS (Could not resolve host: github.com); public raw file retrieval also unavailable. Connector reads individual canonical files but complete dependency closure not available in the runtime (only exact 24 pinned fixture files). Actual full-store preflight returned MODULE_NOT_FOUND for src/portable/core/sqlite_store.cjs before fixture construction or test assertions. This is a source acquisition blocker, not product failure or pass. No blind retry; no CI/hosted runner, new installation, paid service or private data transfer. Recover exact tracked source from the published public commit archive (not a private working tree or .academiq-local); verify relevant blob pins and safe extraction, then execute both full-store suites. Owner can supply the GitHub public commit ZIP as one transfer instead of running repeated local tests. If owner chooses actual local execution, existing Administrator PowerShell/non-root POSIX companion and permanent ignored workspace policy apply; no new setup. Raw agent fixture logs retained locally at /mnt/data/academiq-ev0278 (exact-contract.log, affected-fixture-regression.log, full-store-preflight.log); not claimed backed up.

## Next
Recover exact public source dependency closure and run node tests/portable/reminder_store.test.cjs followed by node tests/portable/reminder_full_store.test.cjs, stopping on first decisive failure and preserving evidence. Actual receipt/restart/backup/legacy integration remains open. Session FK/deletion and active restore epoch held, M02 uncertainty fence before adapter, native FX-14 held. P4 0/5 implemented, 0/5 verified, 0/3 formal; overall 12/33, 4/11 closed. R0; no installs, CI, private transfer, native expansion, release or A7.
