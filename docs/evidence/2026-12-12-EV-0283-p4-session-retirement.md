# EV-0283 | P4 generated session retirement and reminder suppression

Parent 3174ca38b89ba2feec39924adcdb4b9cd3593496; tree d065665f3f085af951b6c4e5f3126362043f2f24. Live HEAD verified, no interrupted operation; ADR-024 portable work only, owner-local unpublished custody unknown. Reused EV-0282 public archive (SHA-256 ed102e5b398ad4af161d75c506b5e90dfd107988361a7ed45e6d495dce2894a9); ZIP integrity passed. Parent EV-0282 documentation-only, six modified source preimages independently matched exact remote blobs; 241 unchanged source/test/tool archive files byte-matched locally. Updated continuation state passed native validator and Draft 2020-12 schema; exact validated state blob 1225b8a5ac1b821a268dfdd98d63ae962bbe5b82. No authority or denominator change.

## Product development

Existing generated-session deletion conflicts with reminder_rule FK RESTRICT and immutable rule/history. Introduced additive v16 session_retirement ledger, scoped to accepted replacement plan and original session version. Preserve exact referenced original session row (including disabled rules); remove it from active planning snapshot, deny later manual/event mutations and new/reenabled reminder intent. A replaced unreferenced row still follows prior deletion path. Enabled rules are disabled and receive a new CANCELLED generation within the actual AcceptPlan transaction, using current scoped workspace/target/version fence and existing outbox trigger; issued prior registration queues cancellation, not a replacement. Existing disabled history remains unchanged. Retirement and suppression roll back with plan and receipt. No new public session state, command, native path, or change to v1-v15 migrations. Explicit isolated v16 profile only; existing stores cannot silently upgrade. This is an implementation choice within the existing history/replan obligation, not a product-scope change. Rule cap 200 per retired session and existing bounded event/write limits; fail closed on stale/inconsistent target/intent. Full preview impact and session public admission remain held.

## Actual runtime evidence

Linux agent Node v22.16.0, SQLite 3.49.1; synthetic disk-backed actual v16 store, actual dispatcher and planner; synthetic session rules seeded via trusted fixture SQL before public session command admission. First six cases passed; final expanded TAP 7/7, zero failures/skips, 1470.67882 ms (not owner hardware). Cases: immutable migration prefix/unstaged upgrade denial; preview/reject nonmutation; atomic retirement and cancellation including disabled-rule preservation and unreferenced deletion; issued registration cancellation; rollback before receipt; restart/replay and retired mutation denial; eight storage guard denials. No corrective product source change after first successful run; test-only expansion. All 17 affected existing suites passed (177/177), exact counts:

| Suite | Passed |
| --- | ---: |
| planning_proposals | 15/15 |
| planning_proposals_store | 14/14 |
| planning_manual_sessions | 11/11 |
| planning_manual_sessions_store | 5/5 |
| planning_session_events | 9/9 |
| planning_workload | 14/14 |
| planning_workload_store | 9/9 |
| planning_session_delta | 11/11 |
| planning_history_protection | 7/7 |
| reminder_store | 11/11 |
| reminder_full_store | 16/16 |
| reminder_worker_full_store | 5/5 |
| reminder_reconciliation | 11/11 |
| reminder_worker | 4/4 |
| reminder_targets | 9/9 |
| reminder_lifecycle | 16/16 |
| reminder_dispatcher | 10/10 |

184/184 checks across 18 suites, not summed with EV-0282 historical counts. Syntax checks passed. Exact tested local Git blob hashes matched connector-created blobs:
- src/portable/core/session_retirement.cjs 2027c76fbd9a4a9cd595514c7dd03844cc870046
- src/portable/core/sqlite_store.cjs 21c504c8c78bbc1653d80f9702b54894e21d732e
- src/portable/core/academic_records.cjs daadeccebf8b7b111b7c60c8afb2b111a4c09bca
- src/portable/core/planning_workload.cjs 5a47f82c948a45931697f4eba5a692249a14c9f1
- src/portable/core/planning_proposals.cjs 38b2ee9e0a1c2f91d5c77437309e7b1944def1b0
- src/portable/core/planning_session_events.cjs 738c35fa6af9fe985d7a5ddeb6ae5059a92e5b63
- src/portable/core/planning_manual_sessions.cjs a7b241ad2e7f117cf0200da0f12b7c59c15cf061
- tests/portable/session_retirement_store.test.cjs dafbea77ac61b80ead58162a49c7f48fc696ee22
Raw synthetic logs, fixtures and regression summary remain in agent ignored workspace; not uploaded or guaranteed durable backup. No actual native notifications or ordinary-user Windows evidence.

## Next and residuals

Session retirement during generated plan replacement now proven at isolated v16 scope. Public SESSION configuration still deliberately denied. Complete scoped session time projection and admission, manual edits/lock, completion/missed/reopen, linked task/module/assessment lifecycle, reviewed impact and exact version fences. Seal v16 migration/backup/restore staging before activation; active restore epoch, cross-process worker exclusivity and actual adapter finality still open. No P4-M01/M02 or FX-13 formal closure until original obligations reviewed; P4 0/5, 0/3, overall 12/33, 4/11 closed. R0; no new installation, CI, native FX-14, private data, paid service, release or A7. No owner-local execution needed.
