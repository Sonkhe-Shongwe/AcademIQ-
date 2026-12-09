# EV-0008 | A2 initial feasibility

Date: 2026-12-09. Expected parent: 20b2a71decdd7c52054f0dee26fe5ecc4d7c6335. Owner continuation after A1 review recommendation interpreted as accepting requirements baseline and authorizing A2 feasibility only. 12 mandatory check families adopted for planning, 0 passed; exact thresholds and fixtures not yet adopted, EX-01/02 exploratory. No product or foundation acceptance gained.

[Initial report](../research/A2_INITIAL_FEASIBILITY_2026-12-09.md), [reproduction script](../../research/feasibility/a2_synthetic_probe.py). Exact executed temporary script SHA-256: f742a17a7aa13bfe5347906ad5e91b2844287e6c94be31fd726a1aa103696d66; Git blob expected 1a7712caf97d5e34778fec3b5f0ed98fe0d75947. Command: python /tmp/academiq-a2/probe.py (ephemeral ChatGPT Linux environment, not owner machine). Reproduce with python research/feasibility/a2_synthetic_probe.py in an environment already containing the recorded packages. No automatic dependency install. PyMuPDF is comparison only; no product dependency adopted. ReportLab 4.4.9, Pillow 12.3.0. Script fixture generated in memory; timing and file byte count may vary. No user documents, paid calls, OCR, installations or application implementation.

Observed stdout:

```json
{
  "environment": "Linux-6.18.64-x86_64-with-glibc2.41",
  "python": "3.13.5",
  "sqlite": "3.46.1",
  "fixture_bytes": 4491,
  "parser_results": {
    "pypdf": {"version": "5.9.0", "pages": 3, "text_facts": 9, "image_page_empty": true, "median_ms": 1.41},
    "pdfplumber": {"version": "0.11.9", "pages": 3, "text_facts": 9, "image_page_empty": true, "median_ms": 5.49},
    "PyMuPDF": {"version": "1.26.7", "pages": 3, "text_facts": 9, "image_page_empty": true, "median_ms": 1.07}
  },
  "table_exact": true,
  "scheduler_checks": 3,
  "sqlite_checks": 3
}
```

Process exit 0. Text facts means expected substrings on expected pages only. Empty image-only page is a known limitation. No claim of general parser accuracy, semantic mapping, OCR, full scheduler correctness, app recovery, native notification delivery, AI performance or target hardware behavior. No independent rerun; exact published script blob/readback to be checked externally. Owner-local state unknown. Research citations in report. A2 remains active; no A3 advance.
