# P4 ANE | Current target handoff

**EV-0455 ADR-069 admitted once. PREPARED authority, not issued.** ANE 8/9 (88.9%); ANE-09 full ordinary-user application/custody acceptance remains open. P4 M03–M05 and FX-14/15 remain open; formal P4 2/5 milestones and 1/3 checks, overall 13/33 checks and 4/11 packages. All prior routes parked, ADR-051–068 consumed; only exact ADR-069 batch admitted.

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

- Preserve original .academiq-local/p4-ane-0434 and .academiq-local/p4-ane-final attempts, prepared pins, binary/receipt/source provenance, raw logs, lock/cache/rights and historical UNKNOWN. Preserve failed p4-ane-end staging namespace too. No deletion or local synchronization claim; only exact ADR-069 fresh staging admitted.
- Existing 350000000-byte aggregate ceiling, 500000000-byte reserve, 150000000-byte parent and 50000000-byte helper envelopes, 95/115-second target bounds, ordinary-user token/session and exact admission remain. Two distinct notifications, four callbacks, consent/mutation fence, native custody/journal and durable restart without duplicate replay. Full outer acceptance requires nine total job process instances, zero active, zero limit terminations and clean paired settlement.
- Shorter component evidence is diagnostic only, needs separate applicable approval and cannot satisfy full acceptance. No effects beyond exact ADR-069; no compile, regression replay, dependencies, settings, installation, CI, private transfer, P5, A7 or release. R0.

## Exact one-use execution handoff

ADR-069 / EV-0455: exact one-use owner authority for corrected candidate a58c96c1483a86200536b1e230ad6d230815a5f0, runner 2fa54aa331280c194f12add9e5e535be20dc63c8, stage 39ac6202f320d071ac0db7487e256e5ba76a23bb, launcher 9511befc75b3d583d45c827eb1caa3180d45b4f0, contract f3b69f169f8ae7a9f7f802beb2396baaa65a2a7f. PREPARED authority only, not issued or locally staged. All 18 evidence pins individually reverified against exact Git tree. Preserve failed p4-ane-end and both prior issued attempts; fresh protected .academiq-local/p4-ane-0454/.academiq-local/p4-ane-0434 only. Existing Administrator x64 Windows PowerShell 5.1, pinned parser and local provenance preflight, five existing binary pins, distinct fresh NoProfile parent, ordinary-user target. Exact original nine-process, zero active, clean paired settlement, 350000000 aggregate, 500000000 reserve, 150000000 parent, 50000000 helper, original deadlines and all original acceptance predicates unchanged. 68 historical regressions remain historical; 23 synthetic and five staging tests only at recorded scopes. No recompilation, historical regression replay, automatic retry, settings, dependencies, installation, CI, private transfer, P5, A7 or release. R0. All ADR-051–068 consumed. STOP/UNKNOWN preserve and reconcile; no replay including after clipboard failure. No new Windows evidence.

Run once from primary clone in Administrator Windows PowerShell 5.1:

```powershell
$ErrorActionPreference = 'Stop'
try {
    git -c http.version=HTTP/1.1 fetch origin main
    if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
    $rev = 'a58c96c1483a86200536b1e230ad6d230815a5f0'
    $ref = "${rev}:research/probes/p4_ane_end/run.ps1"
    $pin = git rev-parse $ref
    if ($LASTEXITCODE -ne 0 -or $pin -cne '2fa54aa331280c194f12add9e5e535be20dc63c8') {
        throw 'RUNNER_PIN'
    }
    $source = git show $ref
    if ($LASTEXITCODE -ne 0) { throw 'SOURCE_READ' }
    $script = [scriptblock]::Create(($source -join [char]10))
    & $script -CandidateRevision $rev
} catch {
    $reason = $_.Exception.Message
    if ($reason -cnotmatch '^[A-Z_]{1,64}$') { $reason = 'HANDOFF_EXCEPTION' }
    $json = [ordered]@{status='STOP_OR_UNKNOWN';reason=$reason;noReplay=$true} | ConvertTo-Json -Compress
    $json
    try { Set-Clipboard -Value $json -ErrorAction Stop } catch {}
}
```

Paste the terminal JSON. Runner copies it after completion; do not rerun if clipboard fails. [Live state](../../CONTINUATION_STATE.json) governs. [EV-0455 evidence](../evidence/2026-12-14-EV-0455-ane-corrected-batch-admitted.md). [EV-0454 correction](../evidence/2026-12-14-EV-0454-ane-evidence-pin-corrected.md).

## Historical commands and full evidence

[Exact prior handoff with all historical commands and pins](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md) is retained at the previous reachable commit. **All those commands are historical, not executable.** [Exact pre-maintenance state](../evidence/history/2026-12-14-EV-0450-pre-maintenance-continuation.json) retains approval clauses and metadata; [evidence register](../evidence/README.md) retains receipts. No raw Windows artifacts or unpublished local work are independently accessible here.
