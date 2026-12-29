# AcademIQ | Diagnostic and verification framework (ADVF)

Owner-approved bounded engineering support, EV-0156 (2026-12-11). This policy owns diagnostic execution discipline; [live state](../../CONTINUATION_STATE.json) owns routing, [scorecard](../PROJECT_STATUS_CURRENT.md) owns product credit, phase policy owns authority. Not a new product package, gate, acceptance denominator or phase. EV-0156 temporarily held P2 feature implementation until safe reconciliation and resumption; condition fulfilled EV-0167. Existing ADR-024 portable development resumes. No activation of CI, public result uploads, new installations or services, production data, native work, A7, deployment or release. R0.

## Fail-fast operating policy

| Mode | Default wall-clock budget | Required checks |
| --- | --- | --- |
| L0 syntax/config/pins | 15 seconds target | Exact revision, valid config, runner and registry self-check |
| L1 readiness | 30 seconds target | Runtime, permissions, disk, dependencies, safe workspace |
| Quick / L2 smoke | 60 seconds | Targeted invariant and failure primitive |
| Targeted / L3 | 180 seconds | Changed component and dependencies |
| Regression / L4 | 300 seconds | Affected suites only; checkpoint each |
| Acceptance / L5 or deep diagnostic | Explicit justified bound | Original required evidence, not skipped because costly |

Targets are design budgets, not measured user-device latency. Default CI job maximum five minutes (including checkout/setup); no long action or costly compile before readiness and smoke pass. Longer work requires recorded justification, exact scope, timeout, resource/cost and recovery plan within existing authority. Use small independently recoverable jobs; do not split to evade approval or test obligations. Do not assume cache hits. Stop on actual prerequisite/test failure; count disagreement is evidence-review, not false application failure or pass. No blind retries. Existing two-causal-correction default in delivery directive retained. Prefer existing local tooling; hosted synthetic execution only after separate applicable approval, cost/rights/privacy review and short preflight. No GitHub Actions workflows or remote agents activated.

## One local execution and evidence contract

Trusted registry supplies exact suite IDs, source/dependency pins, expected count or explicit report format, runtime identity, permitted arguments, working directory, fixture mask and time bound. No arbitrary user-supplied shell commands. Check framework itself before application tests. Select affected tests using declared dependencies; until dependency completeness is established conservatively invalidate affected group or full binding, not guessed selective reuse. Inspect real environment; never infer Windows compatibility from POSIX. Windows owner commands remain Administrator PowerShell; existing WSL companion non-root with private 0700 roots. Local outputs belong in existing ignored primary-clone tree or existing permitted private companion; no new active clone, global settings, deletion or transfer. No local changes made by connector.

Structured per-suite start record before launch; independent stdout/stderr, elapsed time, exit code, observed versus expected counts, failure class and immutable-in-practice result receipt published atomically without replacing prior evidence. Bind exact source, runtime, registry, environment and command via fingerprints. Distinguish PASS, COUNT_REVIEW, TEST_FAILED, PROCESS_FAILED, REPORT_INVALID, TIMEOUT, EXECUTION_ERROR and interrupted/missing/changed evidence. Evidence hashes detect accidental mutation, not malicious same-user rewriting or authenticated attestation. Reconcile completed receipts and reparse reports; no console-marker hash chain. Unknown/interrupted attempts are preserved and must be reconciled before a new ID is authorized. Never equate success exit with acceptance. Raw logs and fixtures remain private. Allowlisted draft reports need disclosure review before sharing; no automatic publication, no hidden live access.

Diagnostic levels: environment, execution, application invariant, root cause and recovery. Record observed facts separately from hypotheses; classify based on evidence and record next action, not guessed root cause. Known hazards: child masks for intentional permission fixtures, closed SQLite immutable readback only if exclusive closed DB and no WAL/SHM/journal (verify hashes before/after), exact package path/inventory checks, independent test count verification, complete receipt capture from before launch. Never weaken application protections to satisfy a test.

