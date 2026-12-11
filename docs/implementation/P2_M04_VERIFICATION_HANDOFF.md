# P2-M04 | EV-0205 browser-only continuation

[EV-0205](../evidence/2026-12-12-EV-0205-p2-m04-core-http-pass.md): m204 COMPLETE 392/392 across 24 suites, owner-observed, 60 pins reconciled. m204 consumed; no replay. One new b204 attempt using existing exact runner and original EV-0204 revision c043080e67f2b699c71c0e80733b4ea8ff43727e. No new staging, fetch, checkout, installation or global change. Existing primary clone, Administrator PowerShell and nonroot Ubuntu-24.04 companion.

```powershell
$rev = 'c043080e67f2b699c71c0e80733b4ea8ff43727e'
$runner = Join-Path (Get-Location) '.academiq-local\diagnostics\p2_m04_handoff.py'
python -I -S -B $runner browser $rev
```

Expected COMPLETE 73/73, 5 browser suites, 60 source pins; one smoke check separate. The unchanged runner checks prior m204 host/WSL receipts and exact bindings before executing, then records bounded per-suite results. Any stop, partial or mismatch: preserve and report public result JSON/screenshot; no automatic retry. Keep raw private evidence local. Original [EV-0204 handoff](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/c043080e67f2b699c71c0e80733b4ea8ff43727e/docs/implementation/P2_M04_VERIFICATION_HANDOFF.md) historical for m204. M04/FX-08/P2-C02 remain open pending evidence. No source changes, R0, no broader authority.
