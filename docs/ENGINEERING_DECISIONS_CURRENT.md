# AcademIQ | Decision register

**Latest presentation decision:** [ADR-086](#adr-086--offline-frontend-component-and-read-architecture) admits a local v18 component runtime and cross-workspace read views under the owner's frontend architectural freedom directive. The approval boundary remains owner inspection followed by the applicable independent and installed gates.

**Current decision:** ADR-024 phased portable A6, ADR-050 ANE primary, ADR-076 bounded P4 closure, ADR-077 bounded P5 closure, ADR-078 bounded P6 closure, ADR-079 bounded P7 closure, ADR-080..082 local CPU AI architecture & hardening, ADR-083 formal bounded `P8` closure (`9/11 = 81.8%` closed, `25/33 = 75.8%`), `ADR-084` (`EV-0493`) consolidated Batches A & B, and **`ADR-085` (`EV-0494`) Windows extended-length path support (`> 260` chars), `FX-14 / TG02` native WinRT closed-app Action Center notification resolution, stable backend contracts, & exclusive Codex UI/UX frontend handover**. Formal scorecard stays `9/11` closed (`81.8%`) and `25/33` checks (`75.8%`) pending independent review; final `P10` packaging closure / release readiness explicitly withheld until Codex completes production UI/UX integration and visual verification. [Live state](../CONTINUATION_STATE.json) controls action and [phase policy](PHASE_FOCUS_AND_CLOSURE_POLICY_CURRENT.md) controls holds.

| ID | Decision | Status |
| --- | --- | --- |
| ADR-001 | Product AcademIQ; GitHub slug AcademIQ- | Product name owner-confirmed; slug observed |
| ADR-002 | Independent PilotODIN-style continuation skeleton | Owner requested |
| ADR-003 | R0 additional cost; protect private academic data | Governing constraint |
| ADR-004 | UNISA textbook and Tutorial Letter 101 initial use case | Historical example; institution restriction superseded by ADR-009 |
| ADR-005 | Stack, licence, AI provider, deployment, MVP | Open |
| ADR-006 | Engineering-OS adoption after controlled validation | Proposed |
| ADR-007 | PilotODIN-inspired schema, explicit non-destructive Engineering-OS adapter/migration later | Foundation design decision |
| ADR-008 | Academic organizer/reminder first; exclude full generated notes, exercise banks and broad AI tutoring | Owner direction, 2026-12-09 |
| ADR-009 | Institution-agnostic university application; UNISA only an example | Owner direction, 2026-12-09 |
| ADR-010 | Explore expandable Curriculum Explorer hierarchy and concise keywords | Owner-originated floating feature; not adopted requirement |
| ADR-011 | AI is welcome at any justified sophistication for organization; evaluate value, accuracy, privacy, performance and R0, not arbitrary model limits. Teaching/content-generation non-goals unchanged. | Owner clarification, 2026-12-09; refines ADR-008 |
| ADR-012 | Academic information evolves; support progressive setup and review of later changes rather than requiring all information initially | Owner-endorsed product direction, 2026-12-09; proposed core requirement FR-11, detailed contract pending A1 |
| ADR-013 | Accept A0 documentary baseline and proceed to A1 requirements definition; carry unresolved research/feasibility limitations | Owner continuation following A0 review recommendation, 2026-12-09; scope only |
| ADR-014 | Accept A1 baseline for progression and authorize bounded A2 feasibility; retain AC-01–AC-12 as planning check families, EX-01/02 exploratory | Owner continuation following A1 review recommendation, 2026-12-09; no implementation or architecture approval |

ADR-007: PilotODIN and Engineering-OS schemas are not interchangeable. Preserve original state, authority, evidence and history; audit compatibility before running eos-init/migrate. One live authority. Record each future decision's source/date, alternatives, consequences, status and supersession.

New decisions supersede conflicting prior research proposals. See [direction record](research/A0_OWNER_PRODUCT_DIRECTION_2026-12-09.md).

ADR-011: The capability boundary is product purpose, not AI sophistication. Candidate intelligent features are documented in the [product narrative](MASTER_SPECIFICATION.md#product-narrative-and-structural-outline); no provider/model selection or implementation authorization follows.

ADR-012: See [consolidated proposal](research/A0_3_CONSOLIDATED_PRODUCT_PROPOSAL_2026-12-09.md). Later information is not automatically authoritative; confirm consequential changes and preserve history. No assumption of automatic university monitoring or integrations.

ADR-013: [A1 proposal](requirements/A1_PRODUCT_REQUIREMENTS_PROPOSAL_2026-12-09.md) defines candidate contracts and quality checks. No inferred adoption of every priority, numerical threshold or implementation decision.

ADR-014: See [A2 initial feasibility](research/A2_INITIAL_FEASIBILITY_2026-12-09.md). Windows-first local-first is a provisional research recommendation, not a platform decision. Exact check thresholds, providers and technologies remain open.

## Proposed technical decision (not adopted)

ADR-015 (PROPOSED, 2026-12-09): Local-first Windows desktop with Tauri/Rust, React/TypeScript/Vite, SQLite and on-demand Python worker; native notification scheduling and bounded constraint optimization require target evidence. Provider-neutral optional AI, no mandatory cloud or persistent model. See [A2.4](research/A2_4_CONSOLIDATED_TECHNOLOGY_RECOMMENDATION_2026-12-09.md). Owner review and runtime gates pending; no implementation authority.

## Conditional architecture planning

ADR-016 (owner continuation 2026-12-09): accept A2 documentary recommendation as conditional A3 planning baseline; runtime debt retained, no unconditional feasibility closure or implementation authority. ADR-015 remains provisional as technology selection.

ADR-017 (PROPOSED): single authoritative local core, typed application commands, versioned source/change review, durable native reminder intent, private staged file custody, optional provider/worker ports and independently validated schedule proposals. See [architecture package](ARCHITECTURE.md). Logical model and contracts await owner adoption; physical schema and runtime technology remain conditional. Explorer and natural-language commands remain exploratory.

## Native integration and A4 authorization

ADR-018 (owner authorization, 2026-12-09): One-time native Engineering-OS v2.0.0 migration supersedes ADR-007's pending compatibility decision. Preserve all prior history, evidence and approvals with one live authority. A3 logical architecture accepted provisionally for design only; A4 UI/UX and isolated synthetic prototypes authorized. A2 TG01-TG08 open. No production, final stack or global change approval. See [migration](continuation/MIGRATION_2026-12-09.md).

ADR-019 (PROPOSED, 2026-12-09): Adopt the "Calm Academic Precision" Operate-mode visual identity, Warm Paper Light / Night Study Dark token system, non-color-only semantic status badges, Emil Kowalski motion grammar, React 19 compound-component blueprint, and 5-view information architecture (`Today & Overview`, `Modules & Documents`, `Calendar & Planner`, `Change Review`, and exploratory `Curriculum Explorer [EX-01]`) demonstrated in `design/prototype/`. Owner review pending; no production dependency versions or A2 gates closed. See [design system](design/DESIGN_SYSTEM.md) and [UI/UX specification](design/A4_UI_UX_SPECIFICATION.md).

## ChatGPT-led delivery and retired alternatives

ADR-020 (owner direction, 2026-12-09): ChatGPT assumes lead delivery; retire Claude's unpublished alternative and do not resume/merge/publish it. Existing public source and historical evidence preserved. Current design candidate is `design/prototype-next/`; original Gemini prototype is a reference only. Owner screenshot confirms landing-page rendering, not formal design adoption. Engineering-OS native continuation stays canonical; runtime optional for connector delivery; TG07 applicability to be reconciled at A5. P0-P10 proposed for measurable development; no new denominator, phase authority, product credit or final stack adoption. Owner-local custody remains unknown until verified. See [EV-0017](evidence/2026-12-09-governance-reconciliation.md).

## A4 acceptance and A5 authority

ADR-021 (owner approval, 2026-12-09): adopt verified ChatGPT candidate `design/prototype-next/` at 3c093c3 as design baseline; close A4 and authorize autonomous A5 implementation blueprint within existing constraints. Preserve historical ADR-019 and original prototype, no new product scope or adoption of provisional runtime stack, EX-01/02, technical thresholds or changed denominators. A6, release and restricted operations require separate authority. [EV-0027](evidence/2026-12-09-A5-adoption-and-blueprint-start.md).

## A5 governance integration disposition (proposal and adoption history)

ADR-022 (PROPOSED, 2026-12-10): Require native continuation schema, canonical integrity, preserved evidence, expected-HEAD publication and recovery/isolation behavior. Treat external Engineering-OS/Antigravity execution runtime as optional for connector delivery unless actual chosen work requires it. Preserve local hooks/configuration and original migration evidence; do not assume local runtime or custody verification. Explicit owner adoption and applicable evidence required before changing prerequisite or closing TG07/F-04. No scope, denominator or production authority change. [B3 plan](implementation/A5_FEASIBILITY_AND_RESOURCE_PLAN.md#5-tg07-disposition-proposal-adr-022-proposed), [EV-0029](evidence/2026-12-10-A5-B3-gate-plan.md).

## Feasibility authority and governance adoption

ADR-022 adopted by explicit owner decision 2026-12-10. Native continuation and safeguards mandatory; external execution runtime optional for connector delivery except actual dependency. Local custody/hooks not attested; TG07/F-04 remain open until applicable evidence and disposition. ADR-023 (owner grant, 2026-12-10): bounded autonomous isolated A2/A5 synthetic feasibility probes with existing permitted runtimes; optional AI disabled initially pending evidence. R0 and all existing restrictions preserved; no A6, installation, private transfer, settings/reboot, release or deployment authority. See [EV-0031](evidence/2026-12-10-A2-A5-portable-probes.md).

## A5 adoption and phased portable production

ADR-024 (owner decision, 2026-12-10): adopt A5 blueprint and authorize phased A6 production of independently testable portable components. Preserve all applicable technical prerequisites, 12 AC / 4 F / 8 TG and original 33 delivery check IDs, Engineering-OS governance and R0. Optional AI stays disabled initially. No irreversible native stack choice, installation, paid service, private transfer, deployment, release or A7 grant. P0 dependency-free JavaScript command boundary/coordinator executable portable implementation/reference; no final runtime choice. Full verification, conditional P8 disposition and empirical thresholds separate. [EV-0037](evidence/2026-12-10-A6-P0-command-boundary.md).

## ADR-025 | Bounded native P0 feasibility authority (adopted 2026-12-10)

Owner explicitly authorizes isolated native Tauri P0 feasibility build and necessary verified R0 project-scoped dependency downloads. No global installation, production data, deployment or release. This is an evaluation grant, not final stack adoption, production-native commitment, installer permission, private transfer, destructive operation or A7 authorization. Preserve ADR-024 portable grant and all original checks, native/rights prerequisites, P0 closure-first direction and R0. Exact proposed direct pins 2.13.0/2.8.0; use installed Rust 1.99.1 MSVC. Verify official registry lock, exact crate artifacts, license texts and build-script obligations before locked offline compile in isolated non-elevated target workspace. Existing owner-local synchronization remains separate; owner must perform guarded fast-forward. No routine approval for admitted probe steps; no widening scope. [EV-0048](evidence/2026-12-10-EV-0048-native-probe-preparation.md).

ADR-025 clarification (owner direction, 2026-12-10): Administrator PowerShell is the standard owner-local terminal. The preparation script accepts it; its dependency origin, hash, audit, workspace and no-overwrite safeguards are unchanged. No global change or further authority implied. Actual application operation without elevation remains a separate target test, not a restriction on the owner's terminal. EV-0048 historical evidence unchanged.

ADR-025 operational clarification (owner direction, 2026-12-10): one permanent primary-clone workspace with Git-ignored `.academiq-local/` for execution artifacts, dependencies and raw evidence. [Workspace policy](implementation/LOCAL_WORKSPACE_CURRENT.md) supersedes prior temporary staging instructions. No change to authority or acceptance criteria.

## ADR-026 | Phased native P0 implementation (adopted 2026-12-10)

Owner explicitly authorizes phased native P0 using Tauri, Rust and SQLite, Windows storage, recovery, worker management, synthetic integration and necessary verified R0 project-scoped dependencies, engineering autonomy within P0 and original acceptance retained. This supersedes ADR-025's feasibility-only limit for P0 source and synthetic target integration; retains ADR-024 portable reference and TG01/TG05/TG07/TG08 prerequisites. Tauri/Rust/SQLite is the reversible implementation route, not irreversible production/release selection. No global installation, production data, deployment, release, installer execution, P1 deferral or A7 authority. Preserve permanent workspace, historical executable and lock evidence. [EV-0059](evidence/2026-12-10-EV-0059-native-store-start.md). No repeated routine approval within grant.

ADR-026 operational continuation (EV-0078): owner explicitly lifts prior development pause. Existing grant, P0 closure-first strategy and restrictions unchanged. [Receipt](evidence/2026-12-10-EV-0078-native-worker-lifecycle-prepared.md).

## ADR-027 | Scoped P0 installed acceptance (adopted 2026-12-10)

Owner approves controlled project-local synthetic installation, launch/relaunch, offline observation and identity-guarded removal of the exact EV-0103 installer only. Adopt P0 resource limits: open idle private <=350 MB, additional specialist private <500 MB, available reserve >=500 MB, one heavy job; decimal MB; latency descriptive. This narrowly supersedes ADR-026 installer execution hold. All other safeguards, original denominators and applicable TG obligations retained. No global changes, real data, public distribution, A7 or P1 deferral. Owner requests consolidated milestone-oriented verification, reuse prior results, no redundant cycles. [EV-0104](evidence/2026-12-10-EV-0104-installed-acceptance-grant.md).

ADR-027 operational clarification (EV-0105): Owner mandates Administrator PowerShell for all owner-local commands, including installation and acceptance. No terminal exception. Same approved synthetic installer, thresholds and scope. Record elevated evidence honestly; ordinary-user compatibility not established, no acceptance criterion silently waived. [EV-0105](evidence/2026-12-10-EV-0105-administrator-only-workflow.md).

ADR-027 disposition (EV-0109/0110): exact installer execution and removal completed; bounded P0 closure accepted. Grant consumed, not a standing installer permission. Adopted resource limits remain; ordinary-user, general long-path, full cold/warm, specialist workload, upgrade and production rights obligations remain open. P1 portable already authorized by ADR-024. [Closure evidence](evidence/2026-12-10-EV-0110-p0-bounded-closure.md). No new ADR or authority change.

## ADR-028 | One-time project-scoped P1 WSL verification setup (adopted 2026-12-11)

Owner expressly approves setup within existing Ubuntu-24.04 for synthetic verification only: exact Node 22.16.0, Playwright 1.57.0 and its pinned Chrome for Testing browser; necessary wheel-only local dependencies after published digest/rights checks, R0 software cost. Private ext4 companion is necessary for POSIX custody and is a scoped execution snapshot, not a second authoritative clone. Logs/archive under primary clone ignored .academiq-local/p1-wsl. Preserve Administrator PowerShell host workflow; WSL UID recorded. One-time P1-WSL-001 operation prepared, not executed; no replay of partial state without reconciliation. No system/global installation, new distro, settings/policy changes, paid service, private data/transfer, native stack commitment, installer replay, deployment, release, A7 or denominator change. Original FX-06 target and applicable TG05 retained; no acceptance credit on approval. [EV-0121](evidence/2026-12-11-EV-0121-p1-wsl-setup-grant.md).

## ADR-029 | Scoped Ubuntu browser library recovery (adopted 2026-12-11)

Owner expressly approves the necessary Ubuntu-24.04 system library installation only: libnspr4, libnss3, libasound2t64 and necessary direct libasound2-data. Guard signed Ubuntu APT transaction by simulation and version pins, no upgrades/removals/unrelated packages, config or repos. Root only for this transaction, browser non-root. P1-WSL-001 partial retained; P1-WSL-002 recovery prepared, no replay or redownload. Embedded exact-build browser credits replace overly narrow standalone notices gate, not full release rights audit. All other ADR-028 restrictions and original criteria retained. [EV-0122](evidence/2026-12-11-EV-0122-p1-wsl-library-recovery-grant.md).

## ADR-030 | Diagnostic-informed APT refresh and recovery (adopted 2026-12-11)

Owner approves narrow refresh of signed indexes in existing Ubuntu-24.04 and resumed ADR-029 four-package grant after diagnostic. P1-WSL-003 only; no repository changes, unrelated packages, upgrades/removals, toolchain replay or broader system approval. Preview fresh exact version plan, acquire archives before install, check package state, separate readiness and exact tests, single gated host block. Preserve prior failure logs and partial setup; no native/production/release/A7 authority or criterion changes. [EV-0123](evidence/2026-12-11-EV-0123-p1-wsl-diagnostic-recovery.md).

## ADR-031 | Bounded P1 Windows target follow-up (adopted 2026-12-11)

Owner assents to complete remaining portable migration custody verification and narrow P1 synthetic Windows native development/verification for original FX-06 and applicable TG05. Conditional on portable batch passing and exact rights/toolchain preflight; existing rights-cleared R0 tools/dependencies, distinct synthetic candidate, preserve accepted P0, no additional dependency acquisition or installations, settings changes, production data, irreversible commitment, deployment, release, A7 or P2 progression. No change to criteria or denominator. [Plan](implementation/P1_TARGET_VERIFICATION_PLAN.md), [EV-0130](evidence/2026-12-11-EV-0130-p1-migration-custody-target-grant.md).

## ADR-032 | Bounded P2 Windows target follow-up (adopted 2026-12-12)

Owner explicitly approves bounded P2 synthetic Windows-target development and verification for FX-09 and applicable TG05 under EV-0211 constraints. Portable prerequisite passed. Existing rights-cleared R0 tools/dependencies only, distinct synthetic candidate and private project custody; preserve P0/P1. No installation, new dependencies/settings, production data, CI, paid services, private transfer, native reminder delivery, irreversible commitment, deployment, release, A7 or acceptance change. Stop for newly indispensable restricted prerequisite. [Plan](implementation/P2_TARGET_VERIFICATION_PLAN.md), [EV-0212](evidence/2026-12-12-EV-0212-p2-target-grant.md).

ADR-032 disposition EV-0223: bounded target purpose fulfilled; no replay or extension. Original FX-09 accepted from combined evidence, repeated extra-refresh diagnostic stops retained. [Closure](evidence/2026-12-12-EV-0223-p2-bounded-closure.md). No criteria change or broader authority.

## ADR-033 | P3 per-proposal scheduling preference admission (adopted 2026-12-12)

Owner explicitly approves the EV-0255 [preference contract](implementation/P3_PREFERENCE_CONTRACT_PROPOSAL.md) as proposed and directs implementation and verification. Admit optional closed PreviewPlan preferences (bufferMinutes 0..120, preferredWindows max 100 existing intervals) under existing ADR-024. Absent field preserves exact legacy behavior, no reusable default persistence or database migration. Reviewed inputs persisted with existing plan proposal, normalized and digest-bound; independently validated acceptance, protected facts and existing receipt/version semantics unchanged. Preserve conservative date-only cutoff. No new operation, native expansion, installation, production data, CI, paid service, private transfer, release, A7 or scope/denominator change. No new product acceptance on approval. [EV-0261](evidence/2026-12-12-EV-0261-p3-approved-preference-implementation.md).

## ADR-034 | Bounded TG04 Windows reference-target benchmark (adopted 2026-12-12)

Owner explicitly approves proposed bounded TG04 reference-target benchmark using existing suitable runtimes only. One-use w264 synthetic workload pairs, read-only preflight, local licence/runtime checks, Administrator PowerShell and primary ignored workspace. No native application expansion, install/download, configuration changes, private transfer, production data, paid services, CI, release, A7 or changed acceptance criteria. Stop if prerequisite missing or memory reserve breached. Preserve prior portable results; no replay. [Target plan](implementation/P3_TG04_TARGET_BENCHMARK_PLAN.md), [EV-0264](evidence/2026-12-12-EV-0264-p3-tg04-windows-benchmark-handoff.md). No acceptance credit on approval.

EV-0266 disposition of ADR-034: w264 licence preflight stop preserved; w265 6/6 actual owner-observed Windows synthetic paired benchmarks complete, purpose fulfilled and consumed. No replay, native reminder grant, installation or authority extension. P3 bounded accepted; P4 portable under ADR-024, applicable TG02/TG05 retained. [Closure](evidence/2026-12-12-EV-0266-p3-bounded-closure.md).

## ADR-035 | Bounded P4 native notification feasibility (adopted 2026-12-12)

Owner explicitly authorises bounded native Windows notification feasibility and prototype development using existing tools, synthetic data and R0 additional cost, without installations, system settings changes or reboot. Actual target experiments require applicable approval. This admits read-only API/identity/dependency preflight and isolated synthetic project-only prototype development/verification. It does not admit OS registration, scheduling, cancellation, notification delivery, package installation, privilege/workflow exceptions, or irreversible stack selection. Preserve ADR-024 portable scope, TG01/TG02/TG05 prerequisites, all original FX-13/14/15 and milestone requirements, resource limits and prior rights evidence. Existing rights-reviewed tools only; no new dependencies, CI, production/private transfer, paid services, release or A7. Stop for target-specific approval after feasibility review. [Plan](implementation/P4_NATIVE_FEASIBILITY_PLAN.md), [EV-0301](evidence/2026-12-12-EV-0301-p4-native-feasibility.md). No acceptance credit on approval.

## ADR-036 | One bounded P4 native target probe (adopted 2026-12-13)

Owner explicitly authorises the bounded EV-0302 native target probe as proposed, including the temporary test notification identity, up to two one-shot scheduled tasks, least-privilege helper execution, one synthetic notification and exact cleanup. All other restrictions remain. This is one synthetic feasibility attempt only, not production admission, installation, full native adapter or acceptance authority. Sole owner command workflow remains Administrator PowerShell; only the designated logged-on interactive helper runs with a limited token through normal scheduler semantics. No credentials, service account, token manipulation, policy bypass, recurring task, arbitrary command, unrelated settings changes, installation, reboot, private data, paid dependency, CI, release or A7. Stop if compilation, existing tool rights/identity, actual prerequisites, token or scope fail; no repeat without explicit applicable approval. [Exact historical proposal](implementation/P4_NATIVE_TARGET_PROBE_PROPOSAL.md), [active handoff](implementation/P4_NATIVE_TARGET_PROBE_HANDOFF.md), [EV-0303](evidence/2026-12-13-EV-0303-p4-authorised-target-probe-preparation.md). Original TG01/TG02/TG05 and FX-14/15 remain open. No credit from authorisation or preparation.

EV-0304/0305 disposition of ADR-036: one attempt and read-only diagnostic consumed, root cause unresolved. No replay.

## ADR-037 | Single bounded instrumented native probe (adopted 2026-12-13)

Owner explicitly authorises one fresh bounded instrumented native notification probe as proposed EV-0305. One dedicated temporary per-user Start shortcut/AUMID, one one-shot limited interactive delivery task, at most one harmless synthetic toast, exact owned-object cleanup. Administrator PowerShell for owner commands; normal limited helper, existing signed tools and R0 only. No replay of ADR-036 or EV-0306, no cancellation sentinel repeat, no history enablement, settings change, installation, token manipulation, policy bypass, credentials, reboot, unrelated tasks, real/private data, paid services, CI, deployment/release or A7. Original TG01/TG02/TG05, FX-14/15 and all other requirements retained. Any further attempt or broader effect needs separate applicable approval. [EV-0306 preparation](evidence/2026-12-13-EV-0306-p4-instrumented-probe-prepared.md); [exact handoff](implementation/P4_INSTRUMENTED_TARGET_PROBE_HANDOFF.md). No acceptance credit.

EV-0307 disposition: ADR-037 consumed; actual helper launched, stage 33 exit captured, cleanup verified by runner. No attributable native notification or acceptance credit. Read-only classification under ADR-035 only; no replay or further effects. [Evidence](evidence/2026-12-13-EV-0307-p4-stage33-token-stop.md).

EV-0308 disposition: read-only classification fulfilled; disabled Admin Approval Mode strongly explains stage 33. Current native route parked pending explicit owner environment/scope decision. No settings change, reboot or further probe authority. [Evidence](evidence/2026-12-13-EV-0308-p4-uac-context-reconciled.md).

## ADR-038 | Bounded custom desktop popup/tray feasibility (adopted 2026-12-13)

Owner explicitly authorises bounded custom desktop notification and background system tray prototype development and verification using existing tools, R0, preserving all original requirements and safeguards. No UAC changes, automatic startup registration or scope reductions. Interpret as isolated synthetic application-owned popup/tray effects during an explicit, bounded user-launched prototype only. No WinRT toast or old scheduler replay, service/task/startup registration, installer, system settings change, privilege bypass, account changes, reboot, real academic data, new dependencies, paid services, CI, release or A7. No production integration or irreversible stack commitment. Original FX-14/15, TG01/02/05, resource and privacy obligations retained. [Evidence](evidence/2026-12-13-EV-0309-p4-custom-popup-prototype.md), [handoff](implementation/P4_CUSTOM_POPUP_PROTOTYPE_HANDOFF.md). No acceptance credit on approval or preparation.

## ADR-039 | Isolated custom notification integration experiment (adopted 2026-12-13)

Owner explicitly authorises bounded custom notification integration experiments using the existing synthetic v16 database and reminder controller, automated verification, R0, existing safeguards; no production data, Windows configuration changes, startup registration or scope reductions. ADR-039 admits isolated disposable synthetic store/controller and separate durable custom journal candidate and tests only, including existing private POSIX companion execution. No actual OS popup, native scheduling/replay, production binding/migration, new packages, startup, UAC/account changes, new service, installation, CI, release or A7. All original requirements and holds retained. [EV-0313](evidence/2026-12-13-EV-0313-p4-custom-journal-integration.md). No native or product acceptance credit.

## ADR-040 | Combined synthetic desktop reminder vertical slice (adopted 2026-12-13)

Owner authorises the EV-0315 combined synthetic desktop reminder vertical slice, including implementation, autonomous verification and one bounded Windows execution using existing tools; all safeguards, original requirements and R0 retained, no production data, UAC changes, startup registration, installation or scope reduction; minimise manual intervention. ADR-040 adopts the exact bounded proposal: one disposable v16 integration, one Windows interactive helper and at most one generic application-owned popup, no production binding/migration, native toast/task replay, services, account/settings changes, new dependencies, networking service, CI, release, A7 or phase advancement. No automatic retry; one exact pinned batch only. [EV-0316](evidence/2026-12-13-EV-0316-p4-combined-desktop-prepared.md), [handoff](implementation/P4_COMBINED_DESKTOP_VERIFICATION_HANDOFF.md). No product credit before original acceptance.

## ADR-041 | Gated timing-corrected combined synthetic verification (adopted 2026-12-13)

Owner authorises the EV-0318 timing correction and one fresh bounded combined verification batch; first verify complete database sequence autonomously without Windows effects; preserve all safeguards, evidence, requirements and R0. ADR-041 admits the exact corrected isolated synthetic candidate and one fresh automated target batch only, gated by successful complete database-only verification before Windows compilation or display. No production data/binding, UAC/account/startup changes, native scheduling/replay, installation, dependencies, scope reduction, CI, release, A7 or phase advance. Preserve EV-0316/0317/0318 attempts; no replay. [EV-0319](evidence/2026-12-13-EV-0319-p4-timing-corrected-gated-batch.md). Actual full database-only test pending; no new product credit.

## ADR-042 | Bounded synthetic custom reminder application-host integration (adopted 2026-12-13)

Owner authorises EV-0320 bounded application-host integration of the verified custom reminder mechanism into AcademIQ, with autonomous synthetic testing, existing tools and R0; preserve all original requirements, safeguards and evidence, no production data, new Windows effects, UAC changes, startup registration, installation or scope reduction; prioritise tangible product development. ADR-042 admits synthetic-only source integration and disposable tests in existing application host and private POSIX runtime. No real adapter activation, native scheduling/replay, production use/binding/migration, new dependencies, Windows/account/settings changes, new services, installation, CI, release, A7 or phase advancement. Prior exact grants consumed. No default profile or acceptance changes. [EV-0321](evidence/2026-12-13-EV-0321-p4-custom-application-host-integration.md). Actual HTTP verification pending; no new formal credit.

## ADR-043 | Bounded actual Windows adapter in synthetic application host (adopted 2026-12-13)

Owner authorises EV-0322 bounded real Windows adapter integration into the AcademIQ application host, with autonomous no-effect verification first and one bounded synthetic Windows execution; preserve original requirements, safeguards, evidence and R0; no production data, UAC changes, startup registration, installation or scope reduction; minimise manual intervention. ADR-043 admits isolated synthetic-only application-host owned adapter source and disposable tests, then one exact target batch with at most one generic popup only after all no-effect tests pass. No production use/binding/migration, native scheduling/replay, account/settings changes, new dependencies/services, installation, CI, release, A7 or phase advancement. Prior exact grants consumed. No default profile change. [EV-0323](evidence/2026-12-13-EV-0323-p4-windows-application-host-adapter.md). Full no-effect gate and exact one target pending; no new formal credit.

## ADR-044 | Resource-aware synthetic Windows application-host admission (adopted 2026-12-13)

Owner authorises EV-0325 resource-aware admission correction and one fresh bounded synthetic application-host verification batch; autonomous verification before Windows execution; preserve existing memory thresholds, safeguards, historical evidence, original requirements and R0; no system configuration changes, production data or scope reduction. ADR-044 admits bounded synthetic-only source correction, read-only resource readiness and disposable no-effect tests, then one exact target batch with at most one generic popup only after all no-effect tests pass. No old attempt replay or historical settlement; no production binding, UAC/startup/account/WSL configuration changes, native replay, dependencies, installation, P5, CI, release or A7. [EV-0326](evidence/2026-12-13-EV-0326-p4-resource-aware-admission.md). No change to thresholds or historical UNKNOWN. Full gate and one actual target pending; no new formal credit.

## ADR-045 | Reusable synthetic custom session service (adopted 2026-12-13)

Owner authorises EV-0327 reusable custom session reminder service integration including multiple synthetic reminders, durable delivery management and autonomous no-effect verification; preserve original requirements, safeguards, historical evidence and R0; no new Windows effects, production data, system configuration changes, installation or scope reduction; prioritise tangible product development. ADR-045 admits explicit isolated no-effect reusable application-host profile and synthetic tests only. No real adapter activation, production binding, native replay, UAC/startup/account/WSL settings, installation, dependencies, P5, CI, release or A7; previous one-shot authorities remain consumed. [EV-0328](evidence/2026-12-13-EV-0328-p4-reusable-custom-session.md). Fixed 32 persistent attempts only for disposable synthetic scope; no production budget decision. Actual HTTP pending; no formal credit.

## ADR-046 | Restored-UAC bounded native feasibility probe (adopted 2026-12-13)

ADR-046 / EV-0330: Owner elects P4 closure before P5, reports owner-managed UAC restoration and restart; screenshots show EnableLUA=1 with non-elevated and Administrator sessions separately. Authorises one fresh bounded synthetic native notification probe with corrected security context, existing tools, R0, preflight and cleanup, preserving least privilege, original requirements and historical evidence. One dedicated temporary identity/shortcut, one limited interactive one-shot task, at most one harmless uniquely labelled synthetic toast, exact owned-object cleanup. No replay of ADR-036/037 or other consumed grants, additional system settings/account/startup/WSL changes, reboot, installation, dependencies, production data/binding, private transfer, CI, deployment/release, A7 or scope reduction. No automatic retry; exact candidate only. Native helper token and actual delivery unverified until execution. [EV-0330](evidence/2026-12-13-EV-0330-p4-restored-uac-probe-prepared.md).

EV-0331 ADR-046 consumed: exact restored-UAC source recovery and preparation succeeded, helper ran in window with non-elevated limited split token (type 3), stage 43 STOP 0x80131604 before Show, no notification observed, exact cleanup verified by runner. Historical failures retained. Underlying exception not captured; no replay or new effects. Read-only diagnosis/source-only proposal under ADR-035; any fresh target operation requires separate explicit approval. [EV-0331](evidence/2026-12-13-EV-0331-p4-native-setting-stop.md).

## ADR-047 | Bounded stage 43 settings diagnosis (adopted 2026-12-13)

ADR-047 / EV-0332: Owner authorises bounded stage 43 diagnosis and exception instrumentation, followed by one fresh synthetic native diagnostic probe if justified. Documentation confirms Setting may throw for incomplete registration; EV-0331 outer reflection error alone cannot classify it. One exact new candidate with bounded allowlisted exception chain, explicit settings outcome and seven compiled no-effect instrumentation assertions before external effects; one temporary dedicated shortcut/identity, one limited interactive one-shot task, at most one unique generic synthetic toast only if Setting explicitly Enabled, exact cleanup. Existing tools R0, no blind retry, no consumed grant replay, settings/account/startup/WSL changes, installation/dependencies, reboot, production data/binding, private transfer, scope reduction, P5, CI, release or A7. Original requirements and permission/token guards retained. [EV-0332](evidence/2026-12-13-EV-0332-p4-settings-diagnostic-prepared.md).

EV-0333 ADR-047 consumed: actual EV-0332 source verification, preparation and compiled seven-assertion gate passed by runner; limited token verified, stage 43 STOP inner 0x80070490 ERROR_NOT_FOUND, no setting, no Show, no visible delivery, exact cleanup true. No replay. Owner elects continued P4 registration investigation. Repeated temporary shortcut-only WinRT route parked; new registration effects, dependency acquisition or installation require separate explicit authority. [EV-0333](evidence/2026-12-13-EV-0333-p4-registration-route-review.md). Registration proposal not adopted; no new ADR or effects.

## ADR-048 | Project-local SDK acquisition and no-effect compilation (adopted 2026-12-13)

ADR-048 / EV-0335: Owner explicitly authorises project-local official pinned Microsoft.WindowsAppSDK 2.7.2 NuGet graph acquisition, dependency/licence verification and bounded no-effect compilation of isolated helper, R0. No global or runtime installation, application registration, notification display, configuration change, production data, replay, P5, CI, release or A7. Acquisition-only gate first, review exact graph, signature/hash, vulnerability and licence evidence before no-effect compile under same authority. No bootstrap activation or running built artifact. No production dependency selection. [EV-0335](evidence/2026-12-13-EV-0335-p4-sdk-development-prepared.md).

## ADR-049 | SDK registration-only feasibility (adopted 2026-12-13)

ADR-049 / EV-0345: Owner explicitly approves EV-0344 bounded SDK registration-only feasibility: develop/compile one isolated framework-dependent unpackaged helper with existing verified SDK graph, explicit runtime binding without restore or install, one least-privilege registration experiment, one temporary limited interactive task if necessary, dedicated identity with absence/ownership readback, independent read-only permission evidence, supported exact owned cleanup and verified task removal. Administrator PowerShell; no notification display/Show, scheduling/cancellation, direct policy edits, unrelated registry changes, new dependencies, system/account/UAC/startup changes, production data, paid services, CI/release/P5/A7 or scope reduction. No replay. No runtime effect before exact version/runtime, identity, permission inspection path and cleanup admission; unknown remains unknown. Preserve all evidence and R0.
[EV-0345](evidence/2026-12-13-EV-0345-p4-sdk-registration-authorized.md).

EV-0348: Owner expressly approves incidental creation of standard per-user Windows App SDK cache directory through supported SDK registration and cleanup only, leave directory in place, verify dedicated AcademIQ object cleanup, preserve all existing safeguards, acceptance requirements and R0. This is a narrow amendment to ADR-049, not a new attempt or broader grant. No manual directory creation/removal, no other shared effects admitted; original exact binding, least privilege, permission, ownership, cleanup, no Show/install/settings/production/P5/CI/release/A7 and no replay conditions remain. [EV-0348](evidence/2026-12-13-EV-0348-p4-cache-disposition-component-inventory.md).

## ADR-050 | AcademIQ-owned notification engine and product portability (adopted 2026-12-13)

ADR-050 / EV-0364: owner adopts AcademIQ-owned Notification Engine (ANE) as primary reminder delivery direction; native OS notification adapters optional integrations, not required by the core. Windows-first, not machine-specific: ordinary application operation must not depend on administrator privileges, UAC changes, Windows notification configuration, development tools, WSL, particular accounts/paths, or internet. Use replaceable host/custody/presentation adapters, explicit tray-running consent, persistent reminder history and recovery, and respect user notification preferences. Existing ordinary-user evidence is incomplete. Existing owner-local Administrator PowerShell development workflow unchanged. Preserve original FX-14/15, TG02 and closed-process delivery obligations as open pending explicit acceptance disposition; no false equivalence of hidden window and terminated process, no denominator/credit change. ADR-049 parked for new execution; EV-0363 invocation observed at readiness, terminal outcome unknown, reconcile before external effects or replay. After settlement, reuse EV-0320/0327/0329 and develop portable ANE integration under ADR-024 with existing R0 tools, synthetic fixtures and no new OS effects, install/startup/settings/dependencies, production data, CI, release, P5 or A7. Native target effects and final production binding require applicable authority.
[Evidence](evidence/2026-12-13-EV-0364-ane-architecture-adoption.md); [architecture](implementation/P4_ANE_ARCHITECTURE_CURRENT.md).

## Consumed ANE target grants (historical only)

Exact decision text and dispositions: [Exact pre-maintenance version](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md); [evidence register](evidence/README.md); [exact prior state](evidence/history/2026-12-14-EV-0450-pre-maintenance-continuation.json). No executable authority or replay.

## ADR-051 | Bounded ANE desktop verification macro (adopted 2026-12-13)

Consumed EV-0373 STOP. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-052 | Corrected ANE desktop recovery (adopted 2026-12-13)

Consumed EV-0376 STOP. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-053 | Corrected evidence recovery (adopted 2026-12-13)

Consumed EV-0379 STOP. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-054 | ANE startup recovery and binary reuse (adopted 2026-12-13)

Fulfilled/consumed EV-0382. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-055 | Bounded ANE-08 tray verification (adopted 2026-12-13)

Consumed EV-0388 STOP. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-056 | Fully automatic ANE-08 verification (adopted 2026-12-13)

Consumed EV-0392 STOP. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-057 | Automatic delivery recovery (adopted 2026-12-13)

Fulfilled/consumed EV-0395. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-058 | Standard-user presentation verification (adopted 2026-12-13)

Fulfilled/consumed EV-0398. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-059 | Full ordinary-user ANE build and target (adopted 2026-12-14)

Consumed EV-0422 STOP. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-060 | Corrected ANE preflight recovery (adopted 2026-12-14)

Consumed EV-0424 STOP. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-061 | Full ANE verification after preflight PASS (adopted 2026-12-14)

Consumed EV-0427 STOP. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-062 | Corrected page-aligned ANE verification (adopted 2026-12-14)

Consumed EV-0430 STOP. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-063 | Narrow Rust recovery and original ANE target (adopted 2026-12-14)

Consumed EV-0433 STOP. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-064 | Corrected supervisor-only build and ordinary-user target (adopted 2026-12-14)

Consumed EV-0436 STOP. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-065 | Direct prepared ordinary-user target (adopted 2026-12-14)

Consumed EV-0439 STOP. [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-066 | Consolidated no-build ordinary-user target (adopted 2026-12-14)

Consumed EV-0442 STOP (unissued). [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## ADR-067 | Direct prepared optimised target in fresh shell (adopted 2026-12-14)

Consumed EV-0445 STOP (issued). [Original approval and disposition](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/ENGINEERING_DECISIONS_CURRENT.md).

## Current engineering evidence

EV-0445 actual ordinary-user host resource compliance: conservative aggregate 301129728 bytes (350000000 ceiling), reserve 1017262080 bytes (500000000 minimum), 15 samples, host exit 1, total 8/9, active 0, forced cleanup flag. EV-0446 target STOP ANE_PROCESS_CHANNEL, exact native role/first predicate unknown; presenter readiness/completion receipts absent. EV-0447 9/9 synthetic transport tests, EV-0448 4/4 synthetic caller tests, EV-0449 6/6 synthetic stage tests; not native acceptance. Existing five verified binaries and 68 original regression results remain historical at original pins; changed source/dependencies require applicable affected verification. Previous issued workspaces and evidence immutable. Source-only: choose smallest decisive native isolation/settlement contract; complete affected receipt and custody readiness. A shorter run needs separate explicit admission and cannot satisfy the existing exact nine-process full acceptance. No Windows effects, restaging, compilation, historical regression replay, resource/acceptance changes or automatic retries. Live state governs. [Current handoff](implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md).

## ADR-068 | One no-build full acceptance batch (adopted 2026-12-14)

ADR-068 / EV-0453: explicit one-use owner authority for candidate 338da8f69e9f41331d4d542c288915a725dc2353, run.ps1 blob 7ca8506ce4e04de99ef933b3cac95df499c38383, stage e5381ea26b10b0e6ec061b440938d8d7d83118e0, contract f3b69f169f8ae7a9f7f802beb2396baaa65a2a7f, launcher 25cc6e0e4db83db52c53f64b39ba1a1261e32ebd. PREPARED authority only, not issued or locally staged. Existing Administrator x64 Windows PowerShell 5.1; pinned source parser and provenance preflight, fresh protected .academiq-local/p4-ane-end/.academiq-local/p4-ane-0434, copy five existing binary pins, then separate fresh NoProfile parent and ordinary-user Explorer issuance. Exact full nine-process acceptance, zero active, clean paired receipts, 350000000 aggregate, 500000000 reserve, 150000000 parent, 50000000 helper, original deadlines and all original acceptance predicates unchanged. 68 historical regression results remain historical; 23 synthetic tests and four staging tests only at recorded scope. No recompilation, historical regression replay, automatic retry, new dependencies, settings, installation, CI, private transfer, P5, A7 or release. R0. Preserve both previous issued workspaces. All ADR-051–067 consumed. Any STOP or unknown, preserve and reconcile; no replay, including after clipboard failure. No native evidence yet.

[Exact approval and evidence](evidence/2026-12-14-EV-0453-ane-no-build-target-admitted.md). [Current handoff](implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md).

ADR-068 disposition: consumed by EV-0453 STOP/STAGE/EVIDENCE_PIN, issued=false. [EV-0454](evidence/2026-12-14-EV-0454-ane-evidence-pin-corrected.md) corrects exact evidence hash; no new approval. Historical source and decision retained.

## ADR-069 | Corrected one-use no-build acceptance (adopted 2026-12-14)

ADR-069 / EV-0455: exact one-use owner authority for corrected candidate a58c96c1483a86200536b1e230ad6d230815a5f0, runner 2fa54aa331280c194f12add9e5e535be20dc63c8, stage 39ac6202f320d071ac0db7487e256e5ba76a23bb, launcher 9511befc75b3d583d45c827eb1caa3180d45b4f0, contract f3b69f169f8ae7a9f7f802beb2396baaa65a2a7f. PREPARED authority only, not issued or locally staged. All 18 evidence pins individually reverified against exact Git tree. Preserve failed p4-ane-end and both prior issued attempts; fresh protected .academiq-local/p4-ane-0454/.academiq-local/p4-ane-0434 only. Existing Administrator x64 Windows PowerShell 5.1, pinned parser and local provenance preflight, five existing binary pins, distinct fresh NoProfile parent, ordinary-user target. Exact original nine-process, zero active, clean paired settlement, 350000000 aggregate, 500000000 reserve, 150000000 parent, 50000000 helper, original deadlines and all original acceptance predicates unchanged. 68 historical regressions remain historical; 23 synthetic and five staging tests only at recorded scopes. No recompilation, historical regression replay, automatic retry, settings, dependencies, installation, CI, private transfer, P5, A7 or release. R0. All ADR-051–068 consumed. STOP/UNKNOWN preserve and reconcile; no replay including after clipboard failure. No new Windows evidence.

[Exact approval](evidence/2026-12-14-EV-0455-ane-corrected-batch-admitted.md). [Current handoff](implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md).

ADR-069 disposition: consumed by EV-0455 issued STOP; [EV-0456](evidence/2026-12-14-EV-0456-ane-fixture-observer-admission-stop.md) localizes the observer transport rejection to outer admission. All routes parked; no new authority.

EV-0457 source engineering disposition: bounded fresh heartbeat acquisition and first typed gate rejection; no cached authorization, no relaxed freshness/resource/receipt predicates and no application replay. [Evidence](evidence/2026-12-14-EV-0457-ane-heartbeat-snapshot-correction.md). Prior ADR-069 consumed; no new authority.

EV-0458 source-only disposition: [EV-0458](evidence/2026-12-15-EV-0458-ane-heartbeat-no-build-candidate.md) prepares a fresh no-build candidate with exact heartbeat pins and previous STOP preservation, no authority or acceptance change. ADR-069 remains consumed. Windows-specific behavior and target acceptance remain open.

## ADR-070 | Exact EV-0458 no-build target admission (adopted 2026-12-15)

ADR-070 / EV-0459: one-use exact owner approval for EV-0458 candidate 6a4858a03934b55b2eea9929fbbe5bbf499b41b9, runner 077a5586ac868fbeda35764e0712d154cbbd39b2. PREPARED, not ISSUED. Fresh protected .academiq-local/p4-ane-0458/.academiq-local/p4-ane-0434 only; reconcile both prior STOP pairs and preserve all prior workspaces. Reuse five verified binaries subject to local preflight. No recompilation, historical regression replay, automatic retry, settings changes, dependencies, installation, CI, private transfer, P5, A7 or release. R0. Existing 350000000 aggregate, 500000000 reserve, 150000000 parent, 50000000 helper, 95/115-second deadlines and all full nine-process ordinary-user acceptance predicates unchanged. STOP/UNKNOWN preserve and reconcile; no replay.

[EV-0459](evidence/2026-12-15-EV-0459-ane-heartbeat-target-admitted.md). No new Windows acceptance.

ADR-070 disposition: consumed by EV-0459 issued STOP, reconciled [EV-0460](evidence/2026-12-15-EV-0460-ane-job-process-count-stop.md). Job-process count exceeds exact contract; no new authority or acceptance change.

EV-0461 source/receipt disposition: [EV-0461](evidence/2026-12-15-EV-0461-ane-presenter-marker-reconciled.md) confirms presenter startup marker, both completion receipts absent. Exact job-member attribution remains open; no new authority or acceptance change. Source-only diagnostic design may proceed; no native execution or compilation.

EV-0462 source-only disposition: [EV-0462](evidence/2026-12-15-EV-0462-ane-process-attribution-source.md) introduces bounded attribution and private sidecar without changing acceptance gates. No helper certified, no native build or target approval. ADR-070 remains consumed.

EV-0463 source-only disposition: [EV-0463](evidence/2026-12-15-EV-0463-ane-attribution-verification-candidate.md) prepares consolidated observer-only build/full attribution candidate with 12/12 synthetic staging checks and exact evidence pins. ADR-070 consumed. No new authority; exact owner approval required.

## ADR-071 | Exact EV-0463 attribution batch admission (adopted 2026-12-15)

ADR-071 / EV-0464: one-use exact owner approval for EV-0463 candidate d19ed801bd613ec55c7253704a688ed659fe7e63, runner b41428c484b8718f3a31db60649601c8da275bd9. PREPARED, not ISSUED. Fresh protected .academiq-local/p4-ane-0463/.academiq-local/p4-ane-0434 only. Reconcile three prior issued STOPs and preserve prior workspaces. Compile observer only using pinned recovery job helper, 60-second compiler bound, historical build-only 1000000000-byte cap and 500000000-byte reserve. Reuse host, custody, journal and presenter subject to local preflight. One full ordinary-user target with bounded attribution; no historical regression replay, automatic retry, Rust build, settings, installs, CI, private transfer, P5, A7 or release. R0. Original target 350000000 aggregate, 500000000 reserve, 150000000 parent, 50000000 helper, eight-active/nine-total job limits, 95/115-second target bounds and all acceptance predicates unchanged. STOP/UNKNOWN preserve and reconcile, no replay.

[EV-0464](evidence/2026-12-15-EV-0464-ane-attribution-target-admitted.md). No new native acceptance.

ADR-071 disposition: consumed by issued count-only STOP, [EV-0465](evidence/2026-12-15-EV-0465-ane-console-host-attribution-stop.md). Four console-host path candidates, two identities unreconciled. No authority or acceptance change.

EV-0466 source-only correction: [EV-0466](evidence/2026-12-15-EV-0466-ane-console-allocation-correction.md). Console detachment scoped to full target; GUI presenter candidate requires protected new build provenance, original acceptance unchanged. ADR-071 remains consumed.

EV-0467 source-only integration: [EV-0467](evidence/2026-12-15-EV-0467-ane-console-free-verification-candidate.md). Two C# builds and three retained binaries, exact job identity and active-count gate; 14/14 synthetic staging tests. No native build/target authority. Original acceptance unchanged.

## ADR-072 | Exact EV-0467 two-build target admission (adopted 2026-12-15)

ADR-072 / EV-0468: exact one-use owner approval for EV-0467 candidate c0a858e78390e21a9661e95404de30546ceb8d79, runner 9ab11d301486792a014cddb37aa637357563d5cf. PREPARED, not ISSUED. Fresh protected .academiq-local/p4-ane-0467/.academiq-local/p4-ane-0434 only. Read-only reconciliation of previous attempts; sequential observer and GUI presenter-only C# builds, pinned compiler helper and asInvoker manifest, each 60 seconds with existing 1000000000-byte build cap and 500000000-byte reserve. Reuse host, custody and journal binaries subject to preflight. One ordinary-user full target, bounded attribution, exact job membership and existing 350000000 aggregate, 500000000 reserve, 150000000 parent, 50000000 helper, eight-active/nine-total, 95/115-second target bounds, all delivery and settlement predicates. No Rust rebuild, historical regression replay, automatic retry, breakaway, telemetry activation, settings, install, CI, private transfer, P5/A7/release or relaxed acceptance. R0. STOP/UNKNOWN preserve and reconcile, no replay.

[EV-0468](evidence/2026-12-15-EV-0468-ane-console-free-target-admitted.md). No native acceptance yet.

ADR-072 disposition: consumed by issued reserve STOP, [EV-0469](evidence/2026-12-15-EV-0469-ane-console-recovery-reserve-stop.md). Existing compiled artifacts to be preserved; no fresh authority, no lowered limits, no new acceptance.

EV-0470 recovery disposition: [EV-0470](evidence/2026-12-15-EV-0470-ane-reserve-only-recovery.md) reserve-only failure confirmed; five binaries recovered. New no-build candidate source only, original acceptance unchanged, extra starting headroom proposed; no fresh authority.

## ADR-073 | Exact EV-0470 no-build target admission (adopted 2026-12-15)

ADR-073 / EV-0471: one-use exact owner approval for EV-0470 recovery revision d9160790f81aa52e924dc8b59436933ad4dcc39b, runner ce77366717c9408477962892a0d9fb66ff0de269, launcher 2f42600a71fce741459a1ab2b27542d9ecfa442f. PREPARED, not issued. Unchanged EV-0467 target c0a858e78390e21a9661e95404de30546ceb8d79 and prepared digest dae9512da83672102494a122d1d84dc63993c01f4ea493a0ca3b4976adfb5527. Fresh protected p4-ane-0470 namespace only, five retained binaries, original evidence preserved, starting headroom >=1500000000 bytes before staging and target, original reserve >=500000000 bytes, aggregate <=350000000, parent <=150000000, helper <=50000000, active <=8, total exactly 9 at clean settlement, original deadlines/identity/notification and restart gates. One full ordinary-user target only. No recompilation, historical regression replay, automatic retry, breakaway, settings changes, telemetry activation, release or P5/A7. R0. STOP/UNKNOWN preserve and reconcile, no replay.

[EV-0471](evidence/2026-12-15-EV-0471-ane-no-build-target-admitted.md). No new native acceptance.

ADR-073 disposition: consumed by issued STOP; duplicate invocation fenced. [EV-0472](evidence/2026-12-15-EV-0472-ane-issued-stop-and-antigravity-handover.md). No replay.

## ADR-074 | Agent-independent leadership transfer (2026-12-15)

Owner proposed Antigravity migration and agreed to finish ANE if the admitted run succeeds or migrate on another substantial blocker. EV-0472 confirms the latter condition. Antigravity leads local implementation/verification, ChatGPT independent review; owner retains all decisions. Existing primary clone, source, artifacts, Engineering-OS schema, gates and authority retained. No concurrent writers, private transfer, installation, CI, new target effects, P5/A7 or release authority. Reconcile local state first. [Current handover](continuation/ANTIGRAVITY_HANDOVER_CURRENT.md).

EV-0475 disposition: local primary clone reconciled (`babf773`), `p4-ane-0470` receipts verified read-only (`firstViolation.mask = 1`, `AGGREGATE` only: `190074880 + 159961088 = 350035968 > 350000000`), and source-only thin Python 3.12.3 x64 parent recovery candidate (`research/probes/p4_ane_0475/`) verified with 9/9 synthetic/AST/self-inspection tests and 10/10 Node checks. Five binaries and 125 target sources unchanged; target route remains parked awaiting exact owner admission for one fresh `p4-ane-0475` run. [Evidence](evidence/2026-12-15-EV-0475-ane-aggregate-reconciliation-and-thin-parent.md).

EV-0476 disposition: independent review found `run.ps1`'s Base64 syntax check exceeded Windows `CreateProcessW`'s 32,767-char limit (`59,612` chars). Replaced with streamed stdin `TestPythonSyntax`, streaming `.NET` SHA-256/SHA-1, and `WRAPPER_RESOURCE`/`wrapperGate` accounting; verified under actual Windows PowerShell 5.1 without issuing the target (`13/13` Python/Windows tests, `10/10` Node checks, unchanged `parent_wait.py` `3ad5c6670d1938979d2d6be11b71dff441d688d5`, `12.86 MB` Python parent, `74.78 MB` streaming PS wrapper). Target route remains parked pending exact owner execution approval. [Evidence](evidence/2026-12-15-EV-0476-ane-launcher-streamed-syntax-and-accounting.md).

EV-0477 disposition: eliminated the waiting Stage-1 PowerShell wrapper during target execution via a Win32 kernel handle/exit handshake (`run.ps1` blob `33d0dab0e7f83611ef9d05f9c417c75e6d6f8666` exits `0` on `parent.attached`, verified by `parent_wait.py` blob `dfde05eed05e71e23595d0971b228b0aa5a092ab` via `OpenProcess(0x00101000)` + `GetProcessTimes` + `WaitForSingleObject == 0` + `GetExitCodeProcess == 0` before preflight/launch). Verified under Windows (`15/15` Python/Windows tests, `10/10` Node checks, zero target issued); 5 binaries and 125 EV-0467 sources unchanged. Indispensable owner execution approval requested. [Evidence](evidence/2026-12-15-EV-0477-ane-wrapper-verified-absence.md).

## ADR-075 | Exact EV-0477 no-build thin-parent target admission (adopted 2026-12-15)

ADR-075 / EV-0478: one-use exact owner approval for EV-0477 commit `8b081dbb1a154e0b4e693a9f101ba6f178b7321a`, `research/probes/p4_ane_0475/run.ps1` blob `33d0dab0e7f83611ef9d05f9c417c75e6d6f8666`, `research/probes/p4_ane_0475/parent_wait.py` blob `dfde05eed05e71e23595d0971b228b0aa5a092ab`, unchanged EV-0467 target `c0a858e78390e21a9661e95404de30546ceb8d79`, and prepared SHA-256 `dae9512da83672102494a122d1d84dc63993c01f4ea493a0ca3b4976adfb5527`. `PREPARED, not ISSUED`. Fresh protected `.academiq-local/p4-ane-0475/` namespace only, five retained binaries, 125 unchanged target sources, dedicated Administrator PowerShell staging with kernel-verified termination before ordinary-user target execution, starting headroom `>= 1,500,000,000` bytes, reserve `>= 500,000,000`, aggregate `<= 350,000,000`, parent `<= 150,000,000`, helper `<= 50,000,000`, active `<= 8`, total `9` at clean settlement, original deadlines (`95s`/`115s`), identity, notification, and restart gates preserved. No recompilation, regression replay, automatic retry, breakaway, settings changes, telemetry, release, or P5/A7. R0. `STOP`/`UNKNOWN` preserve and reconcile; no replay. [EV-0478](evidence/2026-12-15-EV-0478-ane-ev0477-target-admitted.md). No new acceptance yet.

ADR-075 disposition: **fulfilled and consumed** by [EV-0479](evidence/2026-12-15-EV-0479-ane-ev0477-complete-and-ane09-awarded.md) `COMPLETE` (`launcherExit=0`, `actions=4`, `popups=2`, `totalProcesses=9`, `activeProcesses=0`, `conservativeCombinedBytes=265,564,160 <= 350,000,000`, `minimumReserveBytes=1,523,089,408 >= 500,000,000`, `wrapperAbsence={verified:true,exitCode:0,handleSignaled:true}`, `firstViolation=null`); **ANE-09 awarded** (supplemental ANE `9/9 = 100.0%`); no replay and all Windows target routes parked. Formal P4 remains `2/5` milestones, `1/3` checks, overall `13/33` checks, `4/11` packages closed pending formal P4 closure (`FX-15`, `FX-14`, `TG02`, `M03–M05`).

## ADR-076 | Bounded P4 closure under ADR-050 and formal deferral of installed/terminated-process FX-14 and TG02 to P9/P10 (adopted 2026-12-15)

Owner explicitly approves bounded P4 closure based on ADR-050 and the verified ANE `9/9` baseline ([EV-0479](evidence/2026-12-15-EV-0479-ane-ev0477-complete-and-ane09-awarded.md)), directs completion of `FX-15` (`P4-C03`) and remaining applicable reminder management, fallback, and reconciliation requirements, formally defers installed and fully terminated-process notification obligations (`FX-14 / P4-C02`, including closed-app/offline/denied/sleep/resume/retry and applicable `TG02` six-group requirements) to `P9`/`P10` integration and packaging milestones as mandatory outstanding release obligations, prohibits unearned acceptance credit or silent removal of original requirements, and authorizes proceeding directly into `P5` once revised bounded P4 closure conditions are genuinely satisfied ([EV-0480](evidence/2026-12-15-EV-0480-p4-fx15-and-bounded-closure.md)).

ADR-076 disposition: **`FX-15 / P4-C03` verified (`60/60` WSL tests across 9 suites) and bounded P4 closed (`EV-0480`)**: P4 `5/5` milestones implemented/verified at bounded ADR-050/ADR-076 scope, `2/3` formal checks earned (`P4-C01/FX-13`, `P4-C03/FX-15`), `P4-C02/FX-14` explicitly retained as `unexecuted` and `deferred_to_p9_p10_under_ADR-076`, overall checks `14/33`, closed packages `5/11`, `P5` active under ADR-024 + ADR-076.

## ADR-077 | Bounded P5 closure and formal deferral of target-specific TG03 worker/packaging/corpus-certification obligations to P9/P10 (adopted 2026-12-15)

Owner explicitly approves bounded `P5` (`Documents and evidence review`) closure based on the verified `5/5` portable milestones (`P5-M01..M05`: [EV-0481](evidence/2026-12-15-EV-0481-p5-m01-document-import-and-fx16-closure.md), [EV-0482](evidence/2026-12-15-EV-0482-p5-m02-m03-extraction-and-fx17-corpus.md), [EV-0483](evidence/2026-12-15-EV-0483-p5-m04-m05-worker-fx18-and-integrated-review.md)) and `3/3` portable acceptance checks (`P5-C01 / FX-16`, `P5-C02 / FX-17`, `P5-C03 / FX-18`), formally defers target-specific worker packaging, resource measurements (`TG03-E05`), and production corpus accuracy certification (`TG03`) to the appropriate `P9`/`P10` integration and packaging release gates as mandatory outstanding requirements, prohibits unearned verification credit or relaxation of existing quality and security standards, and authorizes direct autonomous progression into `P6` (`Academic updates and revisions`).

ADR-077 disposition: **Bounded P5 closed (`6/11` packages closed)** (`EV-0484`). All `TG03` gate obligations remain explicitly open (`A5_TECHNICAL_GATE_PLAN.json`).

## ADR-078 | Bounded P6 closure and formal deferral of remaining TG02/TG04/ordinary-user Windows obligations to P9/P10 (adopted 2026-12-16)

Owner explicitly approves bounded `P6` (`Academic updates and revisions`) closure based on [EV-0485](evidence/2026-12-16-EV-0485-p6-m04-m05-fx21-reconciliation-and-integrated-updates.md) and the verified `5/5` portable milestones (`P6-M01..M05`) and `3/3` portable acceptance checks (`P6-C01 / FX-19`, `P6-C02 / FX-20`, `P6-C03 / FX-21`), explicitly defers remaining target-specific `TG02`, `TG04`, and ordinary-user Windows acceptance obligations to the applicable mandatory `P9`/`P10` acceptance milestones (as they are not prerequisites for `P7`), preserves all original acceptance requirements without unearned credit, formally closes `P6`, and directs immediate autonomous `P7` (`Curriculum coverage`) implementation and verification under existing authority ([EV-0486](evidence/2026-12-16-EV-0486-adr078-p6-bounded-closure-and-p7-curriculum.md)).

ADR-078 disposition: **Bounded `P6` closed (`7/11` packages closed)** (`EV-0486`).

## ADR-079 | Bounded P7 closure, EX-01 exploratory retention, and conditional P8 manual/rule-only scoring resolution (adopted 2026-12-16)

Owner explicitly approves bounded `P7` (`Curriculum coverage`) closure based on [EV-0486](evidence/2026-12-16-EV-0486-adr078-p6-bounded-closure-and-p7-curriculum.md) and its verified `4/4` milestones (`P7-M01..M04`) and `3/3` bounded portable checks (`P7-C01 / FX-22`, `P7-C02 / FX-23`, `P7-C03 / FX-24` with `EX-01` omitted), explicitly defers remaining target-specific `TG05` and ordinary-user Windows acceptance obligations to mandatory `P9`/`P10` gates (since they are not prerequisites for `P8`), retains `EX-01` as unevaluated exploratory scope with zero acceptance credit, formally closes `P7` (`8/11` closed packages), and authorizes immediate autonomous `P8` execution prioritizing the mandatory manual and offline rule-based fallback (`R0`, confirmed-fact integrity, zero external AI provider without separate authorization) while explicitly resolving conditional `P8` scoring without changing the `/33` denominator or awarding unearned credit ([EV-0487](evidence/2026-12-16-EV-0487-adr079-p7-bounded-closure-and-p8-optional-ai.md)):
- **`P8-C01 / FX-25`** (`passed` bounded portable): Mandatory offline manual & rule-based fallback works without provider dependencies and preserves confirmed facts across fault probes.
- **`P8-C02 / FX-26`** (`unexecuted` — `deferred_provider_not_admitted_under_ADR-079`): Conditional on explicit external provider admission; stays unexecuted with zero unearned credit because no AI provider is admitted.
- **`P8-C03 / FX-27`** (`passed` bounded portable): Disabled optional AI formally recorded, live invocation fails closed with `PROVIDER_DISABLED`, manual/rule fallback verified, and `EX-02` kept disabled/unevaluated.

ADR-079 disposition (P8 disabled portion superseded by ADR-080): **Bounded `P7` closed (`8/11` packages closed)** permanently retained; `ADR-079`'s disabled-only `P8` route and `P8-C03 / FX-27` pass (`EV-0487`) are superseded & revoked by `ADR-080` below.

## ADR-080 | Revision of P8 optional AI direction under P8 AI Engineering Directive (adopted 2026-12-16)

Owner explicitly revises the intended `ADR-079` `P8` disposition: do NOT close `P8` or advance to `P9`; make genuine, functional, opt-in local CPU AI (`< 250 MB` incremental target, `<= 500 MB` max, `>= 500 MB` reserve, on-demand isolated worker terminated after processing, zero permanent daemon, zero mandatory GPU, zero cloud/paid API, `R0`) the sole active development priority alongside the mandatory manual and deterministic rule fallback ([EV-0488](evidence/2026-12-16-EV-0488-adr080-p8-local-ai-architecture-and-benchmark.md), [roadmap](implementation/P8_LOCAL_AI_FEASIBILITY_AND_ROADMAP_CURRENT.md)):
- **`P8-C01 / FX-25`** (`passed` bounded portable): Mandatory offline manual & deterministic rule fallback preserved with confirmed-fact integrity across fault probes.
- **`P8-C02 / FX-26`** (`unexecuted` — `active_under_ADR-080_stage1_neural_worker_benchmarked_pending_stage2_onnx_and_adjudication`): Stage-1 isolated CPU neural worker (`local-neural-embed-v1`, MIT, 117,755 B, `46.72 MB` Win / `60.41 MB` WSL peak RSS, `F1=1.0` vs rule `0.2352`) implemented & verified (`85/85` WSL checks + Windows x64 benchmark); formal `FX-26` credit remains withheld (`unexecuted`) pending owner decision on narrow `R0` Stage-2 pretrained ONNX acquisition (`onnxruntime` MIT + `all-MiniLM-L6-v2` INT8 Apache-2.0) and formal adjudication.
- **`P8-C03 / FX-27`** (`unexecuted` — `nonapplicable_provider_route_active_under_ADR-080`, revoked from EV-0487 `passed`): Active local AI provider route replaces the wholly-disabled disposition; incompatible `FX-27` pass revoked cleanly without changing the `/33` denominator.

ADR-080 disposition: **Bounded `P7` remains closed (`8/11` packages closed)**; **`P8` active (`1/3` milestones verified `P8-M01`, `P8-M02..M03` partial, `1/3` formal checks [`P8-C01 / FX-25`], overall checks `25/33 -> 24/33 = 72.7% [-3.0 pp]`)**. Next: owner authorization for narrow `R0` Stage-2 ONNX acquisition into `.academiq-local/p8-ai-runtime/` for head-to-head pretrained ONNX vs Stage-1 benchmark before formal `FX-26 / P8-C02` and `P8` adjudication.

## ADR-081 | Narrow R0 Stage-2 ONNX evaluation, live resource enforcement, and evidence-based smallest-viable selection (adopted 2026-12-16)

Under owner's narrow `R0` Stage-2 authorization ([provenance manifest](implementation/P8_STAGE2_ONNX_PROVENANCE_CURRENT.json), [EV-0489](evidence/2026-12-16-EV-0489-adr081-p8-stage2-comparative-evaluation-and-live-enforcement.md)):
1. Acquired strictly project-local inside Git-ignored `.academiq-local/p8-ai-runtime/` (`0` global installs): `onnxruntime 1.32.0` (`MIT`) + transitive permissive wheels + pinned `Xenova/all-MiniLM-L6-v2` INT8 ONNX (`Apache-2.0`, commit `751bff37182d3f1213fa05d7196b954e230abad9`, LFS SHA-256 `afdb6f1a...`).
2. Implemented `ai_onnx_worker.py` (CPUExecutionProvider + WordPiece + SHA-256 tamper fail-closed), `win_mem_sampler.py` + `process_metrics.cjs` live OS tree watchdog (`RESOURCE_LIMIT_EXCEEDED` on incremental RAM or reserve breach), and `p8_ai_expanded_heldout_corpus.json` (18 unseen docs across 8 disciplines).
3. Comparative Windows x64 benchmark (`24` docs total): Stage-1 `local-neural-embed-v1` (MIT) is selected as the **smallest viable default architecture** (`F1=1.0000 / 0.9070` vs Stage-2 ONNX `0.9333 / 0.8966` vs rule `0.2352 / 0.2000`; `57.70 MB` tree WS & `27.94 MB` private commit vs ONNX `109.99 MB` & `323.66 MB` private commit; `9.96 ms` vs `565.5 ms` cold start; `0.11 MB` vs `~125 MB` disk), while Stage-2 ONNX is retained as an optional replaceable secondary adapter (notable for `0` distractor FPs on hard grade/policy traps vs `1` on Stage-1).

ADR-081 disposition: **Bounded `P7` remains closed (`8/11` packages closed)**; **`P8` remains OPEN (`P9` blocked; `24/33 = 72.7%` checks; zero unearned credit)** with `FX-26 / P8-C02`, `TG06`, and `TG08` empirical evidence verified (`88/88` WSL + Chromium + `3/3` Windows Stage-2/live tests) and ready for formal owner `P8` adjudication.

## ADR-082 | Targeted Stage-1 AI hardening, independent blind corpus verification, and final bounded P8 FX-26 adjudication package (adopted 2026-12-16)

Under owner authorization adopting Stage-1 `local-neural-embed-v1` (primary) + Stage-2 ONNX (optional secondary) and requesting one targeted quality-hardening cycle before formal `P8` closure ([EV-0490](evidence/2026-12-16-EV-0490-adr082-p8-ai-hardening-blind-corpus-and-fx26-package.md), [roadmap](implementation/P8_LOCAL_AI_FEASIBILITY_AND_ROADMAP_CURRENT.md)):
1. Hardened [local_neural_adapter.cjs](../../src/portable/core/local_neural_adapter.cjs) (`1.1.0`) & [academiq_org_embed_v1.json](../../src/portable/core/models/academiq_org_embed_v1.json) (`118,124` B, SHA-256 `d08822e570304760fb7ce9eacc25efd70a914e9fab312d6b5e45869237d3b235`) + aligned [ai_onnx_worker.py](../../src/portable/core/ai_onnx_worker.py) on XML/role injections, grading-threshold policy traps, and generic policy nouns with zero RAM expansion.
2. Verified across 40 documents (6-doc `F1=1.0000`, 18-doc expanded `F1=1.0000` eliminating prior FP/leak, and fresh 16-doc blind corpus first-pass `F1=0.9383`, **`0` distractor FPs & `0` leaks across all 40 docs**, `52.63–57.21 MB` tree WS, `27.65–27.81 MB` private commit, `100%` reaped) plus `4/4` Windows Stage-2/live watchdog/blind tests and `89/89` WSL & Chromium checks across 12 suites (`0` failed, `0` skipped).

ADR-082 disposition: **Bounded `P7` stays closed (`8/11`); `P8` remains OPEN (`P9` blocked; `24/33 = 72.7%` formal checks, `P8-C02 / FX-26` & `P8-C03 / FX-27` `unexecuted`)** — final bounded `P8` acceptance evidence package is complete and presented for owner formal adjudication.

## ADR-083 | Formal bounded P8 closure and immediate P9 Integrated quality and recovery progression (adopted 2026-12-16)

Owner formally closes bounded **`P8` (`Optional AI organization`)** based on [EV-0488](evidence/2026-12-16-EV-0488-adr080-p8-local-ai-architecture-and-benchmark.md)–[EV-0490](evidence/2026-12-16-EV-0490-adr082-p8-ai-hardening-blind-corpus-and-fx26-package.md), adopts hardened `local-neural-embed-v1` (`v1.1.0`, MIT) as the primary AI engine and `MiniLM` INT8 ONNX as the optional secondary adapter, adjudicates **`P8-C02 / FX-26` as `passed` (bounded portable)** (`24/33 -> 25/33 = 75.8%`; closed packages `8/11 -> 9/11 = 81.8%`), retains `P8-C03 / FX-27` as `unexecuted` (`nonapplicable_provider_route_active_under_ADR-080`, `/33` denominator unchanged) and `EX-02` untouched, preserves mandatory deferred obligations (`FX-14 / TG02`, production corpus certification, target packaging, full `TG03..08`, ordinary-user Windows acceptance) as open `P9`/`P10` gates, and authorizes immediate progression into **`P9` (`Integrated quality and recovery`)** under existing authority and `R0` constraints ([EV-0491](evidence/2026-12-16-EV-0491-adr083-p8-bounded-closure-and-p9-integrated-quality-recovery.md)):
- **`P9-M01..M04` engineering verification (`EV-0491`)**: `v17`/`v18` backup/restore parity ([private_backup.cjs](../../src/portable/core/private_backup.cjs), [restore_staging.cjs](../../src/portable/core/restore_staging.cjs)), Windows x64 benchmark + static `R0` audit ([p9_performance_and_r0_audit.cjs](../../src/portable/core/p9_performance_and_r0_audit.cjs): `coldStart max 84.853 ms / 38.61 MiB`, `warmNeural max 36.41 ms`, `worker 3/3 allReaped=true maxAggWs 109.46 MiB <= 250 MiB`, `r0Clean=true` across `105` files, `costUsd=0`), `4/4` Windows Stage-2/watchdog/blind tests, and **`139/139` WSL `Ubuntu-24.04` + Chromium `143.0.7499.4` checks across 17 suites (`0` failed, `0` skipped)** (`FX-28..30 / P9-C01..C03` retained `unexecuted` pending independent review and target/installed gates).
- **`P9` consolidated ordinary-user Windows & multi-gate target certification (`EV-0492`)**: Under `WIN_IS_ADMIN=False` ordinary-user token, wired `custodyScope` via [windows_ordinary_custody.cjs](../src/portable/core/windows_ordinary_custody.cjs) (`v16_custody_worker.exe` SHA-256 `314b8b22...`) and verified `3/3` [p9_windows_ordinary_e2e_and_recovery.test.cjs](../tests/portable/p9_windows_ordinary_e2e_and_recovery.test.cjs) (NTFS ACL `v18` E2E, backup/restore/tamper, CSRF + headless Edge DOM), `4/4` subtests [p9_target_gates_certification.test.cjs](../tests/portable/p9_target_gates_certification.test.cjs) (`TG03` 20-doc `precision=1.0/recall=1.0` & `2` quarantined; `TG06` 10-doc `F1=0.9302` / `0` policy FPs / `0` leaks / Stage-2 ONNX reaped; `TG04` `5/5`; `TG07` state+CAS; `TG08` `107` files `r0Clean=true`/`costUsd=0`), `4/4` Stage-2/watchdog, [p9_performance_and_r0_audit.cjs](../src/portable/core/p9_performance_and_r0_audit.cjs) (`maxAggWsMb=119.92`, `allReaped=true`), and `139/139` post-edit WSL/Chromium checks; authored [P9_P10_TARGET_ACCEPTANCE_AUTHORIZATION_REQUEST.md](implementation/P9_P10_TARGET_ACCEPTANCE_AUTHORIZATION_REQUEST.md) without executing restricted Batch A/B.

## ADR-084 | Consolidated non-elevated v18 Batches A & B execution, honest notification scope, and retained high-fidelity UI/UX gate (adopted 2026-12-16)

Under single-use owner authorization ([EV-0493](evidence/2026-12-16-EV-0493-adr084-consolidated-batches-a-b-installed-v18-and-notifications.md)):
1. **Non-Substitution Verified**: Historical P0 binaries (`academiq-p0-setup.exe` / `academiq-p0-m09.exe`) were not executed (`historicalP0Substituted=false`); offline MakeNSIS `3.13` + `AcademIQLauncher.cs` packaged current `v18` `src/portable/` (`v1.0.0` & `v1.0.1`) reusing pinned `node.exe` and `v16_custody_worker.exe`.
2. **Batch A & B Empirical Outcome (`WIN_IS_ADMIN=False`)**: Non-elevated `v1.0.0` clean install, live `PRAGMA user_version=18`, Edge DOM, installed perf (`42.32 MiB` cold RSS, `58.49 MiB` AI WS, `114.43 MiB` agg WS, `108` files `R0` clean), `1.0.0 -> 1.0.1` upgrade retention + NTFS `v18` backup/restore, Batch B WinRT scheduling/cancel/revision/snooze/dequeue while terminated & mandatory teardown (`shortcutExists=false`, `aumidKeyExists=false`), and final clean uninstall preserving userdata all completed cleanly; an intermediate 263-char Win32 `MAX_PATH` restore error documented long-path limits (`AQ-P0-TARGET-RESIDUALS`). Because `ToastNotifier.Setting` returned `UNKNOWN` (`0x80131501`) and `History.GetHistory` observed `0` persisted Action Center items, `FX-14 / TG02` remains open cleanly without unearned credit.
3. **Retained High-Fidelity Production UI/UX Aesthetic Refinement Gate**: Final release readiness (`P10-C03 / FX-33`) and final `P10` packaging closure remain explicitly HELD until the adopted high-fidelity production UI/UX (`design/prototype-next/` A4.2 visual design baseline) is integrated, visually verified, and accepted prior to final packaging acceptance. Scorecard stays `9/11` closed (`81.8%`) and `25/33` checks (`75.8%`).

## ADR-085 | Exclusive Codex UI/UX reservation, Windows long-path (`> 260` chars), `FX-14 / TG02` WinRT Action Center resolution, & stable backend handover (adopted 2026-12-16)

Under owner directive reserving production UI/UX modernization exclusively for Codex while resolving remaining P9 technical obligations ([EV-0494](evidence/2026-12-16-EV-0494-adr085-long-path-fx14-contracts-and-codex-handover.md), [Codex contract](implementation/CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md)):
1. **Production UI/UX Exclusivity (`views.cjs`, `*_ui.cjs`)**: Existing frontend presentation files are preserved untouched and green (`140/140` WSL/Chromium + headless Edge); all production UI/UX redesign and visual refinement toward `design/prototype-next/` belong exclusively to Codex, and `P10` release readiness remains HELD until Codex integration & visual verification completes.
2. **Windows Extended-Length Path (`> 260` Chars Win32 `MAX_PATH`)**: [win_long_path.cjs](../src/portable/core/win_long_path.cjs), [sqlite_store.cjs](../src/portable/core/sqlite_store.cjs), [private_backup.cjs](../src/portable/core/private_backup.cjs), [storage_guards.cjs](../src/portable/core/storage_guards.cjs), and [windows_ordinary_custody.cjs](../src/portable/core/windows_ordinary_custody.cjs) resolve deep-path `v18` custody/backup/restore/reopen via `\\?\` SQLite paths (`>= 240` chars) and side-by-side `<longPathAware>true</longPathAware>` assembly manifests on verified unmodified `v16_custody_worker.exe` (`2/2` [p9_windows_long_path_custody.test.cjs](../tests/portable/p9_windows_long_path_custody.test.cjs): up to `369`-char restore blob and `291`-char reopened DB, without touching `src/native/` or historical `.academiq-local/p4-ane-0475/`).
3. **`FX-14 / TG02` WinRT Native Notification Resolution**: Upgraded [WinRtNotificationBridge.ps1](../src/portable/packaging/WinRtNotificationBridge.ps1) (`SHChangeNotify`, `SHGetPropertyStoreFromParsingName` AUMID readback, `ShowInSettings=1`, direct `get_Setting()`, `show-immediate` initialization, and clean History/registry teardown) and verified `1/1` [p9_fx14_tg02_native_notifications.test.cjs](../tests/portable/p9_fx14_tg02_native_notifications.test.cjs) (`settingAfterImmediateToast=Enabled`, **`closedWaitScheduledCount=0` & `closedWaitHistoryCount=1`** matching `tg02-e02-closed` in Action Center while `0` processes ran, `TG02-E03..E06` cancellation-fence/fallback/UNKNOWN recovery, clean `0`-residue teardown).
4. **Frozen Backend Interfaces & Clean Checkpoint**: Documented all HTTP/CSRF/header/`GET`/`POST` `v18` contracts in [CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md](implementation/CODEX_FRONTEND_HANDOVER_CONTRACT_CURRENT.md) and verified cross-platform (`1/1` Windows + `1/1` WSL) via [p9_backend_contract_stability.test.cjs](../tests/portable/p9_backend_contract_stability.test.cjs). Scorecard remains `9/11` closed (`81.8%`) and `25/33` checks (`75.8%`) with zero unearned credit.

## ADR-086 | Offline frontend component and read architecture

The owner's frontend architectural freedom directive authorises a revised presentation architecture and justified compatible backend changes. The previous candidate remains engineering evidence, with owner acceptance pending. This decision updates ADR-085's frontend technology and asset clauses. The adopted database, custody, academic command, planning and AI contracts remain the foundation for the v18 product.

**Component choice.** Preact 10.28.4 provides a small component runtime for dialog state, modes, keyboard navigation and search. AcademIQ consumes the official MIT-licensed distribution, pinned by its npm SHA-512 and the vendored file SHA-256. The runtime ships with the app. A React/Vite full client migration would require a second copy of the workflow state and new transport for signed form actions. Lit offers a small component runtime with a stronger custom-element model, while the current enhancement mounts a single component tree in an ordinary document. FullCalendar offers mature week and interaction plugins, but adopting its event/drag model for the existing time-zone-aware planner would require translating proposals, overlaps and protected sessions across two scheduling models. The existing timetable can open the authoritative edit and proposal controls directly. [Preact guide](https://preactjs.com/guide/v10/getting-started/) · [Lit overview](https://lit.dev/docs/) · [FullCalendar plugin index](https://fullcalendar.io/docs/plugin-index)

**Rendering and trust.** The trusted v18 host renders delivery state, candidate state, signed forms and scoped data. New prepared workspace projections power cross-module search and academic hubs using bounded results. The local browser component handles the search palette and appearance. The native dialog inspector moves the original session form into the drawer and restores it on close. Academic form actions and previews continue through the existing POST and confirmation paths. The browser can use the links and forms if JavaScript fails or is disabled.

**Asset boundary.** Two content-addressed local assets are served by an exact allowlist after loopback host checks. The v18 policy permits the single script by SHA-384 with matching integrity metadata. Static assets may be cached, while academic documents remain `no-store`. The policy denies inline script and network connections by default. The separate stylesheet carries integrity metadata and the existing scoped inline style allowance remains for time-grid and chart coordinates. Legacy profiles retain their original CSP. [CSP external hash guidance](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src#allowlisting_external_scripts_using_hashes)

**Acceptance.** Owner product approval, independent P9 dispositions and installed P10 readiness remain open. The source candidate and its verification are recorded in [EV-0498](evidence/2026-12-17-EV-0498-offline-component-workspace.md).

## ADR-087 | Owner visual approval and adoption of AcademIQ v2 production baseline (adopted 2026-12-17)

On 2026-12-17 the owner formally approved the visual direction, official **A-Eye-Book** branding (`#07123E` Midnight Sapphire, `#2468FF` Intelligence Blue, `#F7FAFF` Arctic White), Flagship Calendar readability-first layout, event spacing, 9-category taxonomy, and interaction experience implemented on branch `experiment/antigravity-product-v2`, directing that it be recorded as the adopted production baseline, completing remaining P9/P10 technical and packaging obligations, consolidating release/portfolio documentation, and preparing safe fast-forward integration into `main`.

1. **Superseded Presentation Reservations:** Supersedes ADR-085's Codex-only UI ownership hold and ADR-086's Preact UI-layer preference for the adopted offline React `19.3.1` + TypeScript + Vite SPA bundle ([src/portable/workspace/bundle/](../../src/portable/workspace/bundle/)), while **retaining in full** the frozen `v18` SQLite storage schema, signed POST `/command` + HMAC ticket boundary, CSRF Origin validation, CSP `script-src 'sha384-...'` + `connect-src 'none'` network isolation, SSR progressive-enhancement fallback (`workspace_shell.cjs` + `views.cjs`), NTFS-ACL `v16_custody_worker.exe`, WinRT notification bridge, and R0 (`$0.00`) constraint.
2. **Bundled Offline UI Dependencies:** Permits only the pinned MIT / ISC / OFL-1.1 / Apache-2.0 client/build stack recorded in [frontend/package-lock.json](../../frontend/package-lock.json) (`react`, `react-dom`, `@radix-ui/react-{dialog,tabs,tooltip}`, `lucide-react`, `date-fns`, `d3-{scale,shape}`, `clsx`, `@fontsource-variable/{manrope,jetbrains-mono}`), compiled statically offline into `academiq-v2.js` and `academiq-v2.css` with zero runtime remote dependencies or external CDN fetches.
3. **Final Release & Adjudication Separation:** Adoption as the visual and engineering production baseline does not self-award formal independent `P9-C01..C03` / `P10-C01..C03` check credit (`9/11 = 81.8%` closed packages and `25/33 = 75.8%` formal checks remain unchanged pending independent `ADR-074` review and explicit `A7` distribution approval). Engineering verification, reproducible Windows `v2.0.0` packaging (`tools/build_windows_release.cjs`), and release readiness documentation are recorded in [EV-0499](evidence/2026-12-17-EV-0499-owner-visual-approval-p9-p10-release-readiness.md) and [PRODUCTION_RELEASE_CHECKLIST.md](release/PRODUCTION_RELEASE_CHECKLIST.md).

## ADR-088 | Independent read-only audit remediation, unsigned R0 release disposition & fast-forward integration into `main` (adopted 2026-12-18)

Under owner formal production adoption and fast-forward integration authorization (`2026-12-18`, enforcing **R0** `$0.00` without purchasing an Authenticode code-signing certificate) and independent read-only audit (`acceptance-auditor`, [EV-0500](evidence/2026-12-18-EV-0500-independent-audit-p9-p10-adjudication-and-main-integration.md)):

1. **Pre-Merge Remediations & Post-Edit Verification:** Bundled [THIRD_PARTY_NOTICES.txt](../THIRD_PARTY_NOTICES.txt) inside the Windows release stage and NSIS uninstaller ([build_windows_release.cjs](../tools/build_windows_release.cjs), [academiq_v18_peruser.nsi](../src/portable/packaging/academiq_v18_peruser.nsi)), wired startup `reminderWorker(workspaceId).recover(Date.now())` and best-effort per-user WinRT AUMID registration (`AcademIQ.Desktop`) in [installed_app_workload.cjs](../src/portable/packaging/installed_app_workload.cjs), extended the static R0/zero-egress scan ([p9_performance_and_r0_audit.cjs](../src/portable/core/p9_performance_and_r0_audit.cjs)) across `191` source files (`src/portable/`, `frontend/src/`, `tools/`, `src/native/`), verified Stage-2 ONNX + simulated power-transition recovery (`7/7` Windows x64 suites `16/16`, Batch A+B exit `0`), and built final `academiq-v2.0.0-setup.exe` (`36,958,499` B, SHA-256 `03ecf523a2741814fff3042f6bc3c4769a98ebf303d5d45298247fa0084090ea`).
2. **Release Readiness Separation & Honest R0 Disclosure:** Clearly distinguishes **Local & Portfolio Release Readiness (`READY`)** — backed by [PORTFOLIO_OVERVIEW.md](release/PORTFOLIO_OVERVIEW.md), [INSTALL_AND_VERIFY.md](release/INSTALL_AND_VERIFY.md), [PRODUCTION_RELEASE_CHECKLIST.md](release/PRODUCTION_RELEASE_CHECKLIST.md), and SHA-256 verification — from **Public Internet Distribution Readiness (`HELD / BLOCKED`)** due to the intentional unsigned R0 installer (triggering Microsoft Defender SmartScreen on external hosts until a paid Authenticode certificate is authorized under `A7`).
3. **Governance Accounting & Non-Force Fast-Forward Integration:** Preserves `codex/flagship-transformation`, `codex/codex-product-v2`, `academiq_product_transformation`, and `origin/main` untouched at `482dc65`, fast-forwards local `main` from `experiment/antigravity-product-v2` without force or history rewrite, records `6/7` active `P4/P9/P10` checks at internal `BOUNDED_PASS` (`P8-C03` nonapplicable under `ADR-080`; `P10-C03` held R0/A7), and retains formal governed scorecard counts at **`9/11` packages (`81.8%`)** and **`25/33` checks (`75.8%`)** without unearned self-awarded external sign-off.

## ADR-089 | Owner transfer to Codex

On 2026-12-20 the owner transferred lead engineering to Codex in the existing main clone and retained the Antigravity v2.0.0 baseline at 6245605. Work continues within AcademIQ and R0. The competing implementation is retired. The owner retained the A-Eye-Book design and required independent acceptance before formal closure. Public distribution and paid signing require separate owner approval. See [EV-0501](evidence/2026-12-20-EV-0501-owner-transfer-windows-lifecycle-and-release-reproducibility.md).
