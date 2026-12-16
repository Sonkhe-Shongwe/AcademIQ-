# EV-0485 | P6-M04 Recoverable Reminder Reconciliation (`FX-21 / P6-C03`) & P6-M05 Integrated Academic Update UI

- Date: 2026-12-16
- Branch / Expected Parent HEAD: `main` / `0b2000ad7e9f421f32dcd3345164779c26e9985c`
- Governing Authority: `ADR-024` + `ADR-076` + `ADR-077`; `R0` additional cost
- Scope: **Bounded portable** (`Node v22.16.0`, `SQLite 3.49.1`, HTTP loopback, `Playwright 1.57.0` + `Chromium 143.0.7499.4` in WSL Ubuntu-24.04)

## Deliverables Implemented & Verified

1. **`P6-M04` Recoverable reminder reconciliation (`FX-21` / `P6-C03` at bounded portable scope)**:
   - [academic_updates.cjs](../../src/portable/core/academic_updates.cjs): Wired optional `reminderLifecycle` (`prepare` before domain mutation + atomic `reconcile` after mutation inside `confirmChangeSet`) plus `previewBaseVersions`, `correctionBaseVersions`, and `listChangeSets` (`PreviewChangeSet`, `PreviewCorrection`). Reconciles active linked reminders atomically with committed official due revisions (`CANCEL` existing `REGISTERED`/`ISSUED`/`UNKNOWN` generations, `SCHEDULE` revised future instants, or explicitly suppress `SCHEDULED` reminders when a due time becomes unresolved `DATE_ONLY` / past). Preserves rule version scope (`STALE_VERSION` rejection if modified concurrently) and durable `reminder_intent` / `reminder_operation` outbox history without assuming native delivery or firing blind reschedules on crash.
   - [academic_records.cjs](../../src/portable/core/academic_records.cjs): Passed `reminderLifecycle` into `academicUpdatesPort(...)` and exposed `previewBaseVersions`, `correctionBaseVersions`, and `listChangeSets` on `academicPort`.
   - [p6_reminder_reconciliation_fx21.test.cjs](../../tests/portable/p6_reminder_reconciliation_fx21.test.cjs): Verified `2/2` end-to-end `FX-21` scenarios:
     - Crash after DB commit before native cancellation receipt (`CANCEL gen 1` `ISSUED`, worker restarts cleanly, `recover()` transitions in-flight operation to `UNKNOWN` with backoff without blindly emitting `SCHEDULE gen 2`, enumerates unsettled outbox operations, handles duplicate `CANCELLED` observations idempotently, retries `SCHEDULE gen 2` after transient `UNKNOWN` to `REGISTERED`, and applies superseding `PreviewCorrection` erratum rev 3 queuing `CANCEL gen 2` + `SCHEDULE gen 3`).
     - Revising an instant due time to `DATE_ONLY` suppresses the relative `BEFORE_RESOLVED_EVENT` rule (`enabled = 0`, `TRIGGER_UNRESOLVED_OR_ELAPSED`), stale reminder rule versions fail closed with `STALE_VERSION`, and withdrawn assessments remain blocked.

