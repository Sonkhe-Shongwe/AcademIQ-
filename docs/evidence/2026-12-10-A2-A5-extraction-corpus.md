# EV-0034 | Synthetic document extraction and source-anchor feasibility

Date 2026-12-10. Expected parent d7f3289788f30d42ff39bc3214424086abac74a9. ADR-023 isolated A2/A5 only. R0; no production implementation, private documents, AI, provider, installation or native execution. Original 14 synthetic document-revision page-text fixtures and 27 gold candidate records fixed in a separate tool receipt before writing extractor; same author saw the gold, not blind holdout or independent reviewer. Exact [corpus](../../research/probes/ev0034_gold_corpus.json) SHA-256 846489b5066bd7507eaacbe72fd0a0f0147e39d8e7a2870889a280365ba20898; [source](../../research/probes/ev0034_extraction_probe.cjs) SHA-256 1159b0e70bff48f9a7c40e11de97928646aa5badde528c90edcfcf3158f7a66d. Executed using connector ECMAScript new Function; [actual results](2026-12-10-EV-0034-probe-results.json). Node reproduction command: node research/probes/ev0034_extraction_probe.cjs (not executed here).

32/32 assertions passed, 0 failed. Exact match includes source, revision, module, entity, field, status, typed value, zero-based page and line. Counts are candidate records including explicit unknown/invalid states, not confirmed facts. Gold is small, curated and authored before this implementation; no generalization or independently blinded accuracy claim.

| Field | TP | FP | FN | Precision | Recall |
| --- | ---: | ---: | ---: | ---: | ---: |
| due | 13 | 0 | 0 | 100.0% | 100.0% |
| weight | 10 | 0 | 0 | 100.0% | 100.0% |
| objective | 4 | 0 | 0 | 100.0% | 100.0% |
| all | 27 | 0 | 0 | 100.0% | 100.0% |

- PASS: exact fixture D01 r1
- PASS: exact fixture D02 r1
- PASS: exact fixture D03 r1
- PASS: exact fixture D04 r1
- PASS: exact fixture D05 r1
- PASS: exact fixture D06 r1
- PASS: exact fixture D07 r1
- PASS: exact fixture D07 r2
- PASS: exact fixture D08 r1
- PASS: exact fixture D09 r1
- PASS: exact fixture D10 r1
- PASS: exact fixture D11 r1
- PASS: exact fixture D12 r1
- PASS: exact fixture D13 r1
- PASS: no duplicate candidate identities
- PASS: all candidates unconfirmed
- PASS: all anchors in exact document revision
- PASS: printed page label distinct from index
- PASS: missing weight flagged without invented zero
- PASS: explicit zero weight retained
- PASS: same revision conflict flagged
- PASS: image marker explicitly unsupported
- PASS: misleading example not extracted
- PASS: unresolved local time has no instant
- PASS: invalid calendar date rejected
- PASS: ambiguous slash date unresolved
- PASS: revision change visible without replacing old
- PASS: wrong module authorization denied
- PASS: malformed page shape refused
- PASS: oversized page count refused
- PASS: oversized line refused
- PASS: toy extraction and failure leave confirmed snapshot unchanged

Prior A2.2 guarded page-text baseline 9/10 exact records, 0 FP, 1 FN; different corpus and field scope, not controlled improvement comparison. EV-0031 actual pypdf one-page extraction remains distinct. This batch is page text with pipe-separated table-like rows, not actual PDF ingestion/table geometry, OCR, image processing, independent document authority verification or sandbox test. Page/line anchors are fixture positions; no real PDF coordinates. Image-only case is explicit text marker, not actual scanned page. Scope and size guards are toy function checks, not security proof. No worker lifecycle, malformed binary, actual parsing/CPU/memory/review-time measurements, or durable revision/candidate store. Confirmed snapshot is not connected to extractor; unchanged by construction. Standalone forged structured lines may still yield unconfirmed candidates. Date/weight recognition limited to patterns supported; missing fields are flags, not invented candidate anchors. Prior 132 assertion instances retained; cumulative 164/164 passed. TG03-E01/E02/E03/E04 partial evidence only, E05 unexecuted; all eight gates open, 37 full cases incomplete. A5 4/4 drafts, formal 0/1; planning 4/8; product 0/12, foundation 0/4, P started 0/11. Next actual PDF/table extraction with frozen original synthetic gold and bounded worker/negative cases, then remaining gate disposition and target evidence. A6 held.
