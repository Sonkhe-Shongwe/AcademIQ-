# AcademIQ | Continuation v2

Adapted from [PilotODIN's active protocol](https://github.com/Sonkhe-Shongwe/PilotODIN/blob/f0db5bedae348e8e90ff49975e575ae449fe3e5d/docs/continuation/PROTOCOL.md) and [AGENTS](https://github.com/Sonkhe-Shongwe/PilotODIN/blob/f0db5bedae348e8e90ff49975e575ae449fe3e5d/AGENTS.md). Only the governance pattern transfers, not product scope, permissions, progress or evidence.

## Ownership

AGENTS owns stable rules; state owns live task/hold/authority/pending operations; adopted specification owns requirements; phase policy owns closure/authority; scorecard owns earned credit; evidence receipts own actual results; index is navigation. No duplicate live authority.

## Master continuation prompt

The portable prompt is deliberately project- and phase-independent in its execution rules (only repository and branch identify the project). Keep it short and stable. Project-specific roles, constraints, reporting, current phase, acceptance and authority belong in their canonical repository records, not in repeated session prompts. If a required rule is missing, update its governing document rather than lengthen the prompt.

```markdown
# ACADEMIQ | Master Continuation

**Repository:** `Sonkhe-Shongwe/AcademIQ-`
**Branch:** `main`

Verify live HEAD, read `AGENTS.md` and `CONTINUATION_STATE.json`, and recover applicable requirements, authority, decisions and evidence through verified references.

Reconcile interrupted operations, approvals, blockers and unpublished work before proceeding.

Autonomously advance the highest-priority authorised objective under the latest adopted project direction, engineering policies and acceptance criteria. Prioritise measurable progress, product quality, resource efficiency and phase closure.

Preserve all governing constraints, original requirements, safeguards and historical evidence. Avoid scope creep, speculative work, redundant execution and unsupported progress claims.

Independently verify outcomes, reconcile results, maintain synchronised documentation and publish interruption-safe checkpoints.

Proceed immediately within established authority. Report earned progress, evidence, limitations, blockers and the next actionable step.
```

## Startup and reconciliation

Independently verify remote HEAD, repository identity and branch. Read AGENTS and state once at exact commit; inspect currentPhase, activePackage, authorization, interruptedOperation, blockers, nextAuthorizedAction and relevant historicalContextRefs/specRefs. Use `python -B docs/continuation/validate_state.py --startup-summary` for compact navigation after full structural validation; connector agents can perform equivalent checks. This projection omits prerequisite text, not its authority. Read the pinned state and all applicable prerequisites before acting; use `--startup` when the full startup projection is needed. Validator is advisory, not a remote or authority check. Inspect local HEAD, dirty/untracked files and unpublished commits where access exists; mark unknown otherwise. Stop consequential work on invalid state, conflicting authority, missing refs or uncertain operations. No replay. For verification, consult [diagnostic framework policy](../implementation/DIAGNOSTIC_FRAMEWORK_CURRENT.md) and reconcile structured receipts before execution; a historical console message is not an authoritative checkpoint.

### Context budget and source precedence

At startup load governance, pinned state, current scorecard, phase policy and delivery directive. Resolve reference paths structurally without reading every historical artifact. Retrieve applicable decision clauses, contracts, latest evidence and test instructions on demand; expand only for conflict, dependency or decisive failure. A dated receipt is evidence at its revision, not a task queue. [P0 handoff](../implementation/P0_TARGET_VERIFICATION_HANDOFF.md) and [P1 handoff](../implementation/P1_NATIVE_VERIFICATION_HANDOFF.md) are closed-package evidence references. Live state controls routing; [ADVF preflight](../implementation/ADVF_PREFLIGHT_HANDOFF.md) is consumed historical evidence; [P2 workspace handoff](../implementation/P2_WORKSPACE_VERIFICATION_HANDOFF.md) records completed verification and reusable environment guidance. Only a handoff explicitly admitted by live state is executable. Never replay consumed P0/P1 operations or retired P2 runners. Avoid asking the owner to repeat verified evidence or run an already completed probe. A documentation-only descendant does not invalidate unchanged source evidence; compare trees and run structural checks, not redundant runtime tests.

## Operation lifecycle

Native phase/package states: not_started, in_progress, implemented, verified, accepted. Operation receipt lifecycle: PREPARED, ISSUED, UNKNOWN, RECONCILED; interruptedOperation records active interruption. Before consequential restricted work persist operation ID, expected HEAD, scope, paths, authority, expected evidence and recovery. Mark ISSUED only upon actual start; uncertain outcomes UNKNOWN; reconcile actual Git/runner outcomes before RECONCILED. Preserve pending custody and original evidence.

## Checkpoint transaction

Confirm expected parent and scope; review local/remote changes, disclosure and exact evidence. Prepare coherent source/state/docs/receipt changes; serialize local state writes or commit one coherent Git tree. Non-force expected-HEAD publication. Independently read back HEAD and blobs. Preserve interrupted/failed operations; never overwrite unrelated work. A commit cannot embed its own SHA: the operation receipt records expected parent; observe actual containing commit externally or in later receipt.

## History and documentation health

Preserve closed decisions, grants and evidence at reachable exact commit/blob refs, optionally JSON pointers. The [EV-0223 exact historical state](../evidence/history/2026-12-12-EV-0223-continuation.json), [EV-0267 exact historical state](../evidence/history/2026-12-12-EV-0267-continuation.json) and [EV-0296 exact historical state](../evidence/history/2026-12-12-EV-0296-continuation.json) retain pre-maintenance artifact metadata and historical pointers. Keep live arrays limited to active contracts, applicable source and decisive closure pointers; archive exact old inventories when consolidating, verify archive blob and reference reachability, never prune unresolved authority or limitations. Do not reintroduce append-only live chronology. EV-0450 archives the [exact pre-maintenance state](../evidence/history/2026-12-14-EV-0450-pre-maintenance-continuation.json) including all 46 earlier prerequisite entries. Keep only active prerequisite clauses and concise consumed-grant dispositions in live state; keep full approval wording in exact dated evidence/decision history. Never put consumed commands in the current actionable handoff. When a local launcher has reached its invocation boundary without a terminal receipt, mark receipt pending in live routing and reconcile before any replay; never infer success or failure from missing output. Documentation-only descendants must not cause an admitted in-flight pinned batch to restart. Use the pinned containing commit for evidence. Never restore historical permission as live. Keep active/uncertain work and risks in state; retrieve history on demand. Check links, state, acceptance, authority and source evidence at meaningful checkpoints; no fabricated documentation-health or product scores. Keep state evidenceSummary short: current measured counts, exact receipt pointers and unresolved evidence only. Keep scorecard as a consolidated snapshot, not an append-only log; update rows in place. Append chronology to evidence register/changelog, not live routing documents. Mark superseded instructions historical, preserve prior exact revisions, and use a single actionable handoff. Documentation-only audits change no adopted requirements, gates, source or earned credit.

## Raw evidence custody

Record artifact identity, scope, digest and custody at meaningful checkpoints. Distinguish available, backed up, missing and recovered files. Follow [workspace policy](../implementation/LOCAL_WORKSPACE_CURRENT.md) before cleanup or migration. GitHub receipts are not raw backups; prior chat uploads are not guaranteed accessible. Recover exact bytes or report missing evidence. Private transfer requires separate authority. No automatic/off-device backup claim until verified.

## Engineering-OS compatibility

AcademIQ uses native Engineering-OS v2.0.0 as its sole live state. [Migration mapping](MIGRATION_2026-12-09.md). Historical legacy manifest is evidence only; consumed grants cannot be replayed. Native runtime integration evidence is retained separately; ChatGPT connector delivery does not require an Antigravity session or global installation. TG07 remains open for applicable integration evidence; ADR-022 makes external execution runtime optional unless actually required. Do not impose a blanket hold on otherwise authorized phased portable work. No eos-init, hook disablement, automatic global changes or real-time AI communication authorized.

## Agent transfer (ADR-074)

Codex leads implementation and local verification under the owner transfer recorded in [EV-0501](../evidence/2026-12-20-EV-0501-owner-transfer-windows-lifecycle-and-release-reproducibility.md). Independent review remains required under ADR-074. Use [current handover](ANTIGRAVITY_HANDOVER_CURRENT.md) and [engineering entry map](ENGINEERING_ENTRY_MAP.md), reconcile unpublished work, and acquire a single-writer lease before edits. Transfer changes operational ownership only, never the execution authority or acceptance denominator. Local evidence remains in private custody; disclose only permitted synthetic/public-safe projections. Do not replay consumed grants.
