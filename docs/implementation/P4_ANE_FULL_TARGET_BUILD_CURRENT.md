# P4 ANE | Current target handoff

**ADMITTED / PREPARED. EV-0471 ADR-073; one exact EV-0470 no-build batch, not issued.** ANE 8/9 (88.9%); ANE-09 full ordinary-user application/custody acceptance remains open. P4 M03–M05 and FX-14/15 remain open; formal P4 2/5 milestones and 1/3 checks, overall 13/33 checks and 4/11 packages. ADR-051–072 consumed; ADR-073 admits only the pinned batch below.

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

- Preserve original .academiq-local/p4-ane-0434 and .academiq-local/p4-ane-final attempts, prepared pins, binary/receipt/source provenance, raw logs, lock/cache/rights and historical UNKNOWN. Preserve failed p4-ane-end staging namespace too. Preserve issued p4-ane-0454 and p4-ane-0458 workspaces too. No deletion, staging or local synchronization claim.
- Existing 350000000-byte aggregate ceiling, 500000000-byte reserve, 150000000-byte parent and 50000000-byte helper envelopes, 95/115-second target bounds, ordinary-user token/session and exact admission remain. Two distinct notifications, four callbacks, consent/mutation fence, native custody/journal and durable restart without duplicate replay. Full outer acceptance requires nine total job process instances, zero active, zero limit terminations and clean paired settlement.
- Shorter component evidence is diagnostic only, needs separate applicable approval and cannot satisfy full acceptance. No new effects, compile, regression replay, dependencies, settings, installation, CI, private transfer, P5, A7 or release. R0.

## Current blocker and source correction

[EV-0456](../evidence/2026-12-14-EV-0456-ane-fixture-observer-admission-stop.md) records issued fixture-preparation STOP at observer outer admission; measured resource requirements passed. EV-0457 source-only outer heartbeat correction. Exact old gate 0c4a8d86797a86edd471d8315ed73d35a5c6cab2 and target entry bc732d84457764f3d9575cb2b5577667e1cfcb0a reconstructed and verified. Old gate permanently fenced after one injected transient ENOENT and made only one read; corrected reader admitted a newly validated current sample and subsequent read. A deterministic real Linux hard-link substitution between pathname metadata check and read demonstrated the prior check/read separation; corrected reader rejects the invalid linked file. New reader binds opened descriptor identity and metadata to pathname, caps payload at 8192 bytes plus one overflow byte, detects mutation and namespace rotation, rechecks stop before and after acquisition, closes descriptors and preserves terminal failure reason. At most three read-only snapshot acquisitions on ENOENT/EBUSY or verified rotation, at most two deliberate 2 ms pauses, never cached admission or replay of target; no hard wall-clock filesystem bound claimed. Permission errors, invalid metadata/JSON, stop request, terminal read failures and final invalid heartbeat fence permanently. Existing exact identity, age -250..2000 ms, monotonic sequence/timestamp, resource limits, receipt and settlement predicates retained; verifyOuterReceipt function byte-identical. Gate now exposes first bounded reason. Target STOP binds outerFailure and both launcher sources project an allowlisted scalar only. No native rebuild, target run, staging or historical regression replay. Actual Node v22.16.0 Linux 11/11 new focused tests, 86.295794 ms, and JS syntax checks passed at exact pins. Windows file replacement behavior, PowerShell parser/runtime and actual historical denial cause remain unverified; no evidence of exact Windows ENOENT or EBUSY. All original holds and prior issued workspaces preserved.

EV-0458 source readiness: 20/20 exact evidence pins, 112→114 target source scope (nine changed/two added), 75/75 native blobs unchanged, 9/9 actual Linux synthetic custody/contract tests. Unchanged native writer uses File.Replace after flush/close; Windows descriptor compatibility not executed. Fresh protected p4-ane-0458 namespace and five retained binaries, read-only exact latest paired STOP reconciliation before copy. One full target only, no separate diagnostic or replay. [EV-0458](../evidence/2026-12-15-EV-0458-ane-heartbeat-no-build-candidate.md). EV-0471 ADR-073 PREPARED, not issued. Execute one exact EV-0470 no-build recovery at d9160790f81aa52e924dc8b59436933ad4dcc39b, runner ce77366717c9408477962892a0d9fb66ff0de269, per current target handoff. Five retained binaries; 1500 MB starting headroom and original 500 MB reserve. No UI interaction. Terminal JSON displayed and copied. STOP/UNKNOWN preserve and reconcile, no replay. ANE 8/9; P4 2/5,1/3; overall 13/33,4/11; FX-14/15 open.

