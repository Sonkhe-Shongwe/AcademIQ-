# EV-0035 | Actual synthetic PDF/table and worker feasibility

Date 2026-12-10. Expected parent 038a9f5957204ac9c039e4e9877bacd20d8185e6. ADR-023 isolated synthetic A2/A5 only. Executed exact Python source in temporary Linux runtime, SHA-256 fec57ed50ffec3780e82b7e14d86cdfd1dd5404aa3b254bbd4151eb706c2c7d3, no installation, AI, private data, production code or paid services. Reproduce with existing permitted dependencies: python research/probes/ev0035_pdf_probe.py. [Actual result](2026-12-10-EV-0035-probe-results.json) contains fixture hashes and exact observed values. Python 3.13.5, pypdf 5.9.0, pdfplumber 0.11.9, ReportLab 4.4.9, Pillow 12.3.0. Existing runtime metadata and licence file locations inspected; exact full transitive licence text/redistribution audit pending (TG08). No packages redistributed.

14/14 assertions passed. Five generated files: two-page text/ruled table PDF, actual image-only PDF with one raster XObject, malformed binary, 65537-byte synthetic oversized input (not a valid PDF), valid nine-page PDF. Probe admission caps 65536 bytes and 8 pages are artificial safety test limits, not proposed product limits. Actual table geometry via pdfplumber, pypdf text extraction on second page. Three predetermined same-author gold rows exactly matched, including missing weight and TBA. These are raw string rows with page indices, not normalized official facts; gold defined before extractor in same script, not blind holdout. Two table rows have shared table bbox, not individual cell coordinates. Narrative row has page index only. Printed page 5 distinct from zero-based index 0. No candidate confirmed. Parent passes bytes by stdin to fixed child entrypoint; no untrusted shell or path argument. Synthetic stall and cancellation killed/terminated and reaped the child. This does not prove real parser timeout handling for hostile files, resource isolation or worker subtree cleanup. Parser errors collapsed into INVALID_PDF; no detailed error classification. No CPU/peak memory/review-time metrics, real scanned text/OCR, multi-column ambiguity, cross-module authorization, actual source/revision storage, native packaging or Windows test. Image-only fixture is a solid-color raster, not a scanned academic document. Unsupported no-text path validated only. Prior EV-0034 page-text accuracy remains separate. Full rights, security and runtime obligations remain open.

- PASS: actual PDF table first row
- PASS: actual PDF table missing weight
- PASS: actual second page narrative
- PASS: exact gold rows no extras
- PASS: table bounding boxes on page zero
- PASS: printed label not page index
- PASS: candidates not confirmed
- PASS: image XObject actually embedded
- PASS: actual image-only PDF unsupported
- PASS: malformed PDF refused
- PASS: oversized bytes refused
- PASS: page limit refused
- PASS: synthetic stalled worker killed and reaped
- PASS: synthetic cancellation reaps worker

Cumulative 178/178 assertion instances across EV-0031..0035 (not unique product checks). Partial TG03-E02/E03/E04/E05 evidence only, no full experiment group or gate closed. A5 drafts 4/4, formal 0/1; planning 4/8, product 0/12, foundation 0/4, P started 0/11. R0. Next prioritize TG07 exact native state/validator and recovery reconciliation, TG08 exact dependency/rights preflight and readiness route for indispensable Windows TG01/TG02; retain remaining TG03/TG04/TG05 limitations and avoid repetitive toy probes. A6 held.
