# EV-0510 | Document deadlines, table extraction and review

Parent `3075d9b8bd017856c94939d2fe6f1d5f8084932d`. This engineering evidence supports AC-02, AC-06 and AC-09, and the TG03/TG06 portions of FX-28 through FX-30. Final packaging and portfolio preparation remain suspended.

## Product changes

The deterministic worker now preserves valid facts when another field contains an impossible date or an unknown time zone. Assessment tables use the named columns when present, retain a source row for empty fields, and skip unrelated headed tables. Existing headerless assessment rows remain supported. The Stage-1 local AI worker keeps invalid dates, times without a zone and daylight-saving gaps and overlaps unresolved. Both workers preserve the original date wording for review.

The corpus report now leaves confirmed-record preservation unmeasured when it receives no before-and-after database observations. The earlier P9 corpus helper supplied matching synthetic counts. Use the actual workspace result below for the persistence claim, and use the corpus for extraction accuracy.

## Verification

| Scope | Before | After |
| --- | --- | --- |
| New worker regressions for invalid deadlines, table columns and local AI uncertainty | 0/3 on the parent behavior | 3/3 |
| Ordinary-user Windows source workspace through signed import, extraction, candidate review and local AI | No evidence for this combined fixture | 1/1 |
| Frozen 20-document affected corpus | Deterministic 16 TP, 0 FP, 0 FN. Stage-1 F1 0.9302. | Same results, including 16/16 deterministic page/label matches and two quarantines. Stage-1 20 TP, 1 FP, 2 FN. |

The normal workspace imported a synthetic assessment table, produced eight revision-anchored candidates, refused confirmation of the invalid date, and saved its review status as kept unknown. The local AI job left the time with no zone unresolved and returned a separate explicit UTC deadline. A confirmed assessment's actual record, revision and official date were compared before and after. It remained the only assessment. Both workers were reaped, and the Stage-1 job reported no external transfer and R0 cost.

The separate affected corpus had zero policy distractor false positives and zero forbidden leaks. Stage-1 had 20 exact page/label matches among 20 true positives. Its maximum observed working set was 56.90 MiB and maximum private memory was 27.13 MiB in this run. The available Stage-2 smoke completed and reaped. This reuses the frozen synthetic corpus at SHA-256 `148acd56702845166fc7681b95f5120f0c9af4917925e103b16f55f584197c5f`. It leaves production-corpus sufficiency for adjudication.

Administrator PowerShell orchestrated the test and the target run checked the ordinary-user token. The real Windows v18 loopback workspace ran current source without an installer build. The final receipt records 4/4 tests, no failures or skips, Node `24.22.0` and no new dependencies. Early failed assertions and the successful receipts remain in ignored local custody. [Regression and target workflow](../../tests/portable/document_source_deadlines.test.cjs) · [Frozen corpus](../../tests/portable/fixtures/p9_production_corpus_manifest.json)

## Adjudication

Add these observations to the [consolidated intake](2026-12-21-EV-0507-local-delivery-and-independent-review.md) for AC-02, AC-06, AC-09 and TG03/TG06. Page/label accuracy on the frozen set and an actual revision anchor in the new workspace case are separate observations. Broader PDF layouts, production-corpus sufficiency and updated installed verification retain their existing scope limits. TG02-E05 remains deferred. P9 remains 4/4 at bounded engineering scope. Formal acceptance remains **9/11 packages (81.8%)** and **25/33 checks (75.8%)** pending ADR-074. Internal bounded acceptance remains 6/7 and supplemental ANE remains 9/9.
