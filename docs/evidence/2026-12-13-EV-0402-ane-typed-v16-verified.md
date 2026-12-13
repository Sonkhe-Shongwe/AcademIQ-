# EV-0402 | Affected typed v16 verification complete

Owner-returned terminal screenshot reports outer exitCode 0, result COMPLETE, exact revision d4654a47001df3ddf8b9431928c9c877f8e71ef1, six PASS suites, each exitCode 0, zero failed/cancelled/skipped/todo, nativeFixturePassed false. Reconciled EV-0401 prepared handoff as fulfilled and consumed under existing ADR-024/050; do not replay.

| Suite | Tests | Passed |
| --- | ---: | ---: |
| ane_typed_workspace_http.test.cjs | 3 | 3 |
| ane_presentation_workspace_http.test.cjs | 3 | 3 |
| ane_workspace_http.test.cjs | 4 | 4 |
| custom_delivery_http.test.cjs | 4 | 4 |
| custom_windows_http.test.cjs | 5 | 5 |
| custom_reusable_http.test.cjs | 3 | 3 |
| Total | 22 | 22 |

Actual v16 controller, SQLite, loopback HTTP and synthetic adapter: three new typed workspace tests (two distinct lifecycles, mutation fence, restart no replay; consent withdrawal; uncertain stop and restart fence), plus 19 affected regression tests. Not a combined fresh total with earlier component checks. Exact remote source pins independently matched: core tree 8daf969049c2883068cebe665c676ec010c508b1; workspace tree 901ae61a41521c499740504d192e2afeb80e229a; typed test ec4c039b9a09787b463140c5bd58766a64100f74; runner 24caba3ad3c7d7149ab64e2feb7e627763a6f2cc; launcher f33e61ef63612718572df6448c6e09e6b99d6cb7. Owner-local raw logs and receipt remain private; screenshot confirms the reported counts but raw hashes/content and working tree not independently inspected. No actual Windows popup/native compilation or IPC proof from this batch. Existing ordinary-user presenter evidence EV-0398 retained. Actual Windows v16 custody, owned transport, native compile/ACL and full application acceptance remain open. ANE 8/9, P4 2/5,1/3, overall 13/33,4/11 unchanged. Original fully terminated-process FX-14/15 remain open. R0.
