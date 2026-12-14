# EV-0412 | Affected v16 regression COMPLETE

Owner-returned EV-0411 read-only inspection screenshot 2026-12-14 reports existing EV-0410 attempt with terminal COMPLETE, retainedChecks 45, newChecks 107, totalChecks 152, nativeFixturePassed false. Five suite receipts all PASS, exitCode 0, logHashesMatch true; suiteProcessesObserved 0. The reported terminal result and individual receipts agree; no observed process count alone is treated as proof of settlement. Interrupted EV-0410 reconciled; original ATTEMPT_EXISTS and prior STOP history retained. No replay.

| Suite | Checks |
| --- | ---: |
| storage_guards | 20/20 |
| file_custody | 22/22 |
| private_backup | 22/22 |
| restore_staging | 21/21 |
| academic_activation | 22/22 |
| Retained from EV-0406 | 45/45 |
| Total | 152/152 |

Reported binding original 0f79e1e51a0ecd1fd7f4554738c311ed29671e1c, recovery 37730c73c216005c43963d673fd7f35d76e69506. Core tree 3a417bde542377ffc577f6f5f56755eb7c26e566, workspace ac2ef22939f502127332649acca396daa3ed0d7e; corrected storage test 4e38dc9994bf90b3c274277fe31884af83c51d7d, file custody test 2fd0b1cd77bfded59489df375c9985e88301c833 independently matched live tree. Prior diagnosis reports 19 pass, 1 fail, public directory rejected before file creation, MISSING_EXPECTED_EXCEPTION, confirming EV-0410 reproduced umask fixture defect; two test-only corrections verified, product code unchanged. Raw local logs not directly inspected here; hash matches and counts are owner-returned diagnostic evidence, not independent local execution. No new native claim or commercial readiness. No outstanding checks within this exact affected batch.

Native worker compilation, ACL/resource admission, integrated ordinary-user Windows host and restart proof remain pending; fresh applicable authority required before actual target experiments. Reuse verified presenter and portable regression evidence where pins unchanged. ANE 8/9 (88.9%), P4 2/5,1/3, overall 13/33,4/11 unchanged; original FX-14/15 and M03-M05 open. R0. Owner-local unpublished state not inspected. [Consumed handoff](../implementation/P4_V16_PLATFORM_VERIFICATION_HANDOFF.md).
