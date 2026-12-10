# EV-0112 | P1-M01 portable programme and period management

Date: 2026-12-10. Expected parent: c9d439d9a8ec71f786ba777481ea6b22c9d3a96f. Authority: ADR-024 phased independently testable portable A6; P0 bounded closure EV-0110 retained; no native P1, installer, A7, production data or release. No active interruption, no replay of ADR-027; local owner custody unknown. R0, existing runtime, no installs or network in test environment.

## Deliverable and decisions

Adopted programme/academic_period physical catalogue, six mutation operations, request schemas, FX-04 and TG05. Add explicit openAcademicStore with migration 3 to the same portable transactional store; existing openStore and migrations 1/2 stay at P0 v2, reject v3. No native or owner database migration. Stable core-generated opaque IDs, nullable metadata and dates, real Gregorian/zone validation, overlapping periods, scoped reads and bounded pages. Exact workspace and relevant parent/record expected versions required; no rename identity mutation. Archive requires trusted digest including workspace and affected version context plus ordered descendant state and explicit confirmation. Block programme archive while active periods exist; retain archived records. Period archive presently has no module/work/reminder descendants; extend guard before admitting those routes. Event includes before/after records and version; mutation, workspace version, event and receipt atomic; replay returns historical result. No UI or full restore adapter implied.

## Independent execution

Linux disposable POSIX synthetic fixture, Node 22.16.0, built-in experimental SQLite 3.49.1. GitHub unavailable directly from container; manually transferred the three parent source files and existing store test and verified their Git blob IDs exactly. Prepared two new/changed source blobs and new test; read back candidate tree and matched all seven pins below. Executed `node tests/portable/academic_records.test.cjs` using exact six-operation adopted schema projection (canonical SHA-256 6aff98095dc078416976aa32b739fb117394812ace62b5612da854a157781a9d; request-byte and depth limits retained). Initial local transcription omitted maxLength in expectedVersions propertyNames; initial 33/33 result not counted as exact; corrected from pinned schema and independently matched projection digest before final 33/33 rerun. No product test failure. Executed unchanged `node tests/portable/sqlite_store.test.cjs`: 26/26, zero failed, includes both abrupt child exit checks. No other portable or native suite repeated. All fixtures synthetic, temporary isolated DBs cleaned; no owner-local changes.

New suite 33/33, zero failed: P0 v2 route/prefix unchanged; verified backup; create/replay/mismatch; two exact overlapping FX-04 periods and unknown bounds; invalid Gregorian, reversed date, zone and zero year; missing/stale versions, workspace/parent and unknown property refusal; blank label; rename identity; paginated reads; active-descendant archive block, false/stale confirmation refusal; three period archives; programme archive retains all descendants; archived-parent write blocked; omitted receipt rollback; 11 committed events/receipts, before/after history, integrity OK/FK empty; reopen/replay and P0 v3 refusal; direct cross-workspace FK and scoped read denial. Final marker P1_M01_PORTABLE_PASSED 33. P0 regression 26/26 (not new assertions).

Git blob pins:
- src/portable/core/academic_records.cjs: 4dc44a7c8127c7b62a01f99109636797884b5ebb
- src/portable/core/sqlite_store.cjs: 147d52264203db349d0453b191c73b54aaf7dc16
- src/portable/core/command_boundary.cjs: 5cde9a273f2e689ee1350404b359c0c14c3af408
- src/portable/core/storage_guards.cjs: 3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0
- tests/portable/academic_records.test.cjs: d71d9f76d7cb5d1ae1fb281189f5bb6702fad203
- tests/portable/sqlite_store.test.cjs: 682284d1dcdd4991766279972173f60a2f010d50
- docs/implementation/A5_REQUEST_SCHEMAS.json: 174369efb65a1a9f9f7856ca37ed7d25c44272aa

SHA-256 for tested new/changed source and test: academic_records.cjs aa82b86a1fb1b0fb56bf2aa777e76f1296dcea47eabd016210efa9d26344d1a4; sqlite_store.cjs 2b6d0ae9f6163caeaf4d21ffb96fd9cc72aa7f24ba5e6b1a51c5a3e3fc1a981e; academic_records.test.cjs d1d254fcc143bbd5a417a830a2312598927caf096887cd196ddba590889c1845. Source and tests pinned by Git blobs; this receipt cannot embed its containing commit SHA.

## Adjudication and residuals

P1-M01 full stated bounded portable objective implemented and verified: 0/5 to 1/5, both +20 percentage points. P1-C01/FX-04 not closed: module instances, membership and remaining fixture requirements await M02; M03-M05, full P1 checks, product AC/F/TG and release remain unearned. P0 9/9 and 3/3 unchanged; total original checks 3/33 (9.1%), packages 1/11. No native schema update, production runtime selection, actual UI, P1 v3 backup/restore activation, representative load, full TG05 or ordinary-user acceptance. Existing P0 restore wrappers use v2 and must not be pointed at P1 v3. Existing single-writer migration/backup contract retained; concurrency and full interruption proofs for new academic schema remain TG05 debt. Connector-equivalent complete state schema, canonical digest, identity, phase/package and reference checks performed; native validator/current owner-local hooks unverified. Disclosure review: public-safe synthetic code and evidence only.

Next P1-M02 portable module instance and membership management under ADR-024, including same-programme composite scope, repeated codes, one home/additional memberships, rename stability and archive impact. No new owner-local action.
