# A5 B4 | Acceptance and implementation readiness (historical draft v0.1)

**Current disposition:** ADR-024 adopted A5 and authorized phased portable A6. ADR-026 subsequently grants phased native P0 source and synthetic integration. P0 bounded delivery accepted EV-0110; ADR-027 exact installer grant consumed. P1 bounded delivery subsequently accepted EV-0150; P2 portable M02 now active after bounded M01 verification EV-0177. Current execution and progress belong to [live state](../../CONTINUATION_STATE.json) and [scorecard](../PROJECT_STATUS_CURRENT.md). Earlier recommendations, pre-grant holds and draft statuses below are historical; all applicable gate/rights obligations remain live.

Date 2026-12-10. Parent 3827c9b9500259eda70dba1d24692d20f13609de. [Blueprint](A5_IMPLEMENTATION_BLUEPRINT.md), [B2 data design](A5_DATA_AND_RECOVERY.md), [B3 gate plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md), [adopted AC families](../ACCEPTANCE_CRITERIA.md). All four documentary workstreams drafted; not a formal A5 acceptance or A6 grant. No production code or gate execution.

## 1. Request contracts

[Closed request schemas](A5_REQUEST_SCHEMAS.json) cover all 62 existing proposed renderer operation names, with discriminated time and reminder targets, typed IDs, version maps, finite collections, bounded fields, confirmation and digest shapes, and no arbitrary SQL/shell/path operations. Proposed ceilings: 256 KiB UTF-8 command request, depth 16, 1000 affected versions/selected IDs, 96-character opaque IDs, 2000-character notes. These are conservative engineering candidates, not measured limits or adopted performance thresholds. Exceeding a limit must fail explicitly, never silently truncate or split a coherent atomic change. The core must validate actual dates/time-zone/DST, ownership, evidence, versions, permissions, domain invariants, digests and transaction/recovery; shape acceptance alone is not authorization or correctness. Complete query/response/worker schemas and per-command actual transactional write sets remain implementation refinement. The design reveals a missing explicit assessment archive/reactivation path in the existing inventory; reconcile it before P2, not by relabeling withdrawal. No new commands added without review.

## 2. Acceptance fixture specification

[Fixture register](A5_ACCEPTANCE_FIXTURES.json) specifies 33 original synthetic scenario groups, exactly one per existing proposed P-series check, with independent expected outcomes and execution routes, cross-reference to all 12 AC families and four F checks. These are specifications, not executable tests. Actual gold documents, fixtures, independent holdout split and manifest hashes must be frozen before tuning. A second evaluator or independently written oracle must adjudicate actual results; this authoring pass is not independent product acceptance. Reference results include 120-minute split into 45/75; 120 available minus 30 locked = 90 allocatable; 120 demand against 90 allocatable = at least 30 unscheduled; date-only has no UTC; Johannesburg 09:00 example = 07:00 UTC with resolved zone. No solver optimality assumed for arbitrary cases. TG03 accuracy/review burden and TG01/TG02/TG08 resource/delivery/licence thresholds remain evidence-dependent.

| Package | Check IDs | Route |
| --- | --- | --- |
| P0 | P0-C01, P0-C02, P0-C03 | installed, portable+target |
| P1 | P1-C01, P1-C02, P1-C03 | portable, portable+target |
| P2 | P2-C01, P2-C02, P2-C03 | portable, portable+target |
| P3 | P3-C01, P3-C02, P3-C03 | portable |
| P4 | P4-C01, P4-C02, P4-C03 | portable, installed, portable+target |
| P5 | P5-C01, P5-C02, P5-C03 | portable, portable+target |
| P6 | P6-C01, P6-C02, P6-C03 | portable, portable+target |
| P7 | P7-C01, P7-C02, P7-C03 | portable, portable+target |
| P8 | P8-C01, P8-C02, P8-C03 | portable, conditional |
| P9 | P9-C01, P9-C02, P9-C03 | independent+target, installed |
| P10 | P10-C01, P10-C02, P10-C03 | documentary+installed, installed, independent |