[EV-0457 exact evidence](../evidence/2026-12-14-EV-0457-ane-heartbeat-snapshot-correction.md). ADR-070 consumed by issued STOP; [EV-0460](../evidence/2026-12-15-EV-0460-ane-job-process-count-stop.md). [Live state](../../CONTINUATION_STATE.json) governs.

## Current disposition

EV-0463 source candidate retained. [EV-0463](../evidence/2026-12-15-EV-0463-ane-attribution-verification-candidate.md). ADR-071 consumed by issued STOP.

EV-0462 source-only attribution implementation in OuterJob.cs: bounded job PID snapshots, PID+creation identity and membership checks, exact-path image candidates, bounded history, first violating sample and predicate mask before cleanup, private sidecar with missing/unreadable/overflow counters. Original nine-instance, eight-active, memory/reserve, token, deadline and settlement predicates unchanged. Ten actual pure projection tests in V8 and ten source safeguard checks passed. C# compilation, Windows API semantics, timing and resource impact unverified; no OS helper verified. Historical target pins are superseded for new work, not replayable. [EV-0462](../evidence/2026-12-15-EV-0462-ane-process-attribution-source.md). No executable command.

EV-0461 owner-returned read-only PROCESS_TOPOLOGY diagnostic for EV-0458: totalProcesses=12, activeProcesses=0, targetReceiptPresent=false, presenterReceiptPresent=false, presenterReady=true, fixtureCreated=true, stopRequested=true. The marker is supervisor ready.json existence only; source shows the fixture-preparation function returned before presenter launch, but complete presenter admission, popup delivery, restart and clean exit are not established. No process identities recovered. ADR-070 consumed. No new runtime, compile, staging, telemetry, acceptance or authority. [EV-0461](../evidence/2026-12-15-EV-0461-ane-presenter-marker-reconciled.md).

EV-0460 reconciles EV-0459/ADR-070 issued STOP, authority consumed. Outer RESOURCE_OR_JOB/HOST_OBSERVE, final totalProcesses=12 (contract 9), activeProcesses=0, limitTerminations=0, samples=70, jobPeakBytes=198926336, externalPeakBytes=97017856, combined=295944192 <=350000000, minimumReserveBytes=683184128 >=500000000. Ordinary-user limited token and assignment before resume true, host exit 1, forced cleanup. Parent session 2, private 78643200, available 910028800. Source predicate in OuterJob.cs isolates total-process bound, not aggregate memory or reserve. Exact violating sample count and identities of additional instances unknown; post-cleanup total is 12. No targetFailure in projected screenshot; no inferred inner settlement or popup/restart credit. All workspaces preserved; no retry.

EV-0471 ADR-073 PREPARED, not issued. Execute one exact EV-0470 no-build recovery at d9160790f81aa52e924dc8b59436933ad4dcc39b, runner ce77366717c9408477962892a0d9fb66ff0de269, per current target handoff. Five retained binaries; 1500 MB starting headroom and original 500 MB reserve. No UI interaction. Terminal JSON displayed and copied. STOP/UNKNOWN preserve and reconcile, no replay. ANE 8/9; P4 2/5,1/3; overall 13/33,4/11; FX-14/15 open.

The exact consumed command is preserved at [EV-0459 admitted handoff](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/5ba47d0a48754be1e64ff2c620582b2573c28ab6/docs/implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md). Historical only, never execute again.

## Latest disposition

EV-0467 consolidated console-detachment candidate: sequential observer and GUI presenter-only C# builds, three retained host/Rust binaries; exact nonce-named job membership check at each independent role admission via short-lived query-only handle, explicit measured active<=8, exact total==9, original job/settlement and all resource gates; protected build-derived presenter digest/size/x64 GUI PE identity checked in staging, launcher, host and presenter preflight. Prior four issued attempts read-only reconciled. 14/14 actual Linux synthetic staging tests, 11/11 pure PE and 11/11 pure attribution assertions, 12 JS syntax and 14 static guard checks, 35/35 exact evidence pins, 112→125 scope (12 changed,13 added,zero removed), 75/75 native Rust source blobs unchanged. First synthetic run caught PE signature literal error, corrected and all 14 passed. No C# compilation, actual Windows target or new authority. [EV-0467](../evidence/2026-12-15-EV-0467-ane-console-free-verification-candidate.md). ADR-072 consumed by issued STOP.

