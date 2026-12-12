# EV-0281 | P4 portable reminder worker integration candidate

Parent ae7cee0a0d2f5c808d9cfe178bc26aa9f078b3f4; tree c25559b3887cf6154b6789513ce499ef4b2b6b3a. Live main and pinned governance recovered; complete state schema, digest, identity, active phase/package and 134 reference entries validated by connector-equivalent native-validator checks. No interrupted operation in published state. Recovered unpublished synthetic worker source, tests and verification log from prior agent-local attempt; owner-local unpublished work remains unknown. No replay of consumed authority. ADR-024 portable only.

## Product changes and verification

Trusted fixed-store worker exposes bounded workspace-scoped keyset scan (max 100), immutable operation/trigger/target-version projections, issue/record/recover under a store lease. Issuance returns the pinned trigger and version after commit. Explicit v15 store adds worker factory guarded by workspace, closed/busy state, and existing command/snapshot lease; older profiles have no capability. No changed migration, renderer operation, scheduler, native call or active-restore path. Caller still must establish previous worker quiescence and external operation finality; no cross-process lease claim.

Recovered prior run: 15/15. Fresh actual Linux UID 0 Node v22.16.0 SQLite 3.49.1 run: 15/15 TAP, 0 failed/skipped, 172.837717 ms total (not owner hardware), 11 existing reconciliation cases rerun and 4 new worker checks (bounded scope scan, issued trigger/version, lease denial and release, recovery/cancellation fence). Actual SQLite with minimal synthetic projection and byte-exact existing outbox migration; worker lease is a fixture double, not actual application store. Syntax checks passed for both component files and the new full-store test. Local Git blob hashes independently matched connector blobs:
- src/portable/core/reminder_reconciliation.cjs 561ce29afa73b358a3c469c0b85a0e1e51cf0f45
- src/portable/core/reminder_worker.cjs 585dac5d996786379e896fc72512044c871048cb
- tests/portable/reminder_worker.test.cjs 34fcd3af28ccf1ce71983a8224786d4af1d4421d
- tests/portable/reminder_worker_full_store.test.cjs 47c98cdba7af9504c353fb5f0ce95a970395ed7a
- src/portable/core/sqlite_store.cjs 184b33d985a55f5d195e84c0d4a326197c1c017c (connector source edit from exact EV-0279 store blob f7ebc125317ee1ca705dfa60f0aba5d4845cc1c0; not locally executed).
Unchanged reconciliation test 217dd9f922ccc7eadd901e2628a882f72c851dc6, outbox 51e0f900d38b7c73d0ed5105aa7818656e67139b. Prior full-store and regression counts retained only at their original pins.

## Full-store preflight and remaining work

Five actual full-store tests authored using real v15 command dispatcher and store: workspace/profile guard, issued trigger/version, restart lost-cancel repeated receipt, stale schedule compensation, real transaction/snapshot/close lease. Syntax pass; execution stopped at MODULE_NOT_FOUND for sqlite_store.cjs before any case assertion. Local agent has partial source only; current GitHub DNS lookup returned no addresses; prior full archive unavailable in this session. No product failure inferred, no 5/5 or full-store pass claimed. Source acquisition is the decisive blocker. Recover exact public published archive and verify tree before running the five cases, existing affected full-store suites and legacy regressions. No blind repeated preflight, no CI or new installs. Raw synthetic logs and partial source retained in agent workspace; no durable backup claim.

P4-M01/M02 0/5 implemented/verified milestone credit, 0/3 formal; 12/33 overall, 4/11 closed unchanged. Session preservation, active restore epoch, external finality, production controller/UI and native FX-14 remain open/held. R0; no owner-local execution, private transfer, installation, paid service, deployment, release or A7.
