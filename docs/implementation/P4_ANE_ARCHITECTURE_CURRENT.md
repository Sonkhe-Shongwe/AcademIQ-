# P4 | AcademIQ Notification Engine (ANE)

Adopted direction: ADR-050 / EV-0364. Primary in-app and app-owned desktop session notifications, optional platform integrations. This is a direction decision, not verified production functionality or approval to discard original acceptance.

## Product contract

- Core owns durable intent, generation and epoch checks, due/overdue timing, acknowledgement, cancellation and recovery; existing v16 controller and outbox remain authoritative.
- Trusted host owns exclusive delivery session, bounded resource admission and presentation lifecycle; no renderer/HTTP capability to invoke arbitrary platform effects. Distinguish issued, presented, closed, unknown and acknowledged. No automatic replay of unknown effects.
- Primary notification centre remains useful even without a display adapter. Use explicit user consent for app-owned popups and tray-running; respect in-app mute, quiet periods and desktop restrictions. Never use a custom popup to circumvent a user's notification preference. Show missed reminders after restart/resume without claiming historical delivery.
- Ordinary app use must be standard-user, offline and independent of machine-specific configuration, UAC, WSL, dev tools, hardcoded account/path or native SDK presence. Windows-first supported profile; other OS adapters are future options, not promised support.
- Closing the main window while a consenting tray session runs is not process exit. Fully terminated process cannot deliver by itself. Native scheduling or another OS-supported mechanism is optional integration; closed-process requirement stays outstanding pending an explicit acceptance disposition. No silent change to FX-14/15 or counts.

## Reuse and actual gaps

| Existing capability | Evidence | Gap |
| --- | --- | --- |
| Portable intent, reconciliation, restart | EV-0298, EV-0300 | Actual external finality and complete acceptance |
| App-owned popup | EV-0320 67/67 and owner observed | General installed/standard-user and reusable lifecycle |
| Real application host | EV-0327 84/84 and one programmatic popup | Human observation not recorded in this run |
| Reusable custom session | EV-0329 102/102 including 13 HTTP | EV-0382 actual two-popup verification complete at bounded elevated scope; consenting tray, ordinary-user and production proof pending |

Current source: [session](../../src/portable/core/custom_delivery_session.cjs), [host](../../src/portable/core/custom_windows_host.cjs), [workspace](../../src/portable/workspace/server.cjs). Current reusable host is Linux-only synthetic; POSIX UID/mode/file custody is not a Windows production implementation. Preserve those guards; provide separate verified platform custody rather than bypass them. The 32-attempt limit belongs to the existing synthetic profile, not a production decision. No automatic native/custom double delivery. Existing resource thresholds and security boundaries remain.

## Delivery sequence

1. EV-0365 reconciled EV-0363 STOP before any task/helper/registration/display; no replay. Native SDK evidence retained, route parked.
2. Consolidate the existing reusable session into a portable product-facing host boundary with explicit custody and presentation interfaces, no-effect synthetic verification under ADR-024. Reuse tested store/controller, avoid replacement database or new dependency. Preserve all earlier guarded experimental profiles.
3. Obtain applicable target authority for the smallest real multi-reminder user-session journey: app open, hidden/tray, dismiss/acknowledge, restart/recovery, cancellation, permission/mute and low-resource deferral; verify ordinary-user operation by separately admitted evidence, not by changing owner-local Administrator PowerShell policy. No install/startup/production effects without applicable approval.
4. Map verified results to original M03-M05 and FX-14/15; explicitly resolve original fully terminated-process delivery requirement before awarding any affected check. P4 stays active and 2/5, 1/3; no P5/A7/release. R0.

No production stack/dependency selection, no OS configuration change, no new native experiment or real adapter activation authorized by this direction alone.

EV-0365: added [ANE policy and host seam](../../src/portable/core/ane_session_host.cjs), explicit trusted synthetic workspace profile and notification-centre status. Consent, visible/hidden/exited session, quiet period, presentation and resource availability gate issuance without changing the existing journal. Unknown effects, historical profiles and synthetic 32-attempt limit retained. 20/20 connector V8 policy/delegate tests passed; actual v16/HTTP/UI runtime and standard-user Windows evidence not yet executed. No persisted production preference or real adapter is implied.

EV-0366: independently reran exact 20 policy cases in Node, 20/20 (same checks, not additive). Added four actual synthetic ANE HTTP journeys and one 27-check affected batch using existing runtime. [Verification handoff](P4_ANE_VERIFICATION_HANDOFF.md) consumed by EV-0367; 27/27 at bounded synthetic scope.

EV-0367: actual synthetic v16/HTTP integration verified 27/27, including all four new journeys. Next consolidate reusable presentation/custody and background-session lifecycle, retaining consent and unknown-effect safeguards. No actual multi-popup, tray, ordinary-user or production proof. Original acceptance unchanged. See [receipt](../evidence/2026-12-13-EV-0367-ane-integration-verification-complete.md).

EV-0368: [reusable presentation host](../../src/portable/core/ane_presentation_host.cjs) and explicit synthetic workspace profile added; event-driven begin/observe, issued/presented/closed distinction, serial multi-reminder lifecycle, timeout/identity/order uncertainty, consent withdrawal quiescence and mutation fences. Existing journal, prior profiles and synthetic limit retained. 13/13 isolated connector V8 checks; actual v16 host/profile and real desktop presenter unverified. See [accountability](P4_ANE_ACCOUNTABILITY_CURRENT.md) and [receipt](../evidence/2026-12-13-EV-0368-ane-reusable-presentation-lifecycle.md).

