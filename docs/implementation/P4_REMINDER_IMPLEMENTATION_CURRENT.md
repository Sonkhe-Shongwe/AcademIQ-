# P4 | Current implementation and residuals

EV-0269: P4-M01 active under ADR-024. EV-0267 actual isolated SQLite 13/13 retained; explicit v15 storage, sealed upgrade/backup/restore-staging source candidate, 14/14 isolated lineage, 11 full-store checks authored, actual runtime pending. P3 accepted EV-0266; no runtime replay. The fixed roadmap and original FX-13/14/15 own completion criteria.

| Area | Existing evidence / decision | Remaining |
| --- | --- | --- |
| Legacy reminder lifecycle | v7–14 task FOLLOW_UP rules, deterministic occurrence and revision history; task completion/archive suppression | EV-0269 bounded lineage validator accepts historical restore gaps; full-store preservation/receipt checks authored, runtime pending |
| Outbox/observations | EV-0267 candidate tables, transaction trigger, latest-only backfill, unique IDs, immutable history | EV-0269 explicit v15 storage/sealed upgrade/backup/restore staging implemented; actual full-store verification, active epoch-safe controller and trusted command port pending; no issuing from queue |
| Target union | A5 ConfigureReminder schema ASSESSMENT/TASK/SESSION/CUSTOM, before-resolved-event / explicit / follow-up policies | Scoped FK migration from TASK-only, typed resolution, stale target and terminal handling, no silent date-only cutoff |
| Public commands | ConfigureReminder already legacy restricted; CancelReminder/AcknowledgeReminder adopted but unadmitted | Admit exact existing operations only; snooze earlier architecture mismatch review, no new operation without applicable disposition |
| Reconciliation | Original FX-13 lost cancel receipt, no blind replacement | Persist ISSUED before external work; unknown outcome, duplicate/retry, generation/epoch fence and stale response compensation; pending replacement not dispatchable until safe |
| Native Windows | TG02 six experiment groups and FX-14 | Exact API/identity/rights selection and separate target authority; closed-app/offline/denied/sleep/resume/quiet hours, actual observed delivery, no power-off guarantee |
| In-app fallback | FX-15 | Upcoming/overdue, completion/withdrawal/revision/restore and explicit unsupported state, no obsolete duplicates |
| Integration | P4-M05 | Real UI, keyboard journeys, restart, affected regression and applicable gate evidence |

Order: finish M01 full-store persistence and command integration; M02 durable reconciliation and independent lost-response fixtures; M03 native candidate only with applicable explicit grant; M04 fallback; M05 integrated verification. Keep existing migration prefix immutable and old profiles unchanged. No new background service, settings change, install, cloud, CI or native admission. No user-local action pending for EV-0269; next target-union and command integration, lifecycle/epoch design and then targeted full-store/affected regression batch. R0.

EV-0269 restore audit: previous active reconcile can intentionally jump generation above old-store high-water. Historical gaps are valid; current v15 trigger remains strict for ordinary inserts. Do not admit active restore or weaken the trigger without an explicit trusted epoch-fence path and recovery tests. Session FK/deletion and generated-plan replacement must be resolved before admitting session reminder rules. No new operation or native grant.
