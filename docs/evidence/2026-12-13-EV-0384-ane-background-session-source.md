# EV-0384 | ANE consenting background-session source

Parent: 0c3fbe5b8ac6da215133d3277875628c27462292. Existing ADR-024/035/050 bounded synthetic/no-effect scope only. No pending interruption at pinned state; owner-local dirty/unpublished work unknown, not assumed clean. ADR-054 consumed; no replay or new target authority.

Implemented src/portable/core/ane_background_session.cjs: trusted composition of the existing policy and presentation host with an explicitly synthetic replaceable window/tray transition surface. Separate default-off popup/background consent; hide/reopen retain the same host; revocation while hidden quiesces then reopens; mute, quiet, presentation availability and resource limits gate issuance. Explicit exit suspends and settles before journal closure, unknown effects remain fenced, failed surface transitions never claim hide/exit. Controller mutation/acknowledgement delegates to existing fences. Restart fixture retains prior occurrence history and requires fresh session consent. Production preference persistence not implemented.

Actual isolated Node v22.16.0 test execution: 17/17 passed, 0 failed/skipped; duration 148.190474 ms. Exact Git blobs:
- src/portable/core/ane_background_session.cjs: 4d02f367b275369b7b796e845679ba4108508808
- tests/portable/ane_background_session.test.cjs: 5c02999c30241c0757fb15f99e18c2666f683860
- src/portable/core/ane_session_host.cjs: 1246dfc9d16745bf56a196702ab4068b75b1c4ed (matches pinned remote)
- src/portable/core/ane_presentation_host.cjs: 515741ad38f41ee33c386a91135a4d630b62c70c (matches pinned remote)

Command: node --test tests/portable/ane_background_session.test.cjs. Synthetic journal and surface; actual controller and imported host code. Existing verified Windows binary and sources unchanged. No actual tray, live database, HTTP, native effects, production binding or full regression executed. A surface fault is intentionally fail-closed; adapter-level recovery and custody cleanup remain target-integration work, not verified here.

ANE 7/9 (77.8%) unchanged; actual consenting Windows tray evidence required for ANE-08. P4 2/5, checks 1/3; overall 13/33, packages 4/11. No acceptance, scope or authority change. Next: integrate controller into bounded synthetic v16 host and implement replaceable Windows tray adapter source; verify existing custody, actual target only after separately applicable approval. No install/settings/startup/CI, native registration, private data, P5, A7 or release. R0.
