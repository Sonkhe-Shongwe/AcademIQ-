# EV-0388 | ANE-08 actual tray batch stopped at exit intent

Owner-returned terminal JSON: exact admitted revision 2b9702de60aea941c686ece7cd6e75b2b24ca2f3, outer exit 1, STOP. ADR-055 consumed; no replay. All six suites passed, 38/38 tests, zero fail/cancel/skip/todo, each exit 0 and empty stderr SHA-256 e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855. Retain at exact source/runtime scope; raw logs not independently accessible.

| Suite | Passed | stdout SHA-256 |
| --- | ---: | --- |
| ane_tray_transport.test.cjs | 8 | c2750275f6219aba1ba82873152af3b24ac2b97f1d273a7f15178e5af8a07c7d |
| ane_background_session.test.cjs | 19 | 20408a69f1c1ff679d4e2889802b642514aad2237ab547d25e9a266a583c6c90 |
| ane_background_workspace_http.test.cjs | 3 | e7969a901fce7a8e65bd3fc5169eddd92a998307eae0906076da8144e8e0168a |
| ane_presentation_workspace_http.test.cjs | 3 | 824c0e182d0fdc58f1fdd2512796ed83a7f62ce977c6e3e2c29d1acfc073c1f1 |
| ane_workspace_http.test.cjs | 4 | ce43c93759ca8580350b39a8bbdd045ca68df6fce185ed52a9ab22c692443cd8 |
| ane_desktop_profile_http.test.cjs | 1 | 360c76d1c02efea55d3d1dd9e1d114dd3c0f86fe0c071cb4890061c98101d782 |

Target: STOP, CLEANUP, TRAY_INTENT_UNKNOWN, exit 1; bridgeExitObserved true, bridgeForced false, childExitObserved true, childExitCode 0. stdout SHA-256 99d3b2421835c96031d41ea741b403708e5defa1f32627555203fc1818007070; stderr SHA-256 24c7b5e0954fd23bcb01fd92c45d14e92b341b8970fc02630e394820ea5ba545. NativeFixturePassed false. Owner observations null (launcher only asks after COMPLETE). Target reaching CLEANUP implies prior compiled binary started; default-off, hide/reopen/hide, two distinct CLOSED rows, mutation fence, mute and two SHOW assertions completed on the pinned source; not independent raw logs or human observation. Explicit tray exit and restart checks not reached successfully. Process exit observed does not prove normal bridge exit code, complete resource envelope, or tray-exit receipt. No target credit.

Source inspection: createTrayTransport.intent collapses admit denial/exception, mailbox read failure and malformed intent into TRAY_INTENT_UNKNOWN. Server interrupts on error. Cannot identify decisive underlying branch from terminal JSON; transient heartbeat read, resource/transport denial, or mailbox error are hypotheses, not diagnoses. Read-only diagnostic: retained compile, supervisor and ready receipts, valid bounded mailbox intent/request/reply counts and transitions, verify saved target stdout/stderr hashes; obtain actual owner observations separately. No new process effects, no raw data upload. Retain all 38 exact tests and compiled binary where verified unchanged; do not repeat unchanged gates by default. No automatic retry; corrected target requires fresh authority. ANE 7/9, formal P4 2/5 and 1/3, overall 13/33 and 4/11. R0.
