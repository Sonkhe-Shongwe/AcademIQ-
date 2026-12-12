# EV-0299 | P4 assessment reminder-impact review and browser handoff

Parent 29e91ebb339030e501214060880e21b21044712a, tree 468c1e39222ab31939f0478f1b273590580db829. Existing public reconstruction reused. Exact executable core/workspace and tests subtrees and A5 request schema verified by final archive reconstruction against candidate remote tree. No interrupted operation. Owner-local state and custody unknown. ADR-024 portable A6; R0. No native activation, install, CI, private transfer, paid services, release or A7.

## Product change and actual verification

While preparing browser journey found legacy withdrawal review text was misleading in integrated v16. Explicit v16 presentation flag now exposes reviewed active linked reminder count before correction/withdrawal, distinguishes reconciliation from confirmed native cancellation/delivery; withdrawal retains history. No command, persisted schema, scope or legacy renderer change. Actual integrated HTTP case verifies exact one active linked reminder and no change on preview, then existing confirmed withdrawal suppresses it. Same-host planning/restart regression retained.

Node 22.16.0 on Linux existing runtime. Three changed/new CJS files syntax-checked, two actual integrated TAP cases (2/2) passed, existing legacy assessment HTTP report 28/28, actual separate reminder HTTP and fallback read 6/6 TAP. Total 36/36, zero failed/skipped, four suites plus legacy report (five suites). Do not add overlapping EV-0298 counts. Separate actual test host stdin protocol smoke started v16, GET showed unsupported reminder, closed/reopened controller and host, GET retained unsupported state, clean stop exit 0. Not browser or formal acceptance evidence.

## Browser preparation and bounded handoff

EV-0294 actual Chromium administrator policy blocked loopback navigation before assertions. Unchanged agent blocker, no repeat attempt or bypass. Existing owner-local previously permitted non-root Ubuntu companion is indispensable for browser evidence; no setup replay. Authored 20-case integrated browser journey: skip/focus, common navigation, fallback timing/unsupported/escaped text, all four target kinds, timing edit/acknowledge/cancel, changed due, plan preview/reject/accept, withdrawal impact, completion, actual controller/host reopen, narrow viewport. Python syntax check passed; actual browser 0/20 executed. Inputs filled after keyboard focus, selects/confirmation/buttons use keyboard; not complete keystroke or accessibility certification. Real browser-specific selectors, focus, timing, layout and owner runtime invocation remain unverified. No native adapter or delivery observations.

[Single browser-only handoff](../implementation/P4_BROWSER_VERIFICATION_HANDOFF.md) b299 uses git archive of selected public paths from exact containing commit; no checkout/reset, second clone, installation, or manual ZIP upload. Archive verifier executed locally on exact candidate staged public source: 163 files, core subtree b078296970c47e950e962ead8ebaffb35e7e602c, workspace f6666e68e29190732ff06e1f59b293d4802c7c8f, tests/portable 50afcec0f9175060edcaa99676de05e7cccc5cc3, A5 request schema 7c2415a2995aa83f135e1a0078a704dffd41d91b. Existing Node/Chromium hashes and package/runtime version preflight coded, WSL owner-local run not executed or presumed ready. Private attempt b299; raw logs and fixture remain private. Return allowlisted result only; preserve any STOP or timeout, do not blind-retry. No inferred clean process custody after timeout.

## Exact changed code/test blobs

- src/portable/workspace/assessment_ui.cjs c642df5b389623b5f17dfbf83ee519aa364b207a
- src/portable/workspace/server.cjs 927ae65c420e0118446a36baa2010d08ce0f5232
- tests/portable/integrated_workspace_http.test.cjs 7d7596d447e39fdc98dc5a5e1324096911424cda
- tests/portable/integrated_workspace_browser_host.cjs 5040fd41b16289d91912264727bc93afba3dd5d1
- tests/portable/integrated_workspace_browser.py f92b25d553d772be043c11795448fe225ce587ff
- tools/diagnostics/p4_browser_handoff.py 57714bbede694851990a04b2b8dbfd9d601dc1ea

P4 M01/M02 retain bounded verification and FX-13/P4-C01 passed. P4 2/5 implemented and verified; 1/3 formal; overall 13/33 (39.4%), packages 4/11 (36.4%). No new credit. M03 held; M04/M05 partial, browser/keyboard and actual target/native authority remain. Original FX-14 and FX-15 not passed; no AC/F/TG change. State schema, canonical digest, identity, phase and reference paths validated via connector equivalent. Expected-parent non-force publication and readback. No product runtime credit for structural checks.
