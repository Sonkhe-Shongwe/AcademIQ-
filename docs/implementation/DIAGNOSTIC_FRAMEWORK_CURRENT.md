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

## Current EV-0167 disposition

Immediate operational support objective fulfilled: actual owner-observed gated batch COMPLETE, 37 targeted local self-tests, 269 new product checks and 92 retained, 361/361 total at pinned revision. Original evidence remains private; no replay. Resume P2-M01 under ADR-024. D06 cloud held; generalized new-revision impact selection/runner, host deadline and process/capture limits remain backlog; no additional diagnostic feature work required as prerequisite. No formal product acceptance awarded. Earlier dispositions below historical.

### EV-0166 disposition

Actual owner-observed status READY_FOR_OWNER_REVIEW, seven tool pins, 92 retained, 269 remaining, zero launches. Status and preflight consumed. New gated [run bridge](../../tools/diagnostics/run_bridge.py), 9/9 unit tests, 46/46 targeted combined; [run handoff](ADVF_RUN_HANDOFF.md) sole next owner action. Actual 37 self-tests and fresh binding must pass before remaining product execution. No automatic replay or feature hold removal. Prior disposition retained below.

### EV-0165 disposition

REST bootstrap stopped before status launch; same bridge and status-0164 identity retained. [Corrected Git transport handoff](ADVF_STATUS_HANDOFF.md) is sole admitted owner action if no existing attempt. No REST retry, product tests or preflight replay. Actual Windows/WSL remains unverified.

### EV-0164 disposition

Full execute() synthetic companion 6/6 and [status-only bridge](../../tools/diagnostics/status_bridge.py) 9/9 unit tests. Actual Windows/WSL staging and receipt equality pending; [status handoff](ADVF_STATUS_HANDOFF.md) is sole admitted owner action. No product-run command. Targeted self-tests and bounded run dispatch required before actual remaining tests. Prior disposition retained below.

### EV-0163 disposition

Fixed [P2 batch library](../../tools/diagnostics/p2_batch.py) candidate uses real parser and bounded receipts; 10/10 synthetic Node integration checks after private intermediate directory correction (EV-0163). Exact snapshot, sequential receipts, fixed argv, private per-suite environment and conservative budget verified at isolated scope. Complete execute() admission, lock and import binding, host staging, real owner receipt and actual WSL not verified. No product CLI or execution authority yet; next complete and verify full integration. Prior disposition retained below.

### EV-0162 disposition

Bounded Linux capture and exclusive suite receipt libraries 19/19 new synthetic tests (EV-0162). Per-stream caps, same-group settlement and receipt reuse tested on non-root Linux only; actual WSL, escaped descendants, hard host deadline, complete source/tool/runtime binding, fixed batch runner and real core parser integration remain unverified. No product execution CLI yet. Prior EV-0161 disposition below retained for history.

### EV-0161 disposition

Owner confirmation resolves provenance at bounded owner-attested scope (EV-0161); 92 retained historical checks, 269 remaining. Machine chain absent. Admission planner (8/8 isolated synthetic tests) supplies plan only; full adapter still pending, including source/tool pin enforcement, live read-only receipt binding, environment, fixture/process/output custody and resume/report. No replay or product credit. Historical EV-0159 plan below retained.

## Bounded work plan

| ID | Deliverable | Status at EV-0159 |
| --- | --- | --- |
| D01 | Consolidated fail-fast/local/cloud policy and live routing | Adopted; documented |
| D02 | Local preflight / source / permission / DB safety primitives | Pinned Windows/WSL preflight bridge candidate, synthetic tests passed; owner preflight pending |
| D03 | Execution, error capture, structured receipts and shareable draft | Host/WSL preflight and exclusive receipts candidate tested; general execution CLI pending |
| D04 | Recovery and change-aware selection | Receipt reuse, conservative registry, scheduling budget and legacy importer tested synthetically; real provenance and full environment binding pending |
| D05 | Framework self-tests | 39/39 combined rerun EV-0159 (14.425s non-root Linux); Windows mocked, actual owner preflight pending |
| D06 | Cloud integration | Held; separate approval, no activation |
| D07 | Operational validation | Pending P2 legacy receipt reconciliation and remaining 14 suites; no replay of proven work |

[Core](../../tools/diagnostics/core.py) and [self-tests](../../tools/diagnostics/test_core.py) use existing Python standard library only. Core remains a library; [POSIX controller](../../tools/diagnostics/local.py) adds doctor/plan/preflight CLI and batch API; [registry](../../tools/diagnostics/p2_registry.json) pins 18 suites and 37 source/test blobs. [Bridge](../../tools/diagnostics/bridge.py) provides narrow preflight entry point, tested synthetically, not yet owner-verified. Product execution CLI remains unavailable. The intended stable local entry point will expose doctor, preflight, quick/test, diagnose, resume, status/report and audit as incrementally supported commands; do not advertise commands that are not implemented. Per-suite timeout and launch admission (timeout plus five-second IO reserve) exist; no hard whole-host deadline. Known preflight failures receive exclusive receipts after safe directory creation. Conservative selection and legacy importer tested synthetically. Host capture after safe attempt creation implemented; early bootstrap failures remain console-only. Host/WSL deadline admission implemented without hard cross-platform termination guarantee; timeout means unknown process custody. Streaming log bounds, full environment binding, real legacy provenance and status/report/resume remain pending. Core requires trusted adapter to provide reviewed command, binding, exclusive fixture custody and stable private root. Test harness creates disposable synthetic folders; for future owner-local use adapter must set TMPDIR within approved private QA root. Do not run old EV-0155 handoff again.

## Current P2 interruption

EV-0153/0154 evidence supports 92 successful checks (29 direct, prior 63 inferred from sequential gates until actual logs reconciled); 269 planned checks not executed. EV-0155 owner screenshot shows SECOND_LOG_CHAIN before any further suite. Source inspection establishes EV-0154 printed P2_PRIOR_LOG_VERIFIED before opening its file, while EV-0155 requires it inside that file. Preserve all earlier raw logs and staging; do not fabricate the missing marker or alter old logs. Legacy import must independently validate original reports, sequence, source pins and provenance, record missing chain as a limitation and obtain owner observation if needed. Existing runner retired as live action. EV-0157 importer/controller synthetic checks passed; missing hash returns OWNER_PROVENANCE_REQUIRED. EV-0158 bridge self-tests passed (12/12). EV-0159 audit reran all 39 distinct framework tests together successfully; the historical owner operation was the [canonical preflight handoff](ADVF_PREFLIGHT_HANDOFF.md), not a new attempt. Reconcile sanitized result and provenance before remaining suites. No P2 feature work or new acceptance credit until reconciled. Do not replay prior attempts.