## Operational disposition (EV-0179)

The EV-0156 temporary feature hold is fulfilled by [EV-0167](../evidence/2026-12-11-EV-0167-p2-regression-complete.md): 37 targeted local self-tests, 269 new product checks, 92 retained owner-attested checks, 361/361 at the pinned revision. The preflight, status and gated run are consumed. Their exact instructions and dispositions remain at [pre-audit policy](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/250fe3be2603d664fd05d82165037a85a93ba2c3/docs/implementation/DIAGNOSTIC_FRAMEWORK_CURRENT.md) and linked historical handoffs; do not replay them.

[EV-0171](../evidence/2026-12-11-EV-0171-assessment-recovery-pass.md) verified recovery 123/123 at its source. [EV-0177](../evidence/2026-12-11-EV-0177-p2-m01-bounded-closure.md) reconciled HTTP 64/64 and browser 40/40 at the workspace source. Separating independent HTTP checks and reusing short private browser paths with selected session variables succeeded. The original browser closure cause was not isolated. Preserve the failures and original receipts. Results are owner-observed, not independent raw-log access; no product credit for framework work.

## Reusable support and outstanding limits

- D01 policy adopted; D02 preflight, D03 bounded capture/receipts, D04 conservative binding/recovery, D05 self-tests and D07 immediate operational objective support the completed narrow runs. Do not infer a general runner or full environment/impact-selection guarantee. D06 cloud integration remains held.
- [Core](../../tools/diagnostics/core.py), [local controller](../../tools/diagnostics/local.py), [bounded capture](../../tools/diagnostics/bounded.py), [suite receipts](../../tools/diagnostics/suite_receipt.py), [fixed registry](../../tools/diagnostics/p2_registry.json) and [batch library](../../tools/diagnostics/p2_batch.py) are existing primitives, not a mandate to rerun their historical suites. General new-revision selection, escaped-session containment, hard host deadlines and complete capture limits remain backlog.
- Preserve the missing historical console/file marker limitation and original logs; EV-0161 owner confirmation resolved provenance only within its bounded scope. Do not fabricate a missing chain.
- Future checks use the existing permitted primary-clone/private WSL custody, short temp/profile/cache/config paths, scoped environment, exact pins and affected suites. Independent HTTP paths must not depend on browser availability. Do not advertise unavailable general CLI modes. No new framework work without demonstrated product need, no installation or cloud activation.
- [Completed workspace handoff](P2_WORKSPACE_VERIFICATION_HANDOFF.md) records environment guidance. [Live state](../../CONTINUATION_STATE.json) alone admits a new action. No current owner-local command.

## Automation-first engineering and verification

1. Start with the applicable requirement, supported target and existing evidence. Reuse successful receipts when the asserted behavior, relevant source and environment pins, and evidence scope still match. Resume from the first incomplete or invalidated stage.
2. Automate functional, integration, regression, UI/UX, performance, security and end-to-end checks wherever technically feasible. Use the actual product entry point and target when required. Prefer existing local R0 runners, synthetic fixtures and affected-scope batches. Capture actual assertions and observations under the applicable custody rules.
3. On failure, preserve the receipt, identify the first decisive failure, correct the cause within scope and rerun the failed check and affected regressions. Apply the existing retry and runtime bounds. Advance independent work when a prerequisite blocks one path.
4. Run authorized verification without routine prompts. Request manual testing only when the evidence is indispensable and no reliable automated alternative exists. If owner involvement is required, explain the missing observation and batch the smallest set of indispensable actions in one bounded command. Automate setup, capture and cleanup wherever authorized.
5. Record exact pins, executed and skipped checks, actual outcomes, exit status and limitations. Distinguish automation from human observation. Missing evidence earns no credit. Preserve the original acceptance criteria, including required target or human observations, and keep verification separate from independent adjudication.
