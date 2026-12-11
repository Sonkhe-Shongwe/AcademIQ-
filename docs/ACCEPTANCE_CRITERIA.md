# AcademIQ | Acceptance register

A1 baseline adopted for progression. AC-01 through AC-12 are the 12 adopted mandatory check families, unchanged under ADR-024/026/031. Exact thresholds and supported environments require evidence; [A5 fixture specifications](implementation/A5_ACCEPTANCE_FIXTURES.json) retain expected outcomes and adjudicated status, not raw test results. F-01–F-04 remain provisional; current earned counts live in the [scorecard](PROJECT_STATUS_CURRENT.md). [Functional and quality contracts](requirements/A1_PRODUCT_REQUIREMENTS_PROPOSAL_2026-12-09.md).

## Adopted check families (detailed thresholds pending)

| ID | Trace | Expected observable result |
| --- | --- | --- |
| AC-01 | C01.1–3/C02.1/N01 | Manual-only setup and 1/5/10 mixed-period synthetic module cases; same code in different periods, correct association, optional textbook/AI/login, duplicate import creates no duplicate record. |
| AC-02 | C02.1–3/C03.1/C04.1/N02 | Known facts traceable to correct revision/anchor; all specified missing/conflicting cases flagged; rejection/failure preserves facts. Extraction accuracy/review burden thresholds after A2. |
| AC-03 | C06.1–2/N03 | Feasible fixture yields zero hard-constraint violations; impossible capacity/deadline fixture exposes unscheduled work and shortfall, no fabricated capacity or silent deadline change. |
| AC-04 | C06.3/C05.2/N01/N03 | Preview missed-session replan; cancel unchanged; accepted plan preserves all completed/locked work and official dates; repeat application no duplicates. |
| AC-05 | C09.2–3/C01.2/N01/N06 | Restart/restore preserve expected IDs, relationships, revisions and history; interrupted write recovers prior or committed consistent state; no cross-module leakage. |
| AC-06 | C02.4/C10.3/N04/N08 | Malicious/unsupported documents cannot execute instructions or access unauthorized data; AI failure leaves confirmed records intact; public artifacts contain no private fixtures/secrets. Rights/transfer route verified. |
| AC-07 | C01.3/C03.1–2/C05.1–3/C07.3/N05 | Keyboard-operable setup-to-plan-to-completion journey, clear sources/unknowns, corrections and recovery; no color-only state. Conformance/usability thresholds to adopt. |
| AC-08 | C10.1/3/N07/N09 | Reproducible runtime, resource and cost measurements on agreed profiles; manual fallback and R0-compliant intended use. Thresholds and environment after A2. |
| AC-09 | C04.1–3/C05.1–3/N03 | Due, target, session and reminder dates distinct; date-only vs zoned; assessment status separate; personal replanning cannot shift official due date; withdrawal preserves history. |
| AC-10 | C07.1–3/N06 | Test reminders, revision, completion, permission denial, cancellation, offline/asleep/closed-app where applicable; no obsolete duplicates or false delivery; in-app fallback. Actual delivery targets after A2. |
| AC-11 | C08.1–4/C02.3/N01/N02 | Partial setup then later deadline, exam, topic and conflicting/withdrawn assessment; preview/reject/accept/correct; history and locked/completed work retained; consistent recoverable updates, reminder reconciliation and repeat-apply safety. |
| AC-12 | C03.1–2/C09.1–2 | Correct coverage/status with direct module objectives, no textbook, unknown denominator and revisions; no mastery or fabricated grade claim. |

## Exploratory checks

| ID | Trace | Expected observable result |
| --- | --- | --- |
| EX-01 | C03.3 | Expandable curriculum view with keywords/source anchors, flexible nonhierarchical cases, stable identity and accessible non-graph alternative. |
| EX-02 | C10.2 | Organizational command produces reviewable scoped proposal; ambiguity clarified, out-of-scope actions rejected, constraints/manual fallback preserved; measure utility and correction burden. |

## Evidence and adoption

12 adopted mandatory check families, 2 exploratory rows outside the denominator. Phased portable and bounded native P0 implementation authorized under ADR-024/026; ADR-031 separately admits bounded synthetic P1 Windows follow-up. No applicable technical prerequisite, fixture requirement or measured threshold is waived. Current earned counts live in the scorecard. A5 adopts 33 delivery check identities as a separate package-level baseline; these do not enlarge the product denominator. Changes to check families require recorded owner decision; preserve prior baseline. Use independently specified fixture expectations, exact revision, commands, environment, pass/fail/unexecuted counts, evidence and exceptions. Exceptions are not passed tests. No credit from documentation or code existence. Preserve prior criteria in Git history. Current earned status lives in [scorecard](PROJECT_STATUS_CURRENT.md).
