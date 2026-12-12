# EV-0243 | P3-M03 bounded portable verification and FX-11 adjudication

Expected parent bd3b2f1365d389cd344d6d5e5bfbe374855a77e8. Owner-supplied final sanitized m242 JSON: COMPLETE, core, revision bd3b2f1365d389cd344d6d5e5bfbe374855a77e8, source parent 0e48c23b852a99094933d5a11dee46a4f4555ce6, 13 pins, one self-test, 6 suites launched, 96/96 passed, zero remaining, all six exit 0 and failed 0. A subsequent invocation returned ATTEMPT_EXISTS at BOOTSTRAP, not a product failure or new test execution; original result retrieved read-only. m242 consumed, no replay. All 13 pins independently matched to live tested tree; runner blob 0866bf03c9c2815699ec28a877810a8a5abc53ce. Owner-local raw receipts, elevation and unpublished work not independently inspected; reported owner-local run under existing Administrator PowerShell/private WSL route. No raw local logs or private data published.

| Suite | Passed | Elapsed ms |
| --- | ---: | ---: |
| planning_context | 18/18 | 322 |
| planning_validator | 33/33 | 139 |
| planning_core_digest | 3/3 | 85 |
| planning_allocator | 21/21 | 148 |
| planning_comparison | 15/15 | 195 |
| planning_benchmark | 6/6 | 1873 |

## Paired benchmark observations

Node 22.16.0 / SQLite 3.49.1 pinned runner, synthetic Linux WSL. Each method measured 10 repeated calls in separate child; call timing excludes child startup/context construction, includes candidate generation/validation and benchmark evaluation. Same input digest and candidate digest for baseline and selected comparison in each of six pairs; comparison COMPLETE, PRIORITY_FIRST selected for all. All twelve method/fixture candidates independently valid; zero hard violations in tested outputs. Allocated, shortfall and priority-weighted allocated minutes (all weights 2 here) identical between methods; disruption and preferred overlap zero. No new quality improvement on these six benchmark fixtures; separate comparison functional tests recover 120/90/115 minute full allocations in three adverse cases. No proof of optimum.

| Modules | Variant | Allocated min | Shortfall min | Baseline mean/max us | Comparison mean/max us | Baseline/comparison RSS bytes | Baseline/comparison sampled incremental private bytes | Samples B/C | Steps B/C |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | FEASIBLE | 70 | 0 | 1973/7367 | 3616/13106 | 94126080/94560256 | 2564096/3448832 | 12/20 | 14/56 |
| 1 | OVERLOADED | 60 | 60 | 1547/3609 | 2941/7866 | 93859840/94822400 | 2813952/3563520 | 10/18 | 14/56 |
| 5 | FEASIBLE | 350 | 0 | 4577/9088 | 11167/18947 | 97574912/102780928 | 5750784/10952704 | 25/56 | 111/444 |
| 5 | OVERLOADED | 468 | 132 | 4191/9041 | 10976/19340 | 98103296/101416960 | 5763072/9879552 | 23/54 | 99/396 |
| 10 | FEASIBLE | 700 | 0 | 10682/14546 | 22469/29456 | 99237888/102699008 | 6336512/9875456 | 53/106 | 309/1236 |
| 10 | OVERLOADED | 932 | 268 | 7791/11918 | 20530/24629 | 101335040/102383616 | 7770112/8945664 | 41/98 | 259/1036 |

Comparison mean 2941–22469 us, maximum observed call 29456 us. Comparison/baseline mean ratios about 1.83–2.64. Largest process peak RSS 102780928 bytes (98.02 MiB), includes runtime/context; largest sampled incremental private memory 10952704 bytes (10.45 MiB) above ready-state baseline, lower bound, not continuous private-memory high-water. Six pairs only, no native benchmark or general scalability claim. All demand and shortfall identities agree; overloaded workloads explicit, not proven impossible beyond fixture capacity. Prior EV-0239 482/482 historical evidence remains at its pins; 96 new executions include affected reruns, not 96 new distinct checks.

## Adjudication

Original P3-M03 and P3-C02 / FX-11 bounded portable criteria met: exact 120-minute availability with 30-minute lock, 45+45 yields 90 allocated; 60+60 yields 90 allocated and explicit 30 shortfall; forced zero-step budget yields UNKNOWN, cancellation and independently validated baseline fallback; positive intervals and zero hard violations via independent validator. 21 allocator, 15 comparison, 33 validator, 18 context, 3 production SHA-256/UTF-8 and six paired benchmark checks passed. Record M03 verified and P3-C02/FX-11 passed. P3 2/5 -> 3/5 implemented/verified (40% -> 60%); formal 1/3 -> 2/3; overall 10/33 -> 11/33 (30.30% -> 33.33%), packages closed 3/11 unchanged. No denominator or scope change. TG04-E02/E03/E05 applicable bounded evidence supported, full TG04 and all original technical experiment groups remain incomplete; no native, AC, F or A7 credit. Greedy multistart with provisional objective is not exact optimizer; final weight review, reviewed cutoff/preference persistence/admission, native target benchmark, continuous private peak and end-to-end calendar remain open.

## Next authorized work

P3-M04/FX-12: trusted preview/accept/reject and missed-session replan lifecycle; review cutoff/preferences at admitted boundary, version/digest fence, independent revalidation and atomic schedule changes/receipts; preserve completed/locked records, official dates and manual/history; cancel/stale/repeat safe, no implicit completion of assessment. Integrate v14 proposal persistence and session lifecycle within adopted schemas, preserve old migration/recovery profiles. Batch actual affected tests before M04 closure. M05 actual calendar journey still required. No owner action pending. No source changes this checkpoint. R0 ADR-024; no installs, CI, native expansion, private transfer, live data, release/A7. Local unpublished state unknown.
