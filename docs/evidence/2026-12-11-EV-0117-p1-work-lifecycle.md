# EV-0117 | P1-M04 persisted work/reminder lifecycle

Expected parent 23e1d13c339a54a827d8c2bda5df6676a50ccac3. ADR-024 portable scope; R0; synthetic data, no owner-local, native, production or release operations. Exact disposable Linux workspace executable parent pins matched. No install or dependency change.

## Delivered
Add immutable migration 7, prior migrations 1-6 unchanged; task, task_event, reminder_rule and reminder_intent. Admit adopted CreateTask, CompleteTask and ConfigureReminder only as necessary portable dependencies: module-owned manual task, no assessment/objective/parent links, UNKNOWN/DATE_ONLY target, explicit future FOLLOW_UP rule for open task, no native delivery. Restricted columns deliberately fail closed until P2/P4 introduce appropriate migration and FK targets. CompleteTask stores completion event without fabricated actual effort and suppresses its enabled reminder rules. Archive impact incorporates scoped task IDs/states/versions, rule versions and latest generations, and expected versions; all task and rule versions checked, missing/stale scope rejected. Archive atomically disables enabled reminder rules and appends CANCELLED desired generations retaining stable occurrence identity and prior generations. Active task/reminder projections suppress archived module/ancestor scope. Restore retains original completed history, open tasks and reminder history; disabled reminders require explicit reconfiguration (new generation) and are not automatically reactivated. Other modules unaffected. Rule/native_ref constraint prevents false registration; SCHEDULED and CANCELLED describe desired intent only. No scheduler, OS operation/outbox, notification delivery, or P2/P4 milestone credit.

## Executed verification
Linux Node 22.16.0 / SQLite 3.49.1, synthetic database, no installs. node tests/portable/work_lifecycle.test.cjs 16/16. M04 academic lifecycle 17/17, M01 33/33, M02 30/30, M03 source 17/17 and revision 19/19, P0 SQLite 26/26 regression. Total 158 checks executed, 142 regressions, zero failures. Tested v6 backup-preserving additive upgrade, actual task creation/completion/history, pending work and rule scope, unsupported links/target rejection, actual impact preview, missing version/stale digest refusal, rollback of intent and rule effects, archive suppression and persisted cancellation generation, archived-scope mutation refusal, restart/replay, stable restore and retained work, explicit reminder reconfiguration, completed-task reminder rejection, foreign-workspace projection denial, native-reference constraint/composite FK and SQLite integrity, post-restore restart. Adopted 16-operation request projection canonical SHA-256 2c073517f65e53eb479d217857d3ee60b8e021496dded50d9340ba399ab1266d; full upstream schemas unchanged, unsupported subset explicitly rejected. Exact Git pins:
- src/portable/core/academic_records.cjs: 9850717d98f8343a531d20d26a244d9f9b4d6b20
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
M04 verified at bounded portable scope; actual FX-06 archive/restore history and active-work/desired-reminder predicates pass. P1 3/5 to 4/5 (80%), +20 pp implemented and verified. Formal P1-C01/02/03 remain unearned, P0 9/9, 3/3; overall 3/33, 1/11 packages closed. No full FX-06 keyboard journey or integrated P1/AC/F/TG acceptance. Dependency slice supports only unlinked module tasks, UNKNOWN/DATE_ONLY and follow-up rules, bounded archive to 200 tasks and 200 rules (larger impact refused); P2/P4 full behavior and schema expansion, native reconciliation/outbox and delivery outstanding. P1 full backup/restore, P5 import/extraction and TG05 remain. M05 real accessible manual workspace next under ADR-024; no new platform or native authority. Connector-equivalent complete schema, digest, identity, phase/package and 214 unique reference paths checked; native validator not claimed. Public-safe synthetic data only, R0.
