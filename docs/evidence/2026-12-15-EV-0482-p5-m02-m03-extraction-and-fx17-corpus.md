# EV-0482 | P5-M02 extraction & source anchors and P5-M03 `FX-17` held-out corpus evaluation (`P5-C02`)

## Summary

Implemented and verified **`P5-M02` (Extraction and source anchors)** and **`P5-M03` (Independent held-out corpus evaluation / `FX-17`, bounded portable `P5-C02`)**:

- **[document_extraction.cjs](../../src/portable/core/document_extraction.cjs)**:
  - `extractPagesFromBytes` & `extractSupportedDocument`: deterministic extractor parsing Markdown tables, pipe-delimited academic items, narrative dates (via [typed_time.cjs](../../src/portable/core/typed_time.cjs)), PDF text streams (including balanced-paren page headers and image-only detection), intra-document contradictions, and cross-revision contradictions against `previous_id`.
  - Flags missing values (`TBA`/`N/A`), ambiguous/unzoned local times (`LOCAL_UNRESOLVED`), intra-document / prior-revision contradictions (`CONFLICTING`), and image-only PDFs (`UNSUPPORTED`) explicitly without fabricating facts or mutating confirmed academic tables.
  - `openExtractionService`: executes `StartExtraction`, `ReviewCandidate` (`CONFIRM_FOR_REVIEW` / `REJECT` / `KEEP_UNKNOWN`, strictly refusing `CONFIRM_FOR_REVIEW` on non-`VALID` candidates with `CONFLICT`), and `ReopenCandidate` using atomic receipts (`IDEMPOTENCY_MISMATCH`), optimistic CAS `expectedVersions`, module scoping, and physical `.blob` SHA-256 verification.
- **Trusted storage wiring**: additive candidate/extraction methods in [revision_records.cjs](../../src/portable/core/revision_records.cjs) (`extractionTarget`, `recordExtraction`, `listExtractionJobs`, `candidatesWithAnchors`, `priorRevisionValidCandidates`, `reviewCandidate`, `reopenCandidate`, `candidateAffected`, `candidateVersion`) and [academic_records.cjs](../../src/portable/core/academic_records.cjs).
- **Frozen held-out synthetic corpus & independent evaluator**:
  - [p5_heldout_corpus_manifest.json](../../tests/portable/fixtures/p5_heldout_corpus_manifest.json) (`manifestSha256 = 2ffa1eccc906c2f2b7498dc0b03db2077505c87bd2d79156d775677916af5336`, `7` permitted synthetic documents across Markdown table `2500 bp`, narrative date, zoned `Africa/Johannesburg` instant, missing `TBA` / unzoned `16:00` local time, contradictory revision lineage + intra-document conflict, PDF text extraction, and image-only PDF).
  - [extraction_evaluator.cjs](../../src/portable/core/extraction_evaluator.cjs) (`verifyManifestIntegrity`, `evaluateExtractionCorpus`): independent field-level `TP/FP/FN`, precision/recall by field type, anchor exact-match rate, review-effort counts, wall-clock duration, and zero-fabrication confirmed-table check.

## Measured FX-17 Corpus & Test Results (`65/65` passed in WSL Ubuntu-24.04)

Executed in the isolated existing WSL Ubuntu-24.04 companion (`~/.academiq-p1-verification/ev0482-p5m02`, `Node v22.16.0`, `SQLite 3.49.1`, POSIX `0700`/`0600` custody) — **`65/65` checks passed (`0` failed, `0` skipped)**:

- **[p5_extraction_fx17.test.cjs](../../tests/portable/p5_extraction_fx17.test.cjs)** + [p5_document_import_fx16.test.cjs](../../tests/portable/p5_document_import_fx16.test.cjs) + [fx15_reminder_reconciliation.test.cjs](../../tests/portable/fx15_reminder_reconciliation.test.cjs): **`7/7` passed (`3,770.8 ms`)**:
  - `P5-M02` review & traceability (`1/1`): verified `StartExtraction`, idempotency, foreign-module `PERMISSION_DENIED`, refusal to confirm `MISSING`/`AMBIGUOUS` candidates (`CONFLICT`), `CONFIRM_FOR_REVIEW`, stale CAS `STALE_VERSION` rejection, `ReopenCandidate`, `KEEP_UNKNOWN`, full restart persistence, and untouched confirmed `assessment` rows.
  - `FX-17 / P5-M03` held-out corpus evaluation (`1/1`): verified `manifestIntegrity = true` (`7/7` digests), **`zeroFabricatedConfirmedFacts = true`**, **`wallTimeMs = 362.036`**, and exact measured accuracy:

| Metric / Field | TP | FP | FN | Precision | Recall | Anchor Exact-Match |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Overall (`7` documents) | `15` | `0` | `0` | `1.000` | `1.000` | `15/15 (100.0%)` |
| `assessment.weight_bp` | `7` | `0` | `0` | `1.000` | `1.000` | — |
| `assessment.due_date` | `7` | `0` | `0` | `1.000` | `1.000` | — |
| `document.text_layer` | `1` | `0` | `0` | `1.000` | `1.000` | — |

  - Review-effort proxy breakdown: `pendingValidForConfirm = 9`, `flaggedForManualResolution = 6`.
  - Regression suites run alongside `EV-0482`: `p5_document_import_fx16.test.cjs` (`3/3`), `fx15_reminder_reconciliation.test.cjs` (`2/2`), `revision_records.test.cjs` (`19/19`), `file_custody.test.cjs` (`22/22`), `source_records.test.cjs` (`17/17`).

## Scope Boundary & Earned Credit Delta (Before → After)

- **Scope boundary**: Bounded portable synthetic scope only. Full `TG03` target worker packaging/memory measurements (`TG03-E05`, `P5-M04`) and owner-reviewed production accuracy thresholds remain open.
- **P5 Milestones**: `1/5 (20.0%)` → **`3/5 (60.0%, +40.0 pp)`** implemented & verified (`P5-M01`, `P5-M02`, `P5-M03`).
- **P5 Formal Checks**: `1/3 (33.3%)` → **`2/3 (66.7%, +33.3 pp)`** (`P5-C01 / FX-16` and `P5-C02 / FX-17` bounded portable passed).
- **Overall Original Delivery Checks**: `15/33 (45.5%)` → **`16/33 (48.5%, +3.0 pp)`** (`5/11` closed packages unchanged).
- **Next Authorized Objective**: **`P5-M04` (`Bounded document worker and manual fallback` / `FX-18 / P5-C03`)** — isolated child extraction worker with timeout/cancellation/reap, malformed/forged/cross-scope output rejection, manual fallback, and zero raw path leakage.
