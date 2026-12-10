# AcademIQ | ChatGPT design refinement

Owner-adopted A4.2 design baseline; original in ../prototype is historical comparison only. No dependencies, no production functionality. Synthetic data and in-memory academic state. Appearance preference only is stored locally.

Open index.html directly, or run from the repository root:

```powershell
python -m http.server 4174 --bind 127.0.0.1 --directory design/prototype-next
```

Open http://127.0.0.1:4174/. Use keys 1–5 and Ctrl+K. In Curriculum, expand programme → module → topic → objective → concepts. The outline remains available.

The design introduces a calmer green/cream identity, a daily hero, shorter navigation labels, progressive branch discovery and system/light/dark appearance. The synthetic fixture uses 9–15 December 2026; missed work is explicitly returned to unscheduled tasks rather than claiming a move that exceeds the fixture's daily capacity. Original Gemini prototype remains unchanged. No real scheduling or native notification claim. Scoped owner-browser verification passed 44/44; owner design adoption remains outstanding.

Change Review refinement: unresolved conflicting values cannot be accepted generically; the prior value remains until resolved, and the syllabus update adds both promised objectives. History is session-only. See [EV-0018](../../docs/evidence/2026-12-09-A4-change-review-correctness.md) for isolated Chromium checks and outstanding integrated review.

Browser smoke suite: while the local preview server is running, open `http://127.0.0.1:4174/qa.html` and choose Run suite. Synthetic iframe state resets; appearance preference is restored. Not product acceptance.

Planner preview now derives allocation totals from synthetic sessions and capacity from daily caps, shows overload and late allocations, and lets any eligible block enter a conservative missed-session recovery preview. No automatic slot is fabricated. Optional repeatable source checks: `node design/prototype-next/qa-source.cjs` from repository root; browser smoke tests remain separate.

Modules now includes linked source revisions and a session-only candidate review history. Personal planning targets can be edited or cleared without changing official dates. Synthetic fixture dates only. See EV-0021.

Manual module creation and task management are available in Modules. Use example values only; tasks and modules reset with the preview. Task changes do not submit assessments or move official dates. See EV-0022.

Flexible periods, module editing, guarded archive/restore, and manual assessments are available in Modules. Inputs use synthetic example values only, and changes reset with the preview. See EV-0023.

A4 closure: run the consolidated browser suite at `http://127.0.0.1:4174/qa.html?run=1` after safely updating the designated clone. Copy the report; all sample data runs in a separate iframe. Checks include keyboard and 1280/390px viewport behavior. Browser evidence and owner adoption are required before requesting A5. See EV-0024.

EV-0025: owner reported 43/44 browser checks; narrow planner overflow corrected and reproduced in isolated Chromium. After pulling, rerun the same browser suite at `http://127.0.0.1:4174/qa.html?run=1`; report should identify EV-0025. Full corrected candidate verification pending.

EV-0026: corrected owner-browser report 44/44 passed at 3c093c3, source checks 120/120. No executable source changes in evidence checkpoint. Adoption and A5 grant required; see [receipt](../../docs/evidence/2026-12-09-A4-corrected-browser-verification.md).

EV-0027 / ADR-021: owner adopted this verified design baseline and closed A4. ADR-024 adopts A5 and authorizes phased A6 portable implementation outside this preview. Earlier pending-adoption wording above is historical. [Production core](../../src/portable/README.md) and [scorecard](../../docs/PROJECT_STATUS_CURRENT.md) track actual implementation.