EV-0369: reusable [WinForms popup candidate](../../src/native/ane_presenter/Popup.cs) reuses prior measured layout, accepts sequential identity-bound commands and has no admin role requirement in helper source. [Wire adapter](../../src/portable/core/ane_wire_presenter.cjs) maps synthetic transport into EV-0368 lifecycle; 13/13 isolated V8 wire tests. New actual v16/HTTP journeys and [33-check batch](P4_ANE_PRESENTATION_VERIFICATION_HANDOFF.md) prepared, unexecuted. Real child transport, compile, desktop execution, tray and ordinary-user proof outstanding. See [EV-0369](../evidence/2026-12-13-EV-0369-ane-desktop-presenter-candidate.md).

EV-0370: 33/33 actual synthetic presentation integration and affected checks complete at EV-0369 revision; batch consumed, no replay. [Receipt](../evidence/2026-12-13-EV-0370-ane-presentation-verification-complete.md). Next bounded owned-process transport, then applicable real multi-popup target verification. WinForms source uncompiled, actual desktop, tray and ordinary-user evidence pending; no acceptance increment.

EV-0371: [owned-process stdio transport](../../src/portable/core/ane_owned_process_wire.cjs) implemented; 10/10 actual Node child-process checks, including two exact reminder identities through the unchanged wire adapter. No Windows launch or compilation; direct-child exit is not cross-WSL cleanup evidence. [Combined target proposal](P4_ANE_TARGET_PROPOSAL_CURRENT.md) awaits applicable explicit approval. No replay of EV-0370; accountability unchanged pending actual target proof.

EV-0372 / ADR-051: approved bounded actual desktop macro. New two-attempt real target profile, Windows-side owned supervisor and [single handoff](P4_ANE_TARGET_HANDOFF.md) prepared. 44 affected no-effect checks gate compilation and target. Actual tests, target, human observation and standard-user proof pending; no credit.

EV-0373: owner-reported 44/44 affected checks passed, then PREPARE COMPILE_FAILED. Actual display not invoked. Exact ADR-051 batch consumed, no replay. Read-only compile log diagnosis next. [Receipt](../evidence/2026-12-13-EV-0373-ane-target-compile-stop.md).
EV-0374: CS0246 HashSet missing System.Core.dll confirmed; existing assembly present. [Recovery source](../../research/probes/p4_ane_recovery/run.py) preserves exact 44-check gate by receipt/hash/pin revalidation and fresh compile/target attempt. [Held handoff](P4_ANE_RECOVERY_HANDOFF.md) awaits explicit adoption; no compilation/display or new acceptance.

EV-0375 / ADR-052: owner approved exact EV-0374 recovery. [Current handoff](P4_ANE_RECOVERY_HANDOFF.md) admitted once with prior gate revalidation, no repeated tests on match, corrected compile then bounded actual target. Product inputs unchanged; no new runtime evidence yet.

EV-0376: ADR-052 recovery stopped at PRIOR_RESULT_MISMATCH before compilation or popup invocation; malformed final suite hash in expected manifest identified. [Read-only recovery evidence](../evidence/2026-12-13-EV-0376-ane-recovery-evidence-stop.md). No replay.

EV-0377: original owner receipts and 12 log hashes agree; corrected manifest and strict admission functions passed 12/12 local fixture tests. [New recovery handoff](P4_ANE_RECOVERY_V2_HANDOFF.md) held for fresh authority. No actual compile or desktop evidence.
EV-0378 / ADR-053: exact EV-0377 recovery approved. [Current handoff](P4_ANE_RECOVERY_V2_HANDOFF.md) admitted once; reuse 44/44 only after local revalidation, then corrected compilation and bounded target. No new runtime evidence.

EV-0379: 44 retained checks admitted, zero repeated tests; compile passed by control flow; CHILD_START STOP before delivery. Windows child exit code 0, bridge exit observed, no bridge force; full supervisor evidence pending. [Receipt](../evidence/2026-12-13-EV-0379-ane-startup-stop.md). No replay.

EV-0380: existing binary hash and zero prior issuance/clean exit confirmed; cross-clock age check is strong causal hypothesis. Monotonic readiness 18/18 connector V8 fixture checks, exact source pins, named diagnostics. [Startup recovery](P4_ANE_STARTUP_RECOVERY_HANDOFF.md) proposes binary reuse and targeted actual demonstration, held for fresh authority.
EV-0381 / ADR-054: exact EV-0380 startup recovery approved. [Current handoff](P4_ANE_STARTUP_RECOVERY_HANDOFF.md) admitted once: revalidate 44/44 and compiled binary, run 18 changed readiness checks, then bounded actual desktop target. No compile or repeated application tests. No new runtime evidence.

EV-0382: [actual reusable desktop receipt](../evidence/2026-12-13-EV-0382-ane-reusable-desktop-verified.md) confirms 44/44 evidence reuse, exact binary reuse, 18/18 readiness tests, 2/2 actual owner-observed distinct popups, mutation fence, restart no replay, child/bridge cleanup and resource compliance. ADR-054 fulfilled and consumed; ANE-07 earned, 7/9. Next consenting background/tray lifecycle, then ordinary-user proof. No formal P4 change, no replay or native/production authority.
