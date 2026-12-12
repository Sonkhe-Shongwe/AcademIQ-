# P4 | Current implementation and residuals

Current product evidence: [EV-0299](../evidence/2026-12-12-EV-0299-p4-browser-handoff.md), assessment reminder-impact review, 36/36 affected HTTP/component checks; [EV-0298](../evidence/2026-12-12-EV-0298-p4-planning-reconciliation-and-fx13-closure.md) reminder-aware plan/replan/restart and bounded FX-13 retained. Explicit portable v16 synthetic workspace, not an installed Windows application. [Live state](../../CONTINUATION_STATE.json) owns the next action; [scorecard](../PROJECT_STATUS_CURRENT.md) owns acceptance. ADR-024 portable authority only; native FX-14 held.

## Implemented capability and remaining proof

| Area | Decisive evidence | Remaining |
| --- | --- | --- |
| Durable rules, intent and outbox | Actual disk-backed v15 command/receipt and non-session lifecycle [EV-0279](../evidence/2026-12-12-EV-0279-p4-actual-full-store-verification.md); explicit v16 session command and retirement lifecycle [EV-0288](../evidence/2026-12-12-EV-0288-p4-v16-session-admission.md). Four target kinds (TASK, ASSESSMENT, SESSION, CUSTOM), relative and explicit trigger. | FX-13/P4-C01 passed EV-0298, bounded portable. Real adapter held. |
| Reconciliation | [EV-0282](../evidence/2026-12-12-EV-0282-p4-full-store-worker-pass.md) actual fixed-store worker; [EV-0290](../evidence/2026-12-12-EV-0290-p4-bounded-v16-epoch-controller.md) actual FX-13 scenario with synthetic receipts. Unknown cancel fences replacement, no blind replay; registration, observation and acknowledgement distinct. | Actual adapter finality and native observation. |
| Sealed custody and restore | [EV-0289](../evidence/2026-12-12-EV-0289-p4-sealed-v16-custody.md) upgrade/backup/staging; [EV-0291](../evidence/2026-12-12-EV-0291-p4-older-snapshot-epoch-fence.md) older overlapping restore, private-copy transactional generation jump, trigger reinstatement, exhaustion and interruption rollback. | Integrated host/controller restart verified EV-0298; broader custody and ordinary-user evidence. |
| In-app fallback | [EV-0294](../evidence/2026-12-12-EV-0294-p4-actual-fallback-and-http.md) 443/443 affected tests and 1/1 read-only HTTP. Current enabled generation, scoped labels, zone, timing, stale target exclusion, pagination and epoch fence. Unsupported/unknown does not imply delivery. | Browser/keyboard and original FX-15 closure; actual external duplicate prevention subject to adapter evidence. |
| Integrated management | [EV-0296](../evidence/2026-12-12-EV-0296-integrated-v16-reminder-workspace.md) one v16 host, signed forms and same DB; all four targets, edit timing, acknowledge, confirm cancellation, lifecycle suppression, reviewed withdrawal, stale ticket and old-host refusal. 1 new HTTP journey +89 regressions (90/90). Do not add earlier overlapping counts. | EV-0298 same-host planner preview/accept/reject/replan and restart passed. EV-0299 assessment review displays linked reminder impact before confirmation. Real browser/keyboard via [b299](P4_BROWSER_VERIFICATION_HANDOFF.md) and native observations remain. |
| Native Windows | TG02 six experiment groups and FX-14/P4-C02 open. | API/identity/rights and separate authority; installed target, closed-app/offline/denied/sleep/resume/quiet-hours and reconciliation observations. No power-off guarantee. |

## Technical entry points

- [Integrated host](../../src/portable/workspace/server.cjs): openIntegratedWorkspace(controller, workspaceId), existing academic/calendar views and signed forms. Trusted host owns activation/controller lifetime; legacy v7-v14 retained.
- [Management UI](../../src/portable/workspace/reminder_management_ui.cjs), [fallback presentation](../../src/portable/workspace/reminder_fallback_ui.cjs), [read-only host](../../src/portable/workspace/reminder_workspace.cjs).
- [Store](../../src/portable/core/sqlite_store.cjs), [epoch controller](../../src/portable/core/academic_activation.cjs), [command](../../src/portable/core/reminder_command.cjs), [lifecycle](../../src/portable/core/reminder_lifecycle.cjs), [worker](../../src/portable/core/reminder_worker.cjs), [fallback](../../src/portable/core/reminder_fallback.cjs).
- [Integrated HTTP test](../../tests/portable/integrated_workspace_http.test.cjs), [controller test](../../tests/portable/session_reminder_activation.test.cjs), [read-only HTTP test](../../tests/portable/reminder_workspace_http.test.cjs). Use affected verification, not routine replay.

## Current limits

Current-list management only; disabled-rule review not exposed. No standalone disabled-rule list/re-enable acceptance requirement identified in adopted C07/FX-13/FX-15; preserve explicit user review, no automatic re-enable, and treat richer historical management as non-blocking unless adopted scope requires it. Relative timing needs a resolved instant; explicit input UTC. Preserve custom identity, strict ordinary generation inserts, historical gap allowance only in proven trusted restore path, legacy isolation, signed scope, unsettled-effect refusal and fresh paging after mutation. No worker capability in renderer/HTTP, real academic data or remote service. Agent Chromium blocked loopback before assertions (EV-0294); no bypass or browser credit. EV-0295 offline walkthrough is demonstration only.

P4-M01/M02 verified bounded portable; shared FX-13/P4-C01 passed once. M04/M05 partial, M03 held. Consult scorecard and live state. R0; no native activation, snooze expansion, installation, CI, private transfer, paid services, release or A7 authority.

## History

The [evidence register](../evidence/README.md) retains EV-0267 through EV-0299, including failures, pins and superseded instructions. [Exact pre-audit implementation guide](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/ab2f5f353cc84c601b37ea677684b044565cd3e9/docs/implementation/P4_REMINDER_IMPLEMENTATION_CURRENT.md) preserves the former chronology; [pre-audit state archive](../evidence/history/2026-12-12-EV-0296-continuation.json) preserves artifact metadata. Historical, not live task queues.
