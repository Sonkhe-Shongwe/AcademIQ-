# EV-0119 | P1-M05 expanded workspace controls (partial)

Expected parent ec935e262e42364bfab5dfb167fa998062daf998. ADR-024 portable synthetic scope only, R0. Exact parent executable pins recovered in disposable Linux runner. No installation, owner-local, production data, native or release operations. No migration or contract change. Direct Git DNS unavailable; connector used for exact publication.

## Delivered
Extract trusted HTML view module, add closed workspace-scoped read projection for programme periods/modules and module tasks/rules/sources; no arbitrary table names or renderer storage API. Page reads use 20-record cursor windows and explicit more/first/next indicators, no truncated total counts. Membership selection is fail-closed at 100 active periods rather than silently losing selections (99 supported by this form). Programme/period editing and reviewed archive/restore, ancestor guards, module dates/credits-in-thousandths/scope metadata and membership editing, associated logical source revision display and module-scoped unconfirmed candidate display. Actual task creation/completion, historical task events and reminder generations, explicit UTC follow-up review; no native notifications. Restored disabled rule remains unchecked until explicit enable. Signed/version-bound forms, existing request/command/store validation and restrictive loopback policy retained. UI remains synthetic-only, unauthenticated against another local process, no production use. No actual renderer import or candidate confirmation. Source revision/candidate active views require active module; archived source association and task/reminder histories retained. Existing P2/P4 archive limits and scope retained.

## Executed verification
Linux Node 22.16.0 / SQLite 3.49.1, Python standard library, synthetic fixtures. Final python tests/portable/workspace_http.py 42/42 (19 retained + 23 new); seven affected core suites: M01 33, M02 30, source 17, revision 19, academic lifecycle 17, work lifecycle 16, P0 store 26 = 158/158. Total final batch 200/200. New integration assertions include edit identity, metadata, membership removal and cross-programme refusal, programme/period archive and ancestor-first restore, task completion, actual desired reminder generation cancellation and explicit review across restart, wrong task/source scope, trusted revision fixture duplicate registration and shared physical blob/distinct scoped revisions and synthetic candidate values, exact 1/5/10 module counts, 21 split across 20+1, final SQLite integrity/FKs and receipt/event relation. First expanded run 41/42: test incorrectly required every receipt to have a new event even for idempotent duplicate revision reuse (fixture-1). Corrected assertion to require exactly that intentional receipt-only case and no unmatched events; final 42/42. No data integrity failure indicated. Additional view correction: separate create vs review reminder fields, keep disabled rule unchecked; final HTTP rerun 42/42. Adopted 16-operation schema projection SHA-256 2c073517f65e53eb479d217857d3ee60b8e021496dded50d9340ba399ab1266d. Browser suite expanded for real keyboard navigation, metadata, membership, work/history and reminder review, syntax checked only. Existing EV-0118 administrator denial before first navigation remains; zero browser assertions earned, no retry or policy bypass. Windows-only portable run cannot satisfy POSIX custody guard. Existing permitted POSIX browser route required, no installation authorized. Actual rendering and focus unverified. Exact local tested pins (browser script syntax only):
- src/portable/core/academic_records.cjs: 7951d0d260a9b95b2ccd2dcb4704eca740a60ac1
- src/portable/core/workspace_reads.cjs: f57c603076fdf94b62a8c88a4a11c5fd769c999f
- src/portable/workspace/server.cjs: ac2976eceea140f1c7ca219208e3a1e834c33299
- src/portable/workspace/views.cjs: 04a881008b8abe132c7bef060251860b87550a28
- tests/portable/workspace_http.py: a82d54770684ea0be18259ab798b358bf2158ab9
- tests/portable/workspace_fixture.cjs: 173353133be1919800ae073bb658e3bf7b0aa553
- tests/portable/workspace_browser.py: aaa43286fa99b3784d3302efc1af7917e848dcc3 (unexecuted browser; syntax checked)
- src/portable/core/academic_lifecycle.cjs: 821c6de406a9670821f3f345499a7d73e1b15ed8
- src/portable/core/module_records.cjs: fa0aa5b9eeae2f4eba791b097a72c5e0d010dbcc
- src/portable/core/source_records.cjs: 20e07565ea31e54d9164a0ff478fd0e76994400f
- src/portable/core/revision_records.cjs: 5087ec2a891e9f482a9dbdd01347cd0b96e6c720
- src/portable/core/file_custody.cjs: dc5879b4c0ecde9390638ce644cc1cbdb9542351
- src/portable/core/sqlite_store.cjs: 11cb59983518af42640e1c303d195ec0a20a1d25
- src/portable/core/command_boundary.cjs: 5cde9a273f2e689ee1350404b359c0c14c3af408
- src/portable/core/storage_guards.cjs: 3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0
- src/portable/core/work_lifecycle.cjs: 8188bd186f2e735f4f88a2d988c37f64f94355f9
- tests/portable/academic_records.test.cjs: acac34c6c93e3b57c85281a54cfba19944890986
- tests/portable/module_records.test.cjs: 51a1d6f80809d9781fd2b089dd680c4dc200c3dd
- tests/portable/source_records.test.cjs: 32ff31b26486090221bcd7e07aa94bbb864df3c2
- tests/portable/revision_records.test.cjs: fde9c5803d9afc5419bdcbe3a693c709b4944773
- tests/portable/academic_lifecycle.test.cjs: 0f6537bf07901a365d27dbbced142c8d81db8ccc
- tests/portable/sqlite_store.test.cjs: 682284d1dcdd4991766279972173f60a2f010d50
- tests/portable/work_lifecycle.test.cjs: f5aaf040f831a86d4798e9e86d4be76a3b853f05
- docs/implementation/A5_REQUEST_SCHEMAS.json: 174369efb65a1a9f9f7856ca37ed7d25c44272aa (canonical projection tested)

## Disposition
P1-M05 partial, P1 implemented and verified 4/5 (80%), 0 pp; P0 9/9 and 3/3, formal overall 3/33, packages 1/11. No full FX-04/05/06, native, TG05/AC/F, P2/P4/P5 or release credit. Full backup/restore and registered-blob recovery remain outstanding. Next permitted browser verification, actual failure correction and unchanged package adjudication. Connector-equivalent schema, canonical digest, identity, phase/package and 216 unique reference paths passed; native owner validator not claimed. Public-safe synthetic only; R0.
