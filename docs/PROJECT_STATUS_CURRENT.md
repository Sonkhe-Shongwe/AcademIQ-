# AcademIQ | Current status and scorecard

Updated 2027-01-01 following EV-0525. This scorecard distinguishes the independently accepted v2.0.0 baseline from ongoing product refinement. It does not award new acceptance or alter the original denominator.

## Active product refinement

[Canonical backend-first roadmap](design/PRODUCT_REFINEMENT_CURRENT.md) | [Live state](../CONTINUATION_STATE.json)

| Objective | Current disposition |
| --- | --- |
| BF-01: scoped multi-document analysis | Bounded engineering verification, 12 targeted backend checks and ordinary-user Chrome journey. [EV-0522](design/PRODUCT_REFINEMENT_CURRENT.md#bf-01-checkpoint-ev-0522) |
| BF-02: grounded curriculum extraction | Bounded engineering verification, 20 targeted checks and a synthetic 420-page textbook with 1,694 reviewable suggestions. [EV-0523](design/PRODUCT_REFINEMENT_CURRENT.md#bf-02-checkpoint-ev-0523) |
| BF-03: cross-source mapping | Bounded engineering verification of chapter and objective matching, dual anchors, abstention and signed review. [EV-0524](design/PRODUCT_REFINEMENT_CURRENT.md#bf-03-checkpoint-ev-0524) |
| BF-04: intelligent module setup | Bounded engineering verification of grounded preview, selective atomic confirmation, rollback, replay and prior coverage. [EV-0525](design/PRODUCT_REFINEMENT_CURRENT.md#bf-04-checkpoint-ev-0525) |
| BF-05 through BF-11 | BF-05 assessment intelligence is next in the canonical sequence. Independent enhancement acceptance is pending. |
| Independent enhancement acceptance | Pending; EV-0521 credit is not inherited by the new features. |

The current reader supports PDF, TXT and Markdown within the recorded 8 MiB import ceiling, with 1,200 pages, 35 seconds per worker, 200 MB worker RSS and 2,000 persisted suggestions per revision as bounds. Scan-only PDFs require a text layer; limits and unsupported documents must be reported explicitly. The 420-page result is synthetic evidence, not general textbook accuracy certification. No confirmed curriculum items were added by those recorded runs. The full aligned textbook/syllabus setup remains future work.

## Product development dashboard (primary)

All eleven P-series packages are accepted at their recorded scope. P4, P9 and P10 closed their remaining product checks through ADR-074 review. EX-01 and EX-02 remain unevaluated exploratory capabilities. [EV-0521](evidence/2026-12-31-EV-0521-physical-notification-and-local-acceptance.md) | [Fixed milestones](DEVELOPMENT_ROADMAP.md#fixed-development-milestone-catalogue)

| Package | Deliverable | Implemented milestones | Verified milestones | Formal checks | Closure |
| --- | --- | ---: | ---: | ---: | --- |
| P0 | Desktop foundation and database | 9/9 (100%) | 9/9 (100%) | 3/3 | Accepted; bounded elevated synthetic delivery |
| P1 | Academic workspace | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic delivery |
| P2 | Tasks, assessments and overview | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic delivery |
| P3 | Calendar and replanning | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted; bounded portable + elevated Windows synthetic benchmark EV-0266 |
| P4 | Reminder intent and native delivery | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted. FX-14 and TG02 passed with retained installed Windows delivery and verified S4 missed-trigger recovery. [EV-0521](evidence/2026-12-31-EV-0521-physical-notification-and-local-acceptance.md) |
| P5 | Documents and evidence review | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted. ADR-077 bounded closure. Production corpus and installed extraction completed under TG03 (EV-0519 and EV-0520). |
| P6 | Academic updates and revisions | 5/5 (100%) | 5/5 (100%) | 3/3 | Accepted. ADR-078 bounded closure. Later Windows reminder and planning gates passed (EV-0519 and EV-0521). |
| P7 | Curriculum coverage | 4/4 (100%) | 4/4 (100%) | 3/3 | Accepted. ADR-079 bounded closure. TG05 passed (EV-0515). EX-01 remains unevaluated. |
| P8 | Optional AI organization | 3/3 (100%) | 3/3 (100%) | 2/3 | Accepted. ADR-083 bounded closure. Local neural and optional ONNX routes retained. TG06 and TG08 passed (EV-0519 and EV-0520). FX-27 remains nonapplicable and EX-02 unevaluated. |
| P9 | Integrated quality and recovery | 4/4 (100%) | 4/4 (bounded) | 3/3 | Accepted. FX-28, FX-29 and FX-30 passed with all applicable gates and mandatory criteria. [EV-0521](evidence/2026-12-31-EV-0521-physical-notification-and-local-acceptance.md) |
| P10 | Packaging and release readiness | 4/4 (100%) | 4/4 (bounded) | 3/3 | Accepted for bounded local readiness. FX-31, FX-32 and FX-33 passed. Final packaging and A7 distribution remain suspended. [EV-0521](evidence/2026-12-31-EV-0521-physical-notification-and-local-acceptance.md) |

Packages formally closed are **11/11 (100%)**. Delivery stands at **32/33 original checks (97.0%)** and **32/32 applicable checks (100%)**. FX-27 remains nonapplicable within the original denominator. [EV-0521](evidence/2026-12-31-EV-0521-physical-notification-and-local-acceptance.md)

Supplemental notification engine: [ANE scorecard](implementation/P4_ANE_ACCOUNTABILITY_CURRENT.md) 9/9 (100.0%) verified at bounded synthetic ordinary-user scope via [EV-0479](evidence/2026-12-15-EV-0479-ane-ev0477-complete-and-ane09-awarded.md); this is not formal P4 acceptance.

## Lifecycle and delivery (governance)

| Phase | Status |
| --- | --- |
| A0 | Accepted documentary discovery |
| A1 | Accepted requirements baseline |
| A2 | Conditional planning baseline retained; all eight technical gates accepted at EV-0521 scope, not a separate unconditional phase award |
| A3 | Provisionally accepted logical architecture for design |
| A4 | Accepted current design; A4.1 historical comparison verified; A4.2 accepted |
| A5 | Owner-adopted blueprint, accepted 1/1; runtime debt retained |
| A6 | Accepted v2.0.0 product baseline; active backend-first refinement |
| A7 | Separate authorization; public release remains suspended |

| Metric | Current |
| --- | ---: |
| Accepted planning milestones | 5/8 (62.5%) |
| P-series packages accepted | 11/11 (100%) |
| Full delivery checks | 32/33 (97.0%) |
| Applicable delivery checks | 32/32 (100%) |
| Product AC-01–AC-12 | 12/12 (100%) |
| Foundation F-01–F-04 | 4/4 provisional |
| Technical gates TG01–TG08 | 8/8 (100%) |

The adopted matrices retain the original check identities and denominators, conditional P8 disposition and exploratory exclusions. [Delivery matrix](implementation/A5_DELIVERY_MATRIX.json) | [Acceptance fixtures](implementation/A5_ACCEPTANCE_FIXTURES.json) | [Acceptance criteria](ACCEPTANCE_CRITERIA.md)

## Scope and release readiness

[EV-0521](evidence/2026-12-31-EV-0521-physical-notification-and-local-acceptance.md) accepted S4 missed-reminder recovery after hibernation; delivery during hibernation and Modern Standby remain unverified. The exact retained installer was independently ready for bounded local Windows use, not a build of the newer BF changes. The measured scripted review-time proxy is not measured human review time. EX-01 and EX-02 remain unevaluated.

## Constraints and decisive next work

Continue BF-05 under the existing portable A6 authority and recorded backend-first sequence. Preserve the confirmed-record boundary, source provenance, privacy and R0. Automate targeted verification and reuse matching evidence; owner participation only where indispensable. No new project, installer replay, production-native commitment, paid service, CI activation, private-data transfer, deployment, release or A7 authorization. Preserve existing grants and their consumed status. Visual redesign follows functional verification; the owner reviews the working app before final packaging or portfolio preparation. Signing and public distribution remain suspended.

[Phase policy](PHASE_FOCUS_AND_CLOSURE_POLICY_CURRENT.md) | [Product-first directive](PRODUCT_FIRST_IMPLEMENTATION_DIRECTIVE_CURRENT.md) | [Release checklist](release/PRODUCTION_RELEASE_CHECKLIST.md)

## Historical milestone evidence

The original package evidence, previous constraints and interim measurements remain in the [exact pre-maintenance scorecard](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/9745d8a31be4cf2149b6baa8183fbfe2e80a9d8e/docs/PROJECT_STATUS_CURRENT.md) and [evidence register](evidence/README.md). Historical statements such as open TG04, partial P4/P9/P10 closure and EV-0044 source-coverage proxies are not current acceptance metrics. The separately retained [fixed milestone catalogue](DEVELOPMENT_ROADMAP.md#fixed-development-milestone-catalogue) defines the original checks.
