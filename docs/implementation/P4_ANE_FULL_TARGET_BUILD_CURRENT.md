# P4 ANE | Current target handoff

**ADMITTED / PREPARED. EV-0459, ADR-070; one exact EV-0458 batch, not issued.** ANE 8/9 (88.9%); ANE-09 full ordinary-user application/custody acceptance remains open. P4 M03–M05 and FX-14/15 remain open; formal P4 2/5 milestones and 1/3 checks, overall 13/33 checks and 4/11 packages. ADR-051–069 consumed; ADR-070 admits only the pinned batch below.

## Current evidence and blocker

EV-0445 actual ordinary-user host resource compliance: conservative aggregate 301129728 bytes (350000000 ceiling), reserve 1017262080 bytes (500000000 minimum), 15 samples, host exit 1, total 8/9, active 0, forced cleanup flag. EV-0446 target STOP ANE_PROCESS_CHANNEL, exact native role/first predicate unknown; presenter readiness/completion receipts absent. EV-0447 9/9 synthetic transport tests, EV-0448 4/4 synthetic caller tests, EV-0449 6/6 synthetic stage tests; not native acceptance. Existing five verified binaries and 68 original regression results remain historical at original pins; changed source/dependencies require applicable affected verification. Previous issued workspaces and evidence immutable.

| Evidence | Disposition |
| --- | --- |
| [EV-0430](../evidence/2026-12-14-EV-0430-ane-regression-pass-rust-resource-stop.md), [EV-0433](../evidence/2026-12-14-EV-0433-ane-build-recovery-pass-target-entry-stop.md), [EV-0436](../evidence/2026-12-14-EV-0436-ane-supervisor-build-pass-parent-resource-stop.md) | 68 original regressions, Rust worker and corrected supervisor compilation retained at their exact recorded scopes. No automatic coverage of changed source. |
| [EV-0439](../evidence/2026-12-14-EV-0439-ane-aggregate-resource-stop.md) | Earlier aggregate resource STOP; no replay. |
| [EV-0443](../evidence/2026-12-14-EV-0443-ane-diagnostic-reconciled.md) | At that time, protected staged candidate, 112/112 sources, 6/6 receipts, 5/5 binaries, ten absent markers. Subsequent issuance consumed that state. |
| [EV-0445](../evidence/2026-12-14-EV-0445-ane-resource-pass-settlement-stop.md), [EV-0446](../evidence/2026-12-14-EV-0446-ane-process-channel-stop-reconciled.md) | Actual limited-token launch/resource pass, failed settlement and generic channel reason. No exact role or original root cause established. |
| [EV-0447](../evidence/2026-12-14-EV-0447-ane-sticky-channel-fault.md), [EV-0448](../evidence/2026-12-14-EV-0448-ane-channel-caller-integration.md), [EV-0449](../evidence/2026-12-14-EV-0449-ane-journey-stage-isolation.md) | Synthetic transport, caller and stage isolation evidence. Windows integration and reporting remain unverified. |

## Reuse and acceptance boundaries

- Preserve original .academiq-local/p4-ane-0434 and .academiq-local/p4-ane-final attempts, prepared pins, binary/receipt/source provenance, raw logs, lock/cache/rights and historical UNKNOWN. Preserve failed p4-ane-end staging namespace too. Preserve issued p4-ane-0454 workspace too. No deletion, staging or local synchronization claim.
- Existing 350000000-byte aggregate ceiling, 500000000-byte reserve, 150000000-byte parent and 50000000-byte helper envelopes, 95/115-second target bounds, ordinary-user token/session and exact admission remain. Two distinct notifications, four callbacks, consent/mutation fence, native custody/journal and durable restart without duplicate replay. Full outer acceptance requires nine total job process instances, zero active, zero limit terminations and clean paired settlement.
- Shorter component evidence is diagnostic only, needs separate applicable approval and cannot satisfy full acceptance. Except for ADR-070 exact staging and target, no new effects, compile, regression replay, dependencies, settings, installation, CI, private transfer, P5, A7 or release. R0.

## Current blocker and source correction

