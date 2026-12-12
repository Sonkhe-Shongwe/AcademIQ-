# EV-0269 | P4-M01 explicit v15 storage and sealed recovery candidate

Expected parent 6fd665d25454ad1f9e6de47de5285c5584d8eeed; ADR-024 portable only. EV-0268 document audit reconciled; P3 closed; no owner-local operation pending, unpublished owner work unknown. Audit v14 store, private backup, sealed upgrade, restore staging, active controller and existing reminder target/task rules. Existing restore reconcile deliberately raises generation above a historical cross-store high-water mark, so historical generation gaps are valid. Do not silently demand historical contiguity or weaken the new generation trigger. Active v15 selection remains excluded until dedicated epoch-fence design and verification; no copying v14 active controller blindly.

## Source
- Explicit opt-in openReminderStore, migration list v1–v15. Original fourteen migration definitions/prefix independently matched byte-for-byte; existing profile wrappers and migration/ledger checks preserved. Existing nonempty earlier store rejected for direct v15 open; sealed copy required.
- Explicit v15 private backup, closed snapshot guard, inventory, validation and staged restore/validation; no live selection/controller admission.
- Explicit v14->v15 sealed upgrade route uses existing copied bundle and receipt path; bounded pre-migration lineage validator checks scoped task-only rule/intent identities, deterministic occurrence, valid latest enabled/desired state and trigger, historical monotonic generations (gaps allowed), target-version upper bound, no native reference, rule/intent caps 1000/10000. These caps and explicit storage-only profile are implementation decisions under adopted contract; no acceptance criteria change. Invalid legacy lineage fails closed, old bundle untouched.
- Existing admitted task follow-up mutation can write queue via transaction trigger only in trusted explicit v15 test storage; no new target/command admission, notification dispatch or acknowledgement assertion. Candidate does not yet reconcile other target types or store epochs. No native/API selection, installer or production activation.

## Verification
Six changed/new JS files syntax parsed using connector V8. Fourteen isolated lineage checks using exact staged lineage source and SQL-query/hash test doubles: empty, legitimate gap, disabled/cancelled, mismatched occurrence, orphan, missing intent, cross-workspace, future target version, terminal enabled, wrong trigger, repeated generation, native ref, malformed policy, resource bound. 14/14 passed. Not actual Node/SQLite execution for this batch; EV-0267 earlier actual isolated SQLite 13/13 retained. Eleven full-store tests authored: immutable fourteen prefix, direct-upgrade refusal, legacy gap/invalid occurrence, sealed upgrade/original proof, exact legacy rows/receipts/latest backfill, sealed restore and older-profile rejection, existing command atomic queue and replay, stale rollback, missing receipt rollback, cancellation/restart/sealed backup, new targets denied. Actual full-store tests not executed here. Prior immutable sealed generations are read-only in test; older-profile rejection exercises a private copy.

Changed blobs:
- src/portable/core/assessment_upgrade.cjs: e598398de8ab46fd44791c3bea6eafb6e334d3e4
- src/portable/core/private_backup.cjs: 30309d3b244bd0aefb0feb5d64e68eb2696fb4b4
- src/portable/core/reminder_lineage.cjs: fe2e4f21da77c8f4f839ca11df61486e30815165
- src/portable/core/restore_staging.cjs: f2e43f13f7013749ba448f5a450261668bfc199b
- src/portable/core/sqlite_store.cjs: a35e1b33332ebd72c34cbb1037c6a30b8cb8a4ef
- tests/portable/reminder_store.test.cjs: 2f5775c83c20f08025e15340e024342f59a867f3

## Residual and next
Complete trusted v15 target-union migration and command integration, including scoped assessment/session/custom targets, date precision, generated session deletion/obsolete reminder conflict, task/assessment/session/archive lifecycle, and explicit restore epoch handling. Existing controller's generation jump must be mediated by dedicated trusted restore path, not simply bypassed. M02 durable dispatch fence and uncertain cancellation still required. Then batch actual full-store and affected regression evidence; don't replay unchanged P3 tests without affected dependency. P4-M01 in progress, 0/5 verified, 0/3 formal, 12/33 overall, 4/11 closed, no new milestone or full-gate credit. Parent connector-equivalent validation 100 refs. R0, no CI, installation, native expansion, production data, private transfer, paid service, release/A7. No owner execution pending yet.
