# EV-0484 | ADR-077 bounded P5 closure (TG03 target obligations deferred to P9/P10) and P6-M01..M03 (`FX-19` / `FX-20`) implementation

## Summary

1. **`ADR-077` Bounded P5 Closure & Release-Gate Deferral**:
   - Reconciled owner-approved bounded `P5` (`Documents and evidence review`) closure across all **`5/5 (100.0%)` portable milestones** (`P5-M01..M05`) and **`3/3 (100.0%)` portable formal checks** (`P5-C01 / FX-16` [EV-0481](2026-12-15-EV-0481-p5-m01-document-import-and-fx16-closure.md), `P5-C02 / FX-17` [EV-0482](2026-12-15-EV-0482-p5-m02-m03-extraction-and-fx17-corpus.md), `P5-C03 / FX-18` [EV-0483](2026-12-15-EV-0483-p5-m04-m05-worker-fx18-and-integrated-review.md)).
   - Formally deferred target-specific worker packaging, target resource measurements (`TG03-E05`), and owner-reviewed production corpus accuracy certification (`TG03`) to `P9`/`P10` integration and packaging release gates as mandatory outstanding obligations without awarding unearned `TG03` credit or relaxing existing quality/security rules.
   - Closed packages advance **`5/11 (45.5%) -> 6/11 (54.5%, +9.1 pp)`** (`P0`–`P5` bounded closed), unblocking direct progression into **`P6` (`Academic updates and revisions`)**.

2. **Direct Progression into `P6`: `P6-M01..M03` (`FX-19 / P6-C01` & `FX-20 / P6-C02`)**:
   - Implemented **[academic_updates.cjs](../../src/portable/core/academic_updates.cjs)** (`academicUpdatesPort`, `openAcademicUpdateService`, `computeChangeSetDigest`) and wired it into **[academic_records.cjs](../../src/portable/core/academic_records.cjs)** on existing `v9+` `change_set`, `assessment`, `assessment_revision`, `assessment_status_event`, `personal_target`, `task`, and `study_session` tables:
     - `previewChangeSet` (`P6-M01`): builds typed `UPDATE_ASSESSMENT` and `ADD_ASSESSMENT` diffs with exact `source_id`/`revision_id`/`anchor_id`/`page_index`/`printed_label` provenance, flags intra-group conflicts (`CONFLICTING`), `MISSING`, `AMBIGUOUS`, and `UNSUPPORTED` items without modifying confirmed facts, and computes read-only `protectedWorkSummary` (personal targets, completed tasks, locked study sessions).
     - `setChangeDecision` & `rejectChangeSet` (`P6-M02`): enforces a hard **`CONFLICT` block** refusing `ACCEPT` on conflicting/missing/ambiguous/unsupported items while permitting `KEEP_MANUAL` / `REJECT` / full `RejectChangeSet` leaving confirmed academic records untouched.
     - `confirmChangeSet` & `previewCorrection` (`P6-M03`): verifies canonical `previewDigest` and optimistic `baseVersions` + `changeSet` version, commits reviewed updates and new assessments in **one atomic transaction and `domain_event`**, enforces idempotent receipt replay (`IDEMPOTENCY_MISMATCH` on mismatch) and `STALE_VERSION` rejection, keeps `personal_target`, `COMPLETED` tasks, and locked `study_session` intervals unchanged, and supports superseding `PreviewCorrection` revisions preserving complete prior revision history.

## Measured WSL Verification Results (`61/61` passed, `0` failed, `0` skipped)

Executed in the isolated existing WSL Ubuntu-24.04 companion (`~/.academiq-p1-verification/ev0484-p6m01-m03`, `Node v22.16.0`, `SQLite 3.49.1`, real POSIX `0700`/`0600` custody):

1. **`node --test tests/portable/p6_academic_updates_fx19_fx20.test.cjs tests/portable/p5_bounded_worker_fx18.test.cjs tests/portable/p5_extraction_fx17.test.cjs tests/portable/p5_document_import_fx16.test.cjs`** — **`13/13` passed (`2,857.47 ms`)**:
   - `p6_academic_updates_fx19_fx20.test.cjs` (`2/2`):
     - `FX-19` (`1/1`): verified `A1` `2027-02-01` vs conflicting `2027-02-03`/`2027-02-04`, missing `TBA`, and ambiguous time `16:00`; hard `CONFLICT` refusal on `ACCEPT`; `KEEP_MANUAL`/`REJECT`/`RejectChangeSet` preserving `A1` `revision_no = 1` (`2027-02-01`).
     - `FX-20` (`1/1`): verified atomic `A1` revision 2 (`2027-02-03`) + new `O2` (`20%`, `2027-02-10`) commit, preserved `personal_target` (`2027-01-30`), preserved `COMPLETED` task & locked `study_session`, idempotent replay + `IDEMPOTENCY_MISMATCH`, `STALE_VERSION` rejection, `PreviewCorrection` revision 3 (`2027-02-05`) retaining `[1, 2, 3]`, and cold SQLite restart persistence.
   - `p5_bounded_worker_fx18.test.cjs` (`6/6`), `p5_document_import_fx16.test.cjs` (`3/3`), `p5_extraction_fx17.test.cjs` (`2/2`, `FX-17` `15 TP / 0 FP / 0 FN`, `15/15` anchors, `638.558 ms`).
2. **`node tests/portable/assessment_records.test.cjs`** — **`P2_ASSESSMENT_FOUNDATION_PASSED 17` (`17/17`)** (zero regression in P2 assessment/review storage).
3. **`node tests/portable/revision_records.test.cjs`** — **`P1_M03_REVISION_PASSED 19` (`19/19`)**.
4. **`node tests/portable/personal_target.test.cjs`** — **`TOTAL 12` (`12/12`)**.

## Earned Credit Delta (Before → After) & Next Work

- **Packages Formally Closed**: `5/11 (45.5%)` → **`6/11 (54.5%, +9.1 pp)`** (`P5` closed under `ADR-077` with target `TG03-E05` & production corpus accuracy obligations explicitly deferred to `P9`/`P10`).
- **P6 Milestones (`Academic updates and revisions`)**: `0/5 (0.0%)` → **`3/5 (60.0%, +60.0 pp)`** implemented & verified (`P6-M01`, `P6-M02`, `P6-M03`).
- **P6 Formal Checks**: `0/3 (0.0%)` → **`2/3 (66.7%, +66.7 pp)`** (`P6-C01 / FX-19`, `P6-C02 / FX-20`).
- **Overall Original Delivery Checks**: `17/33 (51.5%)` → **`19/33 (57.6%, +6.1 pp)`**.
- **Scope Limitations**: `TG03` remains `open` in [A5_TECHNICAL_GATE_PLAN.json](../implementation/A5_TECHNICAL_GATE_PLAN.json); target-specific worker packaging, resource benchmarks (`TG03-E05`), and production corpus accuracy certification are deferred as mandatory `P9`/`P10` obligations alongside `P4-C02 / FX-14` and `TG02`.
- **Next Actionable Objective**: **`P6-M04` (`Recoverable reminder reconciliation` / `FX-21` / `P6-C03`)** + **`P6-M05` (`Integrated academic update journey` in HTTP/Chromium browser)** — crash/restart uncertain reminder intent recovery, no blind reschedule, separate native observation, and end-to-end change-review UI.