EV-0466 source-only console allocation correction. Outer host uses DETACHED_PROCESS with suspended/unicode flags; Node observer/bootstrap/custody/journal/presenter supervisor launches use explicit Windows-only console detachment, retain three redirected pipes, references, admission, abort and settlement. Shared portable default unchanged. Separate presenter source candidate binds inherited pipe streams explicitly for a future GUI-subsystem build, original presenter source and evidence retained. 10/10 pure V8 option checks, 12/12 static original supervisor guard checks, 11/11 static route checks. No new executable, C# build or runtime verification. Exact Node bundled libuv source could not be obtained; upstream behavior corroborates only. Two historical identities remain unknown. [EV-0466](../evidence/2026-12-15-EV-0466-ane-console-allocation-correction.md). No executable command.

EV-0465 reconciles EV-0464/ADR-071 issued STOP, authority consumed. Corrected observer compiled/staged and target issued per owner-returned terminal projection; raw build provenance unavailable to connector. Outer RESOURCE_OR_JOB/HOST_OBSERVE; first violated predicate TOTAL_PROCESSES at sample 67, total 11, active 9 despite configured active cap 8, limitTerminations 0. Terminal total 11, active 0, host exit 1, forced cleanup, limited token and assignment before resume true. Aggregate peak 276017152 bytes (184320000 job + 91697152 external), minimum reserve 962191360, first-fault reserve 1097826304; memory/reserve pass. 67 snapshots; nine distinct observed identities: host 1, observer 1, custody 1, journal 0, presenter image 2, System32 conhost candidates 4, OpenConsole/unknown/unreadable images 0. Two cumulative instances unreconciled; verified OS helpers 0; list/identity/overflow counters 0. No targetFailure projected; no inference of delivery, restart or clean settlement.

EV-0471 ADR-073 PREPARED, not issued. Execute one exact EV-0470 no-build recovery at d9160790f81aa52e924dc8b59436933ad4dcc39b, runner ce77366717c9408477962892a0d9fb66ff0de269, per current target handoff. Five retained binaries; 1500 MB starting headroom and original 500 MB reserve. No UI interaction. Terminal JSON displayed and copied. STOP/UNKNOWN preserve and reconcile, no replay. ANE 8/9; P4 2/5,1/3; overall 13/33,4/11; FX-14/15 open.

[EV-0465](../evidence/2026-12-15-EV-0465-ane-console-host-attribution-stop.md). The consumed command remains at [EV-0464 admitted handoff](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/055ae2f399ff32534626e17902bf67592ae5611e/docs/implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md). Historical only, never execute again.

## EV-0470 recovery disposition

[EV-0470](../evidence/2026-12-15-EV-0470-ane-reserve-only-recovery.md) confirms reserve-only failure and recovered five binaries, 125 source pins, ten receipts. New source-only runner `research/probes/p4_ane_0470/run.ps1` admitted by ADR-073 for one fresh namespace and 1500 MB starting headroom. Automated scenario: no window, tray or popup interaction. Terminal JSON automatically copied. Exact approval recorded; no issuance observed.

## Latest reserve disposition

EV-0469 reconciles EV-0468/ADR-072 issued STOP, authority consumed. Outer RESOURCE_OR_JOB/HOST_OBSERVE, total 7, active 0, limitTerminations 0, samples 246, job peak 226455552, external peak 92864512, aggregate 319320064 <=350000000, minimum reserve 470339584 <500000000 (shortfall 29660416); host exit 1, forced cleanup, assignment before resume and limited token true. Parent session 2, private 67809280, available 1104605184. Both C# builds and protected staging passed issuance preflight by source routing, raw compiler receipts not independently accessed. User reports a window opened, interaction uncertain; no verified popup count, restart or clean acceptance. Terminal attribution DIAGNOSTIC_UNKNOWN, no first-mask or role trace projected. Reserve violation proven from minimum; possible simultaneous active-cap violation cannot be ruled out from terminal counters alone. Total did not exceed 9, but full nine-process lifecycle unverified.

