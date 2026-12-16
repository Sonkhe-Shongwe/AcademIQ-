# EV-0486 | ADR-078 Bounded P6 Closure & P7 Curriculum Coverage (`P7-M01..M04` / `FX-22`, `FX-23`, `FX-24`)

- Date: 2026-12-16
- Branch / Expected Parent HEAD: `main` / `1f6be9351ca57784d8fab22446d97151eefd50da`
- Governing Authority: `ADR-024` + `ADR-076` + `ADR-077` + **`ADR-078`**; `R0` additional cost
- Scope: **Bounded portable** (`Node v22.16.0`, `SQLite 3.49.1`, HTTP loopback, `Playwright 1.57.0` + `Chromium 143.0.7499.4` in WSL Ubuntu-24.04)

## 1. ADR-078 Bounded P6 Closure (`6/11 -> 7/11` Closed Packages)

Per explicit owner approval based on [EV-0485](2026-12-16-EV-0485-p6-m04-m05-fx21-reconciliation-and-integrated-updates.md) (`5/5` portable milestones `P6-M01..M05` and `3/3` portable checks `P6-C01 / FX-19`, `P6-C02 / FX-20`, `P6-C03 / FX-21`):

- **Bounded `P6` (`Academic updates and revisions`) is formally closed** (`accepted` at bounded portable scope in [A5_DELIVERY_MATRIX.json](../implementation/A5_DELIVERY_MATRIX.json#L382-L420)).
- **Deferred mandatory `P9`/`P10` obligations**: Remaining target-specific `TG02`, `TG04`, and ordinary-user Windows acceptance obligations are explicitly deferred to the applicable mandatory `P9`/`P10` gates (`no unearned target/gate credit`, zero relaxation of original acceptance requirements), since they are not prerequisites for `P7`.

## 2. P7 Curriculum Coverage Deliverables (`P7-M01..M04`)

1. **`P7-M01` & `P7-M02` Core Curriculum Engine & SQLite v17 Migration (`FX-22` / `FX-23`)**:
   - [curriculum_records.cjs](../../src/portable/core/curriculum_records.cjs): Added **v17** additive STRICT SQLite tables (`curriculum_item`, `curriculum_revision`, `curriculum_edge`, `coverage_event`) with append-only revision/coverage triggers, active edge uniqueness, and foreign keys aligned with [A5_PHYSICAL_MODEL.json](../implementation/A5_PHYSICAL_MODEL.json). Implemented `curriculumPort` and `openCurriculumService(store, workspaceId)` with durable `operation_receipt` idempotency, strict `expectedVersions` checks, cross-module `evidence_link` and edge rejection (`CONFLICT` / `PERMISSION_DENIED`), acyclic `CONTAINS` enforcement while allowing multi-parent shared objectives and `RELATED` edges, non-mutating `PreviewCurriculumRevision`, atomic `ConfirmCurriculumRevision` preserving stable IDs and prior coverage applicability (`PRIOR_REVISION_ONLY`), archive/restore with history retention, and explicit `scopeKnown` / `denominatorKnown` (`null` denominator/ratio when unknown) with zero fabricated mastery/grade fields.
   - [sqlite_store.cjs](../../src/portable/core/sqlite_store.cjs) & [academic_records.cjs](../../src/portable/core/academic_records.cjs): Added `curriculumMigrations` (`v17`) and `openCurriculumStore` / `curriculumPort` wiring while keeping all existing `v1..v16` migration ledgers untouched.

2. **`P7-M03` & `P7-M04` Accessible Curriculum Outline UI & Browser Journey (`FX-24`)**:
   - [curriculum_ui.cjs](../../src/portable/workspace/curriculum_ui.cjs), [views.cjs](../../src/portable/workspace/views.cjs), & [server.cjs](../../src/portable/workspace/server.cjs): Built `isCurriculumAction` and `renderCurriculum` (zero `<script>` tags, keyboard-navigable outline, explicit unknown-scope denominator status banner, `"Coverage is not mastery or a grade."`, explicit `"Optional spatial Curriculum Explorer (EX-01) is not enabled and is evaluated separately."`, deduplicated shared-objective markers, source anchor provenance citations, coverage/revision/archive-restore forms, and HMAC-signed `openCurriculumWorkspace`). Also moved `checked()` helper in `server.cjs` above curriculum/legacy dispatch with stale-version verification.
   - [p7_curriculum_fx22_fx23.test.cjs](../../tests/portable/p7_curriculum_fx22_fx23.test.cjs), [p7_curriculum_browser_host.cjs](../../tests/portable/p7_curriculum_browser_host.cjs), & [p7_curriculum_browser.py](../../tests/portable/p7_curriculum_browser.py): Verified `FX-22`, `FX-23`, and `FX-24` / `P7-M04` end-to-end.

## 3. Exact Verification Output (`task-1271`, exit code `0`, `82/82` checks passed, `0` failed, `0` skipped)

Executed in fresh isolated WSL Ubuntu-24.04 directory `~/.academiq-p1-verification/ev0486-p7-curriculum` (`Node v22.16.0`, `SQLite 3.49.1`, `Playwright 1.57.0`, `Chromium 143.0.7499.4`):

1. `node --test tests/portable/p7_curriculum_fx22_fx23.test.cjs tests/portable/p6_reminder_reconciliation_fx21.test.cjs tests/portable/p6_academic_updates_fx19_fx20.test.cjs tests/portable/p5_bounded_worker_fx18.test.cjs tests/portable/fx15_reminder_reconciliation.test.cjs` — **14/14 passed** (`0` failed, `0` skipped, `3,654.31 ms`): `FX-15` (2), `P5-M04/FX-18` (6), `FX-19/FX-20` (2), `FX-21` (2), `FX-22` (1), `FX-23` (1).
2. `node tests/portable/sqlite_store.test.cjs` — **26/26 passed** (`passed: 26, failed: 0`).
3. `node tests/portable/assessment_records.test.cjs` — **17/17 passed** (`P2_ASSESSMENT_FOUNDATION_PASSED 17`).
4. `python3 tests/portable/p6_academic_update_browser.py` (`Chromium 143.0.7499.4`) — **13/13 passed** (`P6_ACADEMIC_UPDATE_BROWSER_PASSED 13`).
5. `python3 tests/portable/p7_curriculum_browser.py` (`Chromium 143.0.7499.4`) — **12/12 passed** (`P7_CURRICULUM_BROWSER_PASSED 12`).

## 4. Earned Progress & Explicitly Open Obligations

- **Closed packages**: `6/11 (54.5%)` → **`7/11 (63.6%, +9.1 pp)`** (`P6` bounded closed under **`ADR-078`**).
- **`P7` (`Curriculum coverage`)**:
  - Implemented & verified milestones: `0/4 (0%)` → **`4/4 (100.0%, +100.0 pp)`** (`P7-M01..M04` at bounded portable scope).
  - Formal checks: `0/3 (0%)` → **`3/3 (100.0%, +100.0 pp)`** (`P7-C01 / FX-22`, `P7-C02 / FX-23`, `P7-C03 / FX-24` bounded portable; `EX-01` omitted / not evaluated and never counted as a pass for `EX-01`).
- **Overall Delivery Checks**: `20/33 (60.6%)` → **`23/33 (69.7%, +9.1 pp)`**.
- **Retained Open Obligations (Zero Unearned Credit)**: Target-specific `TG02`, `TG03`, `TG04`, `TG05`, ordinary-user non-WSL Windows acceptance for P4–P7, exploratory `EX-01` / `EX-02`, and formal `AC-01..AC-12` / `F-01..F-04` remain unexecuted/deferred to their applicable gates.
