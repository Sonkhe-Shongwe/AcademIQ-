# EV-0483 | P5-M04 bounded document worker (`FX-18` / `P5-C03`) and P5-M05 integrated source review UI & browser journey

## Summary

Implemented and verified **`P5-M04` (`Bounded document worker and manual fallback` / `FX-18` / `P5-C03` at bounded portable scope)** and **`P5-M05` (`Integrated source review journey` in live workspace HTTP + real Chromium Playwright)**:

- **Trusted job lifecycle storage** ([revision_records.cjs](../../src/portable/core/revision_records.cjs) & [academic_records.cjs](../../src/portable/core/academic_records.cjs)):
  - Added `jobById`, `beginExtractionJob`, `finalizeExtractionJob`, `cancelExtractionJob`, and `reconcileInterruptedJobs` with explicit `RUNNING -> SUCCEEDED | PARTIAL | FAILED | CANCELLED | TIMED_OUT` transitions, atomic `operation_receipt` + `domain_event` recording, optimistic versioning, and `manualFallbackRequired` flags.
- **Isolated child worker & bounded coordinator**:
  - **[document_extraction_worker.cjs](../../src/portable/core/document_extraction_worker.cjs)**: stdin-to-stdout child extraction worker operating strictly on in-memory bytes (`MAX_STDIN_BYTES = 16 MiB`, `sha256` digest check) with zero SQLite handles, zero custody paths, and zero network access.
  - **[document_worker_coordinator.cjs](../../src/portable/core/document_worker_coordinator.cjs)** (`openBoundedExtractionCoordinator`, `containsPrivatePath`, `validateWorkerOutput`):
    - Enforces configurable `timeoutMs` (`5000 ms` default), `maxStdoutBytes` (`2 MiB` default), `CancelJob` abort, `SIGTERM` -> `SIGKILL` escalation, and OS process reaping verified via `ESRCH`.
    - Rejects prototype-polluting keys, job/revision/scope mismatches, cross-scope candidates, forged page indexes or ungrounded snippets (`locator.raw` / `locator.excerpt`), private path leakage (`containsPrivatePath`), and discards child `stderr`.
    - On coordinator startup, transitions crash-interrupted `RUNNING` jobs to `FAILED` (`INTERRUPTED_RESTART`, `manualFallbackRequired = true`, `recoveredAfterRestart = true`) without altering confirmed assessments.
- **Integrated workspace source review UI** ([document_review_ui.cjs](../../src/portable/workspace/document_review_ui.cjs), [views.cjs](../../src/portable/workspace/views.cjs), [server.cjs](../../src/portable/workspace/server.cjs)):
  - Exposed `openDocumentReviewWorkspace(...)` and `renderDocumentReview(...)` over signed HMAC form tickets: opaque staged handle import (`ImportDocument`), bounded child extraction (`StartExtraction`), evidence-state-gated review decisions (`ReviewCandidate` hiding `CONFIRM_FOR_REVIEW` on non-`VALID` items), `ReopenCandidate`, explicit manual-fallback guidance (`#manual-assessment-fallback`), and unchanged confirmed assessments. Backward compatibility of existing P1–P4 workspace profiles is preserved cleanly.

## Measured WSL Verification Results (`90/90` passed, `0` failed, `0` skipped)

Executed in the isolated existing WSL Ubuntu-24.04 companion (`~/.academiq-p1-verification/ev0483-p5m04-m05`, `Node v22.16.0`, `SQLite 3.49.1`, real POSIX `0700`/`0600` custody, `Chromium 143.0.7499.4`):

