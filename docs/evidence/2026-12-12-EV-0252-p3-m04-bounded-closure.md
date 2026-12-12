# EV-0252 | P3-M04 bounded portable closure and FX-12 adjudication

Expected parent and tested m251 revision 915aeb5ac11fa135962f14349aa53316605af059; source parent 8dd3ec1459d09096948f1f596f183da976f664c3. Owner-supplied sanitized result: COMPLETE, core, sourcePins 82, selfTests 1, 34 launched, 543 newly executed passes, 37 retained from m249, combinedPassed 580, remainingChecks 0; all 34 exit 0, failed 0, expected counts matched. Independently reconciled all 82 source/test Git blobs to published revision and 34 suite identities/counts to runner registry; runner blob d94fa98ae1250762bbbf627a2d20497506149f39. Owner-local runner reports prior receipt reconciliation; raw private logs, local elevation for this execution and unpublished working tree not independently inspected. Owner-observed synthetic Linux WSL pinned Node 22.16.0/SQLite 3.49.1 by runner preflight, not independent target execution. m248/m249/m251 consumed, no replay. Historical failures preserved EV-0248–0251.

## Executed coverage
| Suite | Passed | Elapsed ms |
| --- | ---: | ---: |
| planning_proposals_store | 12/12 | 2972 |
| planning_workload_store | 9/9 | 1565 |
| planning_context | 18/18 | 244 |
| planning_validator | 33/33 | 95 |
| planning_core_digest | 3/3 | 46 |
| planning_allocator | 21/21 | 77 |
| planning_comparison | 15/15 | 97 |
| planning_benchmark | 6/6 | 1896 |
| planning_workload | 14/14 | 65 |
| planning_inputs | 24/24 | 183 |
| planning_storage | 17/17 | 41 |
| planning_consistency | 13/13 | 43 |
| planning_store | 9/9 | 937 |
| command_boundary | 51/51 | 49 |
| typed_time | 17/17 | 184 |
| daily_overview_store | 5/5 | 517 |
| task_dependency_upgrade | 10/10 | 1584 |
| task_dependency_transactions | 11/11 | 551 |
| task_management | 10/10 | 63 |
| task_management_upgrade | 9/9 | 1956 |
| task_transactions | 9/9 | 322 |
| work_lifecycle | 16/16 | 495 |
| personal_target_upgrade | 12/12 | 2242 |
| assessment_custody | 12/12 | 1154 |
| assessment_upgrade | 8/8 | 1275 |
| assessment_activation | 8/8 | 1747 |
| academic_migration_custody | 10/10 | 979 |
| academic_backup | 20/20 | 1017 |
| academic_activation | 22/22 | 5452 |
| private_backup | 22/22 | 1668 |
| restore_staging | 21/21 | 1565 |
| assessment_records | 17/17 | 461 |
| sqlite_store | 26/26 | 1032 |
| academic_records | 33/33 | 1258 |
| Newly executed total | 543/543 | 33832 |

Retained m249: session delta 11, history protection 7, proposal 10, session events 9 = 37/37, exact unchanged relevant product and test pins; original receipts reconciled by m251. 580 combined across 38 suites; includes affected historical regressions, not 580 distinct new checks; do not add earlier overlapping batches. The 12-case corrected actual v14 proposal-store suite passed, including exact FX-12 fixture, cancellation, rollback before receipt, atomic acceptance, same-key replay across restart, stale rejection, session events, persisted explicit earlier personal cutoff, preference-field denial, sealed restore/controller routing and preserved history. Restore increments workspace version by one, invalidates proposals, retains accepted records and original receipt. Official dates and protected sessions unchanged.

## Paired benchmark observations
Same six synthetic workloads and methodology as EV-0243; 10 repetitions per method per fixture, not a general performance guarantee. All selected comparisons COMPLETE; all pairs have equal input/candidate digests and allocation outcomes, PRIORITY_FIRST selected. No allocation quality gain on these six pairs. Explicit shortfall retained for overloaded cases; no optimum claim.
| Modules | Variant | Allocated min | Shortfall min | Baseline mean/max us | Comparison mean/max us | Baseline/comparison RSS bytes | Baseline/comparison sampled incremental private bytes |
| ---: | --- | ---: | ---: | --- | --- | --- | --- |
| 1 | FEASIBLE | 70 | 0 | 1305/2970 | 2675/7070 | 94212096/94687232 | 2592768/3153920 |
| 1 | OVERLOADED | 60 | 60 | 1316/3150 | 3086/7892 | 94183424/95875072 | 2834432/3911680 |
| 5 | FEASIBLE | 350 | 0 | 4285/8841 | 10293/17621 | 97288192/102264832 | 5169152/9994240 |
| 5 | OVERLOADED | 468 | 132 | 3996/8189 | 9457/18578 | 97542144/102432768 | 5595136/9973760 |
| 10 | FEASIBLE | 700 | 0 | 9567/19565 | 28011/35575 | 99889152/102805504 | 6254592/9420800 |
| 10 | OVERLOADED | 932 | 268 | 10079/15901 | 27211/31432 | 100372480/102150144 | 7573504/9355264 |

Comparison maximum 35.575 ms, peak RSS 102805504 bytes (includes process/runtime/context); sampled incremental private maximum 9994240 bytes above ready state, lower bound, not continuous peak. EV-0243 comparison max 29.456 ms; observed increase on this run, no attribution or threshold claim. Six paired cases only, no native proof.

## Adjudication
Original P3-M04 / P3-C03 / FX-12 criteria met at bounded portable scope: preview/cancel unchanged confirmed snapshot; exact completed 08:00–08:30, locked 09:00–09:30, missed 10:00–10:30; official dates protected; stale apply rejected; repeat apply safe, real transaction/recovery evidence. Earn M04 verified and P3-C03/FX-12 passed. P3 implemented/verified 3/5 -> 4/5 (60% -> 80%); formal 2/3 -> 3/3 (66.67% -> 100%); overall 11/33 -> 12/33 (33.33% -> 36.36%). Packages closed remain 3/11: M05 actual interface journey still outstanding. User-facing preference configuration, reviewed same-day cutoff policy, manual placement/locking remain original requirements, not waived; use adopted schemas and authorized scope. Full TG04, other gates, AC/F, native/ordinary-user/accessibility and A7 remain open. No new installation/CI/production/private transfer/release authority. R0. Parent structural validation 149 refs, not product credit.

## Next
P3-M05 actual integrated portable calendar journey under ADR-024: bounded workspace route and accessible controls for availability/commitments, manually placed/locked sessions, plan preview/rejection/acceptance, missed-session replan and visible explicit shortfall; review preference/cutoff admission against adopted contracts; real HTTP/browser, persistence and applicable TG04 evidence. No owner-local action pending; do not replay completed m251.
