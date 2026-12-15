# EV-0481 | P5-M01 private staged document import, quarantine, and anchor custody (`FX-16 / P5-C01`)

## Implementation Summary

Implemented trusted-core **P5-M01 (`FX-16 / P5-C01`)** private document import, validation/quarantine, blob deduplication, and scoped anchor/evidence custody without schema migration or unapproved filesystem path exposure:

- **[document_import.cjs](../../src/portable/core/document_import.cjs)**:
  - `createSelectionRegistry()`: maps opaque `fileSelectionHandle` (`^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$`) to buffered bytes and media types; strictly rejects path separators, traversal (`..`, `/`, `\`, `:`, `\0`), invalid handles (`INVALID_INPUT`), or unregistered handles (`PERMISSION_DENIED`).
  - `validateDocumentBytes(bytes, mediaType)`: validates `application/pdf` (`%PDF-1.` / `%PDF-2.` header and `%%EOF` marker), `text/plain`, and `text/markdown` (strict fatal UTF-8 decode, non-whitespace content, zero NUL bytes), rejecting `0`-byte (`EMPTY_DOCUMENT`), `> 8,388,608`-byte (`SIZE_LIMIT`), executables (`MZ`, `\x7fELF`, `#!` -> `EXECUTABLE_REJECTED`), malformed PDF (`MALFORMED_PDF`), malformed UTF-8/NUL text (`MALFORMED_TEXT`), and unsupported media types (`UNSUPPORTED_MEDIA_TYPE`).
  - `openDocumentImporter(store, custodyRoot, workspaceId, selectionRegistry)`:
    - `importDocument(...)`: enforces A5 `ImportDocument` schema, `operation_receipt` idempotency (`IDEMPOTENCY_MISMATCH`), optimistic `expectedVersions`, and active module/source association (`PERMISSION_DENIED`). Rejects empty/oversized inputs cleanly before DB mutation; records non-empty invalid or digest-mismatched payloads in `document_blob` with `state = 'QUARANTINED'`, `storage_key = 'quarantine-' + sha256`, and `0` `source_revision` rows (refusing future silent promotion to `AVAILABLE`); promotes valid payloads through POSIX `file_custody.cjs` (`0700`/`0600`), deduplicates physical storage strictly per `(workspace_id, sha256)`, and creates/reuses module-scoped `source_revision` lineage (`previous_id`).
    - `registerAnchor(...)` & `anchorsForRevision(...)`: registers and queries zero-based `pageIndex` (e.g., `0`) and `printedLabel` (e.g., `'5'`) anchors + module-scoped `evidence_link` rows only against verified `AVAILABLE` blobs with intact physical `.blob` custody.
    - `verifyNoDanglingReferences()`: verifies every `AVAILABLE` `document_blob` has an intact physical `.blob` file matching `byte_length` + `sha256` and every `source_revision` references an `AVAILABLE` blob.
- **Trusted core wiring**: additive trusted methods on [revision_records.cjs](../../src/portable/core/revision_records.cjs) (`quarantine`, `registerAnchor`, `anchorsForRevision`, `blobInventory`, optional `mediaType`) and [academic_records.cjs](../../src/portable/core/academic_records.cjs).

## Verification Results (`63/63` passed in WSL Ubuntu-24.04)

Executed in the isolated existing WSL Ubuntu-24.04 companion (`~/.academiq-p1-verification/ev0481-p5m01`, `Node v22.16.0`, `SQLite 3.49.1`, real `0700`/`0600` POSIX custody) — **63/63 checks passed (`0` failed, `0` skipped)**:

- **[p5_document_import_fx16.test.cjs](../../tests/portable/p5_document_import_fx16.test.cjs)** + **[fx15_reminder_reconciliation.test.cjs](../../tests/portable/fx15_reminder_reconciliation.test.cjs)**: **`5/5` passed** (`3,301.4 ms`, `0` failed, `0` skipped):
  - `validateDocumentBytes` positive/negative format & executable checks (`1/1`).
  - `FX-16` v16 test (`1/1`): two synthetic revisions (`rev1 -> rev2` with `previous_id`), idempotency + `IDEMPOTENCY_MISMATCH`, identical-module byte repeat (`reused: true`), shared-source `S1` across distinct modules `M1`/`M2` (1 deduplicated `document_blob`, distinct `source_revision`, distinct `source_anchor` & `evidence_link` with `pageIndex: 0`, `printedLabel: '5'`, cross-module isolation `M3`, restart persistence, `PRAGMA integrity_check` & `foreign_key_check` clean).
  - `FX-16` v7 test (`1/1`): malformed PDF, `MZ` executable, and digest mismatch quarantined (`QUARANTINED`, `0` revisions, no physical `.blob`, promotion conflict blocked), path-traversal/raw handles/unassociated module/empty/oversized rejected, physical `.blob` deletion caught fail-closed by `verifyNoDanglingReferences()` & `registerAnchor()`.
  - `FX-15` P4 regression (`2/2`): passed unchanged after additive `academic_records.cjs`/`revision_records.cjs` wiring.
- **Affected custody/revision/source regressions (all passed alongside P5-M01)**:
  - `tests/portable/revision_records.test.cjs`: **`19/19`** (`P1_M03_REVISION_PASSED 19`)
  - `tests/portable/file_custody.test.cjs`: **`22/22`** (`failed: 0`)
  - `tests/portable/source_records.test.cjs`: **`17/17`** (`P1_M03_SOURCE_SLICE_PASSED 17`)

## Earned Count Delta (Before → After)

- **P5 Milestones**: `0/5 (0.0%)` → **`1/5 (20.0%, +20.0 pp)`** implemented & verified (`P5-M01`).
- **P5 Formal Checks**: `0/3 (0.0%)` → **`1/3 (33.3%, +33.3 pp)`** (`P5-C01 / FX-16` passed).
- **Overall Original Delivery Checks**: `14/33 (42.4%)` → **`15/33 (45.5%, +3.0 pp)`**.
- **Packages Closed**: `5/11 (45.5%)` unchanged (P0–P4 bounded closed; P5 `1/5` in progress).
- **Next Authorized Objective**: **`P5-M02` (`FX-17 / P5-C02`)** extraction and source anchors (`extraction_job` + deterministic synthetic extractor + `fact_candidate` reviewable candidates & `source_anchor` traceability, plus frozen synthetic evaluation scaffolding).