2. **`P6-M05` Integrated academic update UI & live Chromium journey**:
   - [academic_update_ui.cjs](../../src/portable/workspace/academic_update_ui.cjs): Added `isUpdateAction` and `renderAcademicUpdates` exposing candidate selection checkboxes for `PreviewChangeSet`, explicit protected-work & linked-reminder status banners (`Personal targets preserved`, `Completed tasks preserved`, `Locked study sessions preserved`, `Linked reminders to reconcile`), provenance citations (`Revision`, `Page index`, `Printed label`), per-item conflict-gated decision forms (omitting `ACCEPT` when `conflictState !== 'CLEAR'`), `ConfirmChangeSet`, `RejectChangeSet`, `PreviewCorrection`, and read-only `Reminder reconciliation outbox (durable intents)`.
   - [views.cjs](../../src/portable/workspace/views.cjs) & [server.cjs](../../src/portable/workspace/server.cjs): Wired `ui.updates`, signed HMAC command handlers for all five update actions, `openAcademicUpdateWorkspace(...)`, and safe pre-transaction loading of `updates.listReminderOperations()` before `store.transaction(...)` (matching `customDelivery` so `reminderWorker` lease checks do not collide with the read transaction).
   - [p6_academic_update_browser_host.cjs](../../tests/portable/p6_academic_update_browser_host.cjs) & [p6_academic_update_browser.py](../../tests/portable/p6_academic_update_browser.py): Verified `13/13` keyboard-only Chromium acceptance assertions including skip link, conflicting candidate blocking (`ACCEPT` hidden), clean atomic confirmation (`A1` updated + `Exam 1` added + `W1` `WITHDRAWN` untouched + `CANCEL gen 1` & `SCHEDULE gen 2` queued), superseding erratum (`SCHEDULE gen 2` marked `SUPERSEDED` while unissued + `SCHEDULE gen 3` queued + `A1` `Personal target: 2099-01-30` preserved across 3 official revisions), cold restart persistence, `390x844` zero horizontal overflow, zero page errors, and zero leaked private paths.

## Exact Verification Run (`task-1143`, exit code `0`, `61/61` checks passed, `0` failed, `0` skipped)

Executed in fresh isolated WSL Ubuntu-24.04 directory `~/.academiq-p1-verification/ev0485-p6m04-m05` (`Node v22.16.0`, `Playwright 1.57.0`, `Chromium 143.0.7499.4`):

1. `node --test tests/portable/p6_reminder_reconciliation_fx21.test.cjs tests/portable/p6_academic_updates_fx19_fx20.test.cjs tests/portable/p5_bounded_worker_fx18.test.cjs tests/portable/fx15_reminder_reconciliation.test.cjs` — **12/12 passed** (`0` failed, `0` skipped, `3,639.27 ms`): `FX-15` (2), `P5-M04 / FX-18` (6), `FX-19 / FX-20` (2), `FX-21` (2).
2. `node tests/portable/assessment_records.test.cjs` — **17/17 passed** (`P2_ASSESSMENT_FOUNDATION_PASSED 17`).
3. `node tests/portable/integrated_workspace_http.test.cjs` — **1/1 passed** (`2,572.34 ms`).
4. `python3 tests/portable/p5_document_review_browser.py` (`Chromium 143.0.7499.4`) — **18/18 passed** (`P5_DOCUMENT_REVIEW_BROWSER_PASSED 18`).
5. `python3 tests/portable/p6_academic_update_browser.py` (`Chromium 143.0.7499.4`) — **13/13 passed** (`P6_ACADEMIC_UPDATE_BROWSER_PASSED 13`).

## Earned Progress & Scope Boundaries

- **P6 (`Academic updates and revisions`)**:
  - Implemented & verified milestones: `3/5 (60.0%)` → **`5/5 (100.0%, +40.0 pp)`** (`P6-M01..M05` at bounded portable scope).
  - Formal checks: `2/3 (66.7%)` → **`3/3 (100.0%, +33.3 pp)`** (`P6-C01 / FX-19`, `P6-C02 / FX-20`, `P6-C03 / FX-21` bounded portable).
- **Overall Delivery Checks**: `19/33 (57.6%)` → **`20/33 (60.6%, +3.0 pp)`**.
- **Closed Packages**: remains **`6/11 (54.5%)`** (`P6` stays `in_progress` in [A5_DELIVERY_MATRIX.json](../implementation/A5_DELIVERY_MATRIX.json) pending formal bounded P6 closure adjudication and explicit disposition of native `TG02` / `TG04` obligations).
- **Retained Unverified / Deferred Obligations**: Installed/terminated-process native notifications (`P4-C02 / FX-14`, `TG02`), target `TG03-E05` worker packaging/resource & production corpus accuracy certification, full `TG04` target scheduling/update benchmarks, ordinary-user non-WSL Windows target validation for P6, and `AC-01..AC-12` / `F-01..F-04` remain unexecuted with zero unearned credit.