1. **`node --test tests/portable/p5_bounded_worker_fx18.test.cjs tests/portable/p5_extraction_fx17.test.cjs tests/portable/p5_document_import_fx16.test.cjs tests/portable/fx15_reminder_reconciliation.test.cjs`** — **`13/13` passed (`4,728.07 ms`)**:
   - `p5_bounded_worker_fx18.test.cjs` (`6/6`): bounded worker happy path + `ESRCH` reap + idempotent replay + `IDEMPOTENCY_MISMATCH`; worker timeout (`250 ms`) -> `TIMED_OUT` + reap + manual `RegisterAssessment` fallback; live `CancelJob` termination -> `CANCELLED` + reap; adversarial worker rejections (forged excerpt, cross-module output, stdout flood kill/reap, custody-path `stderr`/payload rejection); `>8 MiB` / path-traversal / `MZ` executable / cross-module `StartExtraction` rejection; cold crash-restart recovery of `RUNNING -> FAILED`.
   - `p5_extraction_fx17.test.cjs` (`2/2`): `P5-M02` review/CAS + `FX-17` corpus (`15 TP / 0 FP / 0 FN`, `15/15` anchors, `zeroFabricatedConfirmedFacts = true`, `1,011.291 ms`).
   - `p5_document_import_fx16.test.cjs` (`3/3`): `FX-16` document validation, quarantine, dedup, and restart persistence.
   - `fx15_reminder_reconciliation.test.cjs` (`2/2`): `FX-15` reminder reconciliation and fallback.
2. **`node tests/portable/revision_records.test.cjs`** — **`P1_M03_REVISION_PASSED 19` (`19/19`)**.
3. **`node tests/portable/file_custody.test.cjs`** — **`22/22` passed (`0` failed)**.
4. **`node tests/portable/source_records.test.cjs`** — **`P1_M03_SOURCE_SLICE_PASSED 17` (`17/17`)**.
5. **`node tests/portable/integrated_workspace_http.test.cjs`** — **`1/1` passed (`3,004.50 ms`)** (zero regression in P1–P4 HTTP/HTML workspace).
6. **`python3 tests/portable/p5_document_review_browser.py`** (`Chromium 143.0.7499.4` + [p5_document_review_browser_host.cjs](../../tests/portable/p5_document_review_browser_host.cjs)) — **`P5_DOCUMENT_REVIEW_BROWSER_PASSED 18` (`18/18`)**:
   - Keyboard navigation & visible focus outline, zero `<script>` tags, zero `pageerror`s, `ImportDocument` without raw paths, bounded extraction (`SUCCEEDED`, `Page index 0 · Printed label 5`), `CONFIRM_FOR_REVIEW`, `REJECT`, `ReopenCandidate`, `KEEP_UNKNOWN` with non-`VALID` confirm hidden, image-only PDF (`UNSUPPORTED` + manual fallback guidance), manual `RegisterAssessment` fallback leaving baseline `A0` unchanged, full cold-restart persistence, and `390x844` responsive layout with zero horizontal overflow or private path leakage in HTML DOM.

## Scope Boundary & Earned Credit Delta (Before → After)

- **Scope boundary**: `P5-C03 / FX-18` and `P5-M04..M05` are verified at **bounded portable synthetic scope**. Full `TG03` target worker packaging/resource benchmarks (`TG03-E05`), owner-reviewed empirical corpus accuracy thresholds, and formal bounded P5 closure adjudication remain open before progressing to `P6`.
- **P5 Milestones**: `3/5 (60.0%)` → **`5/5 (100.0%, +40.0 pp)`** implemented & verified at bounded portable scope (`P5-M01`..`P5-M05`).
- **P5 Formal Checks**: `2/3 (66.7%)` → **`3/3 (100.0%, +33.3 pp)`** at bounded portable scope (`P5-C01 / FX-16`, `P5-C02 / FX-17`, `P5-C03 / FX-18`).
- **Overall Original Delivery Checks**: `16/33 (48.5%)` → **`17/33 (51.5%, +3.0 pp)`**; closed packages unchanged at **`5/11 (45.5%)`**.
- **Next Actionable Objective**: Adjudicate formal bounded P5 closure (`P5` closure review + `TG03` portable-vs-target disposition under `ADR-024` / `ADR-076`) or execute applicable `TG03-E05` target worker checks before entering `P6` (`Academic updates and revisions`).
