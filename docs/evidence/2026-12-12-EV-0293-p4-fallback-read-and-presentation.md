# EV-0293 | P4 FX-15 scoped read and presentation

Parent 07bb9a3cf9e76752f608e60d5453e53b0411ae05; parent tree 81394d68352d88549de345ea52d156e49836fd03. No interrupted operation or owner-local action in prior state. Owner-local dirty/unpublished custody remains unknown. ADR-024 portable A6 R0 only. Native FX-14, installs, CI, private transfer, paid services, release and A7 held.

## Increment

New trusted read wrapper resolves actual scoped task and current assessment labels, independent or task-linked session label and start instant, and workspace time zone. Reuses existing reminder fallback query and supplied trusted target projection, frozen bounded pages, guard, no writes. New read-only HTML adapter takes an explicit controller epoch, uses semantic time elements, local time zone, escaped labels, current timing and honest acknowledgement/native outcome text. Shows unresolved prior effects, pagination metadata and fresh-read guidance. No public HTTP route, acknowledgement form, browser validation, or native admission. A page offset is per-read; host must refresh from first page after mutations. Existing v14 HTTP workspace stays unchanged.

Candidate source composes wrapper only for v16 academic transaction with existing reminderCommands.project; controller method uses existing run(epoch) and store.transaction. No migration, worker, command contract or native change. Four additional actual tests authored in existing suites: controller four kinds/clock/labels/ack/synthetic unsupported and unknown/restart; controller revision/completion/restore/stale epoch; reviewed assessment withdrawal; replan retirement and v15 read-port denial. These new cases and modified integration source were not executed or locally syntax-checked. Prior actual cases remain historical evidence at their pinned revision; affected suites require rerun.

## Executed verification

Agent Linux Node v22.16.0 (experimental node:sqlite). Existing projection source/test exact hashes matched EV-0292; separate rerun 8/8 (308.10224 ms). New three source/test files passed node --check; combined Node runner 13 executed, 13 passed, zero failed/skipped/cancelled (388.665508 ms). Five new cases use actual in-memory SQLite query/context and HTML generation with synthetic target and epoch doubles: scoped names/current revision and session labels; escaping, semantic time, native status; bounded pages/fresh read and doubled stale epoch; missing context/invalid zone/closed transaction; read-only and prior unsettled effect. Not actual v16, controller, browser/keyboard, native or restore runtime evidence. No new acceptance credit.

Exact tested blobs:
- src/portable/core/reminder_fallback_read.cjs: 185e91643babf776ea49eb2ffdc1650e4bc6935a
- src/portable/workspace/reminder_fallback_ui.cjs: 7d401c2830a8445949fdcdc016f6a678db4f2974
- tests/portable/reminder_fallback_read.test.cjs: 4bf6e3f659a27809d5786c56ba61f775f4f38580
- src/portable/core/reminder_fallback.cjs unchanged 09f437c5b01763df89b6659139c028b1cefe57bc
- tests/portable/reminder_fallback.test.cjs unchanged bb95556ff400b49893b0084846ca2f6d7f929cd4

Source candidate pins (not tested):
- academic_records.cjs da543b5669551df8cc2a1844ed8f54312bdc19e8
- academic_activation.cjs bae38fa54422f2051612f6124b6212beddd44869
- session_reminder_activation.test.cjs 07e2fd357e9231dd80c5674123d8e0265a95537c
- session_linked_reminder_store.test.cjs 9efb851a429d252b6e96da83068772310a624d92
- session_retirement_store.test.cjs 65b71067796e97af0aa055f9750825f905cf39d9

## Blocker and next

git ls-remote failed Could not resolve host github.com (exit 128). Direct container download of exact public codeload archive refused because URL not previously viewed; web open returned inaccessible; repeat after web open refused. No full source locally. Recover exact public ZIP, verify complete tree and run the four new actual cases plus affected regression suites. Owner may supply GitHub-generated public source archive, never a local/private working tree. Then finish bounded workspace route, actual browser/keyboard verification and applicable closure. No blind retries or CI activation.

EV-0291 426/426 historical affected tests retained, not rerun; no cumulative inflated count. P4 0/5 implemented/verified, 0/3 formal; 12/33 and 4/11 unchanged. State validation via connector equivalent of native validator, full schema, SHA-256, parent/candidate integrity and reference path checks.
