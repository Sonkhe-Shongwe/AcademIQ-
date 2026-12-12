# EV-0259 | P3-M05 browser selector correction

Expected parent 011725996f5e4d4252267c0aee4d4a3b5530a42e. Owner supplied b256 sanitized diagnostic: eight PASS lines through keyboard acceptance, then AssertionError: missed replan preserves history and schedules replacement at original calendar_workspace_browser.py line 147, with check helper line 18. Original owner-observed m256 462/462 retained. b256 failed suite zero credited, all 93 pending. No raw logs or private local paths published.

## Cause and correction

Original browser assertion used whole-card has_text='MISSED' string. Planned cards also contain button text Mark missed. Playwright string has_text is case-insensitive substring matching. The same faulty selector occurs in later partial acceptance check. Independently reproduced in actual isolated preinstalled Chromium 144.0.7559.96 with three synthetic cards using the exact rendered status paragraph and button shapes: original selector counts 3, corrected case-sensitive paragraph-state regex counts 1 MISSED and 2 PLANNED. This establishes a concrete selector defect sufficient to explain observed assertion, but does not independently establish every conjunct of the original owner run. HTTP fixture already passed exact DB identity, missed state, history and two planned rows. Replace both broad selectors with session_state scoped to status paragraphs, preserve prior counts/capacity assertions and additionally require exact planned counts after both replans. All 13 check names/count unchanged. No product source or acceptance criteria changed. Isolated DOM reproduction is not full project or target browser execution.

## Resume

b259 browser only, 93 checks across seven suites, 105 exact pins; only one browser test pin differs from original m256/b256, other 104 unchanged. New runner adapted from prior browser-only receipt reconciliation, validates original m256 source inventory and exact bindings, all 32 passing receipts read-only, original b256 host/WSL stop, failed receipt hashes and traceback identity with eight PASS lines. Stages only corrected browser test; no repeated core/HTTP execution, no b256 replay. Uncredited first browser suite must be executed as a whole because partial assertions lack a complete receipt. Same existing runtime, browser preflight and budgets. Candidate runner and corrected full fixture not Python-compiled/executed here; actual local target result pending. No new milestone credit. P3 4/5, 3/3 formal, overall 12/33, packages 3/11. Preference proposal unadopted; same-day cutoff unresolved. Full TG04/native/A7 held. R0, ADR-024. Parent connector-equivalent validation 167 references.

Changed blobs:
- tests/portable/calendar_workspace_browser.py: 3f540c0d5d6b5fb0afd19ad097f922965cf1e959
- tools/diagnostics/p3_m05_browser_resume.py: ef2592b2850c05f98f533e6d1667803015fc7368
