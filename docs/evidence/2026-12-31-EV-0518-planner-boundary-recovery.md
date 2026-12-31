# EV-0518 | Planner boundary recovery

Parent `7d69daa09e0adf0ef23a14ae4777fb0305879416`. The schedule preview now explains how to recover when a recurring local time cannot be resolved, the planning work limit is reached or planning is cancelled. The fallback UI and React use the same explanation. An unknown result exposes no acceptance or rejection ticket because there is no saved proposal.

The ordinary-user Windows workspace passed **3/3** through real signed loopback forms and the fallback markup and React payload:

- New York's spring clock gap and autumn clock fold each returned `UNKNOWN / UNRESOLVED_RECURRENCE` with no candidate or applicable command.
- A 30-day range with three daily availability rules reached the named-time conversion limit and returned `UNKNOWN / RESOURCE_LIMIT`. The confirmed study session remained unchanged. A one-day retry returned a feasible proposal that retained the same session. The observed limit is the application's work budget. Wall-clock timeout remains unmeasured.

The independent ADR-074 reviewer matched all five changed blob IDs and accepted **TG04-E05** using this run and the retained EV-0492/0500 target cancellation and EV-0252 time-budget evidence. TG04 remains open on E03. The minimum path is an explicit owner decision to adopt EV-0266's six paired Windows benchmarks as the baseline-only comparison. A separately approved test-only comparator using the same frozen inputs, objective and independent validator can also satisfy E03. Whole technical gates remain **2/8**, adopted AC **10/12**, original checks **26/33** and packages **9/11**.

Frontend TypeScript and Vite passed with existing dependencies. One of 14 shipped assets changed, `academiq-v2.js` SHA-256 `5d4a5fad710e9242c867c8abe223d424bc3a0dd2f7a70f413d9776a81e742527`. No installer was built or run. Physical testing remained deferred and additional cost was R0. [Target verification](../../tests/portable/workspace_navigation_browser.cjs) · [Technical gates](../implementation/A5_TECHNICAL_GATE_PLAN.json)
