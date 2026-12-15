# EV-0480 | FX-15 (`P4-C03`) verification, ADR-076 bounded P4 closure, and P5 progression

## Owner scope and sequencing decision (`ADR-076`)

Owner wording (2026-12-15):

> I approve the bounded P4 closure direction based on ADR-050 and the verified ANE 9/9 baseline.
>
> Complete FX-15 and all remaining applicable integrated reminder management, fallback and reconciliation requirements.
>
> Formally defer installed and fully terminated-process notification requirements to the appropriate P9/P10 integration and packaging milestones. Preserve these as mandatory outstanding release obligations, including applicable TG02 requirements.
>
> Record this scope and sequencing decision explicitly. Do not award unearned acceptance credit or silently remove original requirements.
>
> Reconcile the roadmap, acceptance matrix, governance and continuation state accordingly.
>
> Complete bounded P4 closure and proceed directly into P5 once the revised closure conditions are genuinely satisfied.

## FX-15 (`P4-C03`) and P4 integrated verification results

Executed in the isolated existing WSL Ubuntu-24.04 companion (`~/.academiq-p1-verification/ev0480-fx15`, `Node v22.16.0`, `SQLite 3.49.1`, real `0700`/`0600` POSIX custody) across all 9 affected P4 suites — **60/60 tests passed (`49/49` across 8 suites in `29,154.5 ms` + `11/11` in `task_reminder_integration.test.cjs` in `209.5 ms`; `0` failed, `0` skipped, `0` cancelled)**:

- `tests/portable/fx15_reminder_reconciliation.test.cjs` (2/2 end-to-end FX-15 scenarios, new):
  - **Scenario 1 (`FX-15: official due revision, completion, withdrawal, and reopen never leave obsolete or duplicate alerts`)**: Verified programme/period/module/assessment/task seeding over real v16 SQLite + HTTP (`openIntegratedWorkspace`), `REGISTERED` outbox receipts on generation 1, `PreviewOfficialCorrection` → `ConfirmOfficialCorrection` advancing generation `1 -> 2` while enqueueing `cancel-*-1` and fencing `schedule-*-2` until cancel reconciliation, HTML rendering of unresolved duplicate-external-alert warning (`Earlier native outcome unresolved; duplicate external alerts cannot be ruled out.`), `CompleteTask` and `RecordSubmission` cancelling active registered operations without reactivation upon `ReopenAssessment`, `PreviewWithdrawal` → `ConfirmWithdrawal` cancelling linked task reminders, `UNSUPPORTED` and `FAILED` outbox states rendering honestly without marking delivered, and unique `(occurrence_id, generation, kind)` operation enumeration with 100% reconciled cancels.
  - **Scenario 2 (`FX-15: denied permission, unavailable adapter, honest in-app fallback, and ANE ID enumeration`)**: Verified ANE platform HTTP workspace (`openSyntheticPlatformAneWorkspace` + real POSIX custody + `ane_owned_journal_worker.fixture.cjs`) under denied permission (`popupsEnabled: false` → `POPUPS_DISABLED`, `0` popups sent) and unavailable adapter (`presentationAvailable: false` → `PRESENTATION_UNAVAILABLE`, `0` popups sent), exact `OVERDUE` / `DUE` / `UPCOMING` classification (`no delivery observation recorded.`), `AcknowledgeReminder` keeping `deliveryObserved = false`, single ANE popup presentation + closure (`CLOSED`), zero replay across host restart, and exact ANE `(occurrence, generation)` ID enumeration.
- **Affected P4 regression & integration suites (47/47 passed alongside FX-15)**:
  - `tests/portable/ane_platform_workspace_http.test.cjs` (5/5)
  - `tests/portable/assessment_reminder_integration.test.cjs` (12/12)
  - `tests/portable/integrated_plan_reminder_http.test.cjs` (1/1)
  - `tests/portable/integrated_workspace_http.test.cjs` (1/1)
  - `tests/portable/reminder_fallback.test.cjs` (8/8)
  - `tests/portable/reminder_reconciliation.test.cjs` (11/11)
  - `tests/portable/session_reminder_activation.test.cjs` (9/9)
  - `tests/portable/task_reminder_integration.test.cjs` (11/11)
  - Prior browser/keyboard accessibility evidence ([EV-0300](2026-12-12-EV-0300-p4-integrated-browser-pass.md), 20/20 Chromium) and full ordinary-user Windows ANE 9/9 evidence ([EV-0479](2026-12-15-EV-0479-ane-ev0477-complete-and-ane09-awarded.md)) remain valid without redundant replay.