Acceptance layers: pure domain and request-schema unit/property tests; SQLite/filesystem integration with failure injection; worker schema/adversarial corpus; browser/UI keyboard and accessibility interactions; installed Windows shell/native reminders and resource profiling; independent integrated acceptance/release review. Report exact source revision, fixture hash, environment, procedure, expected vs observed, status, units, limitations and evidence. Do not count source presence, design prototype results, failed, blocked or deferred cases as product passes. Retain 12 AC, four F, eight TG and 33 proposed delivery checks. P8-C02/C03 represent mutually conditional paths, no auto-pass or denominator adjustment; owner must adopt conditional scoring interpretation. P7-C03 requires accessible list, optional map EX-01 separate. EX-02 exploratory. No new scope inferred.

## 3. Readiness disposition and shortest safe route

A5 planning is draft-complete (4/4), but formal acceptance is blocked by eight unresolved feasibility/rights gates, empirical thresholds, package/check adoption, and separate A6 authority. No blanket permission inferred. The prior B3 plan identifies 37 experiment groups. Do not insist on integrated production evidence before permission to create isolated feasibility probes; distinguish precommit evidence from later acceptance. Proposed bounded route for owner consideration:
- Authorize isolated non-product synthetic feasibility experiments under A2/A5, initially portable TG03/TG04/TG05 and documentary TG07/TG08. Use already available permitted runtimes, temporary test directories and no real material, no global install or paid services. Run automatically wherever possible. Keep test artifacts separate from production. Rights preflight before exact dependency use. No gate closed merely by primitive test.
- Resolve TG01/TG02 in a single bounded Windows-target batch once the candidate toolchain and rights are checked, with owner input only for indispensable native observations or separately approved install/settings/reboot. Capture actual closed-app behavior. If environment blocks execution, report exact missing prerequisite, not repeated general diagnostics.
- TG06 recommend disabled initial provider; verify manual path, require explicit disposition before treating optional provider obligation as resolved. TG07 propose ADR-022 adoption for technology-neutral governance, preserve native schema/hooks and applicable recovery evidence. TG08 exact dependency, licence, rights and cost inventory before irreversible selection; later distribution review separate.
- After applicable feasibility evidence, review thresholds and remaining scope/gate exceptions, adopt A5 and 33-check interpretation, then request A6 explicitly. If owner prefers phased A6 grant before all gates are satisfied, record precisely which independently safe slices, retained blockers and prerequisites may proceed; not currently authorized. No production build, deployment or release now.

## 4. Release and rollback requirements

Pin source, toolchain, dependency versions, installer hashes, notices/rights and independently accepted AC/F/TG evidence. Clean install/upgrade/remove on agreed target, verified backup and safe restoration, test interruption, preserve user data and reminder identity. Separate approval for release/distribution. Rollback is a recoverable documented prior-good version/store procedure with verified pre-migration snapshot, no destructive downgrade, no force push/history rewrite. Unknown receipt requires reconciliation before retry. Do not claim security certification, encryption, native delivery or platform coverage without evidence. Maintain exact source/evidence and owner-local custody unknown. R0. No further speculative blueprint expansion; next consequential input is bounded feasibility authority and disposition, then actual evidence.

## Owner disposition and execution update

ADR-022 adopted; ADR-023 grants bounded isolated A2/A5 probes, initial optional AI disabled. EV-0031 records 22/22 partial portable results. No gate/production acceptance; evidence route now active. Earlier authorization requests above historical.

EV-0033: isolated TG04 candidate/validator 47/47 assertions; fixed minute horizon and in-memory apply only. Full time-zone, solver comparison, target runtime and persistence evidence outstanding. Next TG03 frozen gold corpus.

EV-0034: frozen original same-author page-text corpus, 32/32 assertions; actual PDF/table worker evidence next. No blinded benchmark or production acceptance.

EV-0035: actual synthetic PDF/table and worker probe 14/14; raw rows, shared table bbox, synthetic child lifecycle only. No production/security/target acceptance. Next applicable governance/rights and bounded Windows readiness; preserve remaining gate obligations.

EV-0036: 16/16 governance/recovery assertions; observed Linux dependency inventory; [gate consolidation](A5_GATE_CONSOLIDATION.md) recommends a bounded phased A6 route for owner decision. Native Windows/rights and formal acceptance remain open.

EV-0037: owner adopts A5 and authorizes phased portable A6 (ADR-024). Initial P0 source tests 51/51; native/platform rights and empirical evidence retained. No full package or gate closure.