EV-0471 ADR-073 PREPARED, not issued. Execute one exact EV-0470 no-build recovery at d9160790f81aa52e924dc8b59436933ad4dcc39b, runner ce77366717c9408477962892a0d9fb66ff0de269, per current target handoff. Five retained binaries; 1500 MB starting headroom and original 500 MB reserve. No UI interaction. Terminal JSON displayed and copied. STOP/UNKNOWN preserve and reconcile, no replay. ANE 8/9; P4 2/5,1/3; overall 13/33,4/11; FX-14/15 open.

[EV-0469](../evidence/2026-12-15-EV-0469-ane-console-recovery-reserve-stop.md). Prior command preserved at [EV-0468 admitted handoff](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/821456bcb3b3c3418188bea8ba0c7aa0b82b699b/docs/implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md), historical only. Future automatic scenario handoffs must explicitly instruct no window, popup or tray interaction.

## Active command (one invocation only)

ADR-073 / EV-0471: one-use exact owner approval for EV-0470 recovery revision d9160790f81aa52e924dc8b59436933ad4dcc39b, runner ce77366717c9408477962892a0d9fb66ff0de269, launcher 2f42600a71fce741459a1ab2b27542d9ecfa442f. PREPARED, not issued. Unchanged EV-0467 target c0a858e78390e21a9661e95404de30546ceb8d79 and prepared digest dae9512da83672102494a122d1d84dc63993c01f4ea493a0ca3b4976adfb5527. Fresh protected p4-ane-0470 namespace only, five retained binaries, original evidence preserved, starting headroom >=1500000000 bytes before staging and target, original reserve >=500000000 bytes, aggregate <=350000000, parent <=150000000, helper <=50000000, active <=8, total exactly 9 at clean settlement, original deadlines/identity/notification and restart gates. One full ordinary-user target only. No recompilation, historical regression replay, automatic retry, breakaway, settings changes, telemetry activation, release or P5/A7. R0. STOP/UNKNOWN preserve and reconcile, no replay.

Save work and close unnecessary applications, including Chrome. Use fresh Administrator Windows PowerShell 5.1 in the primary clone. Do not interact with windows, popups or tray. Execute once. Paste terminal JSON from clipboard; console output remains if clipboard fails. STOP/UNKNOWN means no retry.

```powershell
$ErrorActionPreference = 'Stop'
try {
    git -c http.version=HTTP/1.1 fetch origin main
    if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
    $rev = 'd9160790f81aa52e924dc8b59436933ad4dcc39b'
    $ref = "${rev}:research/probes/p4_ane_0470/run.ps1"
    $pin = git rev-parse $ref
    if ($LASTEXITCODE -ne 0 -or $pin -cne 'ce77366717c9408477962892a0d9fb66ff0de269') {
        throw 'ENTRY_PIN'
    }
    $rows = @(git show $ref)
    if ($LASTEXITCODE -ne 0 -or $rows.Count -eq 0) { throw 'ENTRY_READ' }
    $source = ($rows -join [char]10) + [char]10
    $tokens = $null
    $errors = $null
    [void][System.Management.Automation.Language.Parser]::ParseInput(
        $source, [ref]$tokens, [ref]$errors
    )
    if (@($errors).Count -ne 0) { throw 'ENTRY_SYNTAX' }
    & ([scriptblock]::Create($source)) -RecoveryRevision $rev
} catch {
    $reason = $_.Exception.Message
    if ($reason -cnotmatch '^[A-Z_]{1,64}

[Exact prior handoff with all historical commands and pins](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md) is retained at the previous reachable commit. **All those commands are historical, not executable.** [Exact pre-maintenance state](../evidence/history/2026-12-14-EV-0450-pre-maintenance-continuation.json) retains approval clauses and metadata; [evidence register](../evidence/README.md) retains receipts. No raw Windows artifacts or unpublished local work are independently accessible here.
) { $reason = 'ENTRY_EXCEPTION' }
    $json = [ordered]@{status='STOP';stage='ENTRY';reason=$reason;noReplay=$true} | ConvertTo-Json -Compress
    try { Set-Clipboard -Value $json } catch {}
    $json
}
```

## Historical commands and full evidence

[Exact prior handoff with all historical commands and pins](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/0537e286458f093d7de20e765217101e69fbc96f/docs/implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md) is retained at the previous reachable commit. **All those commands are historical, not executable.** [Exact pre-maintenance state](../evidence/history/2026-12-14-EV-0450-pre-maintenance-continuation.json) retains approval clauses and metadata; [evidence register](../evidence/README.md) retains receipts. No raw Windows artifacts or unpublished local work are independently accessible here.