## Bounded P4 closure adjudication (ADR-050 / ADR-076)

| Item | Bounded P4 Status | Evidence & Preserved Deferred Obligations |
| --- | --- | --- |
| `P4-M01` | Implemented & Verified | [EV-0298](2026-12-12-EV-0298-p4-planning-reconciliation-and-fx13-closure.md), `EV-0480` |
| `P4-M02` | Implemented & Verified | [EV-0298](2026-12-12-EV-0298-p4-planning-reconciliation-and-fx13-closure.md), `EV-0480` |
| `P4-M03` | Implemented & Verified (bounded ADR-050 ANE) | [EV-0382](2026-12-13-EV-0382-ane-reusable-desktop-verified.md), [EV-0395](2026-12-13-EV-0395-ane-automatic-tray-verified.md), [EV-0479](2026-12-15-EV-0479-ane-ev0477-complete-and-ane09-awarded.md) (ANE `9/9 = 100.0%`). **Installed/terminated-process & `TG02` six-group native obligations formally deferred to `P9`/`P10` under ADR-076.** |
| `P4-M04` | Implemented & Verified (`FX-15 / P4-C03` passed) | [EV-0294](2026-12-12-EV-0294-p4-actual-fallback-and-http.md), [EV-0296](2026-12-12-EV-0296-integrated-v16-reminder-workspace.md), [EV-0300](2026-12-12-EV-0300-p4-integrated-browser-pass.md), `EV-0480` (`FX-15` end-to-end) |
| `P4-M05` | Implemented & Verified (`20/20` browser + restart + `FX-15`) | [EV-0296](2026-12-12-EV-0296-integrated-v16-reminder-workspace.md), [EV-0298](2026-12-12-EV-0298-p4-planning-reconciliation-and-fx13-closure.md), [EV-0300](2026-12-12-EV-0300-p4-integrated-browser-pass.md), `EV-0480` |
| `P4-C01 / FX-13` | `passed` | [EV-0298](2026-12-12-EV-0298-p4-planning-reconciliation-and-fx13-closure.md) |
| **`P4-C02 / FX-14`** | **`unexecuted` (`deferred_to_p9_p10_under_ADR-076`)** | **No unearned credit awarded.** Installed closed-app (terminated-process), offline, denied, sleep/resume, retry, and `TG02` six-group native obligations preserved as mandatory `P9`/`P10` release gates. |
| `P4-C03 / FX-15` | `passed` | `EV-0480` (60/60 WSL tests across 9 suites + EV-0296/0298/0300 + ANE 9/9 EV-0479) |

## Earned count delta (Before → After)
- **P4 Milestones**: `2/5 (40.0%)` → **`5/5 (100.0%, +60.0 pp)`** implemented and verified at bounded ADR-050 / ADR-076 scope.
- **P4 Formal Checks**: `1/3 (33.3%)` → **`2/3 (66.7%, +33.3 pp)`** (`P4-C01/FX-13` passed, `P4-C03/FX-15` passed; **`P4-C02/FX-14` explicitly unexecuted & deferred to `P9`/`P10`** — no unearned credit).
- **Overall Original Delivery Checks**: `13/33 (39.4%)` → **`14/33 (42.4%, +3.0 pp)`**.
- **Packages Formally Closed (bounded P0–P4)**: `4/11 (36.4%)` → **`5/11 (45.5%, +9.1 pp)`**; Packages Started: `5/11 (45.5%)` → **`6/11 (54.5%)`** (**P5 unlocked under ADR-024 + ADR-076**).
- **Supplemental ANE**: `9/9 (100.0%)` retained. `AC 0/12`, `F 0/4`, `TG 0/8` unchanged.
- **Next Authorized Objective**: **`P5-M01` (`FX-16 / P5-C01`)** private document import, validation/quarantine, blob dedup, and scoped revision/anchor custody.