[EV-0456](../evidence/2026-12-14-EV-0456-ane-fixture-observer-admission-stop.md) records issued fixture-preparation STOP at observer outer admission; measured resource requirements passed. EV-0457 source-only outer heartbeat correction. Exact old gate 0c4a8d86797a86edd471d8315ed73d35a5c6cab2 and target entry bc732d84457764f3d9575cb2b5577667e1cfcb0a reconstructed and verified. Old gate permanently fenced after one injected transient ENOENT and made only one read; corrected reader admitted a newly validated current sample and subsequent read. A deterministic real Linux hard-link substitution between pathname metadata check and read demonstrated the prior check/read separation; corrected reader rejects the invalid linked file. New reader binds opened descriptor identity and metadata to pathname, caps payload at 8192 bytes plus one overflow byte, detects mutation and namespace rotation, rechecks stop before and after acquisition, closes descriptors and preserves terminal failure reason. At most three read-only snapshot acquisitions on ENOENT/EBUSY or verified rotation, at most two deliberate 2 ms pauses, never cached admission or replay of target; no hard wall-clock filesystem bound claimed. Permission errors, invalid metadata/JSON, stop request, terminal read failures and final invalid heartbeat fence permanently. Existing exact identity, age -250..2000 ms, monotonic sequence/timestamp, resource limits, receipt and settlement predicates retained; verifyOuterReceipt function byte-identical. Gate now exposes first bounded reason. Target STOP binds outerFailure and both launcher sources project an allowlisted scalar only. No native rebuild, target run, staging or historical regression replay. Actual Node v22.16.0 Linux 11/11 new focused tests, 86.295794 ms, and JS syntax checks passed at exact pins. Windows file replacement behavior, PowerShell parser/runtime and actual historical denial cause remain unverified; no evidence of exact Windows ENOENT or EBUSY. All original holds and prior issued workspaces preserved.

EV-0458 source readiness: 20/20 exact evidence pins, 112→114 target source scope (nine changed/two added), 75/75 native blobs unchanged, 9/9 actual Linux synthetic custody/contract tests. Unchanged native writer uses File.Replace after flush/close; Windows descriptor compatibility not executed. Fresh protected p4-ane-0458 namespace and five retained binaries, read-only exact latest paired STOP reconciliation before copy. One full target only, no separate diagnostic or replay. [EV-0458](../evidence/2026-12-15-EV-0458-ane-heartbeat-no-build-candidate.md). EV-0459 ADR-070 PREPARED authority, not issued. Execute one exact EV-0458 protected staging and full nine-process ordinary-user target at 6a4858a03934b55b2eea9929fbbe5bbf499b41b9, runner 077a5586ac868fbeda35764e0712d154cbbd39b2, per docs/implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md. Return terminal JSON; STOP/UNKNOWN preserve and reconcile, no replay. No recompilation, historical regression replay, automatic retry or resource/acceptance changes. ANE 8/9; P4 2/5,1/3; overall 13/33,4/11; FX-14/15 open.

[EV-0457 exact evidence](../evidence/2026-12-14-EV-0457-ane-heartbeat-snapshot-correction.md). ADR-070 one-use authority recorded; no issuance observed. [Live state](../../CONTINUATION_STATE.json) governs.

## Active command (one invocation only)

ADR-070 / EV-0459: one-use exact owner approval for EV-0458 candidate 6a4858a03934b55b2eea9929fbbe5bbf499b41b9, runner 077a5586ac868fbeda35764e0712d154cbbd39b2. PREPARED, not ISSUED. Fresh protected .academiq-local/p4-ane-0458/.academiq-local/p4-ane-0434 only; reconcile both prior STOP pairs and preserve all prior workspaces. Reuse five verified binaries subject to local preflight. No recompilation, historical regression replay, automatic retry, settings changes, dependencies, installation, CI, private transfer, P5, A7 or release. R0. Existing 350000000 aggregate, 500000000 reserve, 150000000 parent, 50000000 helper, 95/115-second deadlines and all full nine-process ordinary-user acceptance predicates unchanged. STOP/UNKNOWN preserve and reconcile; no replay.

Open fresh Administrator Windows PowerShell 5.1 in the primary clone. Execute exactly once. If invocation occurs or outcome is uncertain, do not rerun. Return the terminal JSON (clipboard when available).

```powershell
$ErrorActionPreference = 'Stop'

git -c http.version=HTTP/1.1 fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }

$rev = '6a4858a03934b55b2eea9929fbbe5bbf499b41b9'
$ref = "${rev}:research/probes/p4_ane_0458/run.ps1"

$pin = git rev-parse $ref
if ($LASTEXITCODE -ne 0 -or $pin -cne '077a5586ac868fbeda35764e0712d154cbbd39b2') {
    throw 'ENTRY_PIN'
}

$rows = @(git show $ref)
if ($LASTEXITCODE -ne 0 -or $rows.Count -eq 0) {
    throw 'ENTRY_READ'
}

$source = ($rows -join [char]10) + [char]10
$tokens = $null
$errors = $null
[void][System.Management.Automation.Language.Parser]::ParseInput(
    $source, [ref]$tokens, [ref]$errors
)
if (@($errors).Count -ne 0) { throw 'ENTRY_SYNTAX' }

& ([scriptblock]::Create($source)) -CandidateRevision $rev
```

## Historical commands and full evidence

[Exact prior handoff with all historical commands and pins](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md) is retained at the previous reachable commit. **All those commands are historical, not executable.** [Exact pre-maintenance state](../evidence/history/2026-12-14-EV-0450-pre-maintenance-continuation.json) retains approval clauses and metadata; [evidence register](../evidence/README.md) retains receipts. No raw Windows artifacts or unpublished local work are independently accessible here.
