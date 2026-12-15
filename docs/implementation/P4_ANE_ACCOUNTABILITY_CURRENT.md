# ANE accountability scorecard (owner direction, EV-0368)

Fixed nine equal-weight objectives; verified = 1, not verified = 0; progress = earned/9 x 100 (one decimal). This is a supplemental engineering measure, not effort, formal P4 acceptance or commercial readiness. Preserve baseline; no credit for preparation, documentation, simulated target substitutes or partial work. Report before → after, tangible functionality, verification, remaining work and reason if unchanged. Baseline 6/9 at EV-0367, bounded synthetic scope. Reusable actual desktop presentation, background/tray operation and standard-user verification require actual applicable target evidence.

| ID | Objective | Earned | Evidence / remaining |
| --- | --- | --- | --- |
| ANE-01 | Independent reminder engine | 1 | EV-0298, EV-0367 synthetic integrated |
| ANE-02 | Persistent notification state | 1 | EV-0298, EV-0367 synthetic integrated |
| ANE-03 | Multiple reminder processing | 1 | EV-0367 synthetic |
| ANE-04 | Duplicate prevention | 1 | EV-0367 synthetic |
| ANE-05 | Cancellation and restart recovery | 1 | EV-0367 synthetic |
| ANE-06 | Notification preferences and consent | 1 | EV-0367 synthetic policy, not persistent production preferences |
| ANE-07 | Reusable real desktop popups | 1 | EV-0382 TARGET_COMPLETE; 2/2 owner-observed, distinct occurrences, restart no replay, clean exit, resource limits met; elevated synthetic data |
| ANE-08 | Background and tray operation | 1 | EV-0395 TARGET_COMPLETE; 53 retained +8 actual tests, four callbacks, two distinct popups, explicit exit/restart, resource/settlement; EV-0389 prior human observations |
| ANE-09 | Ordinary-user compatibility | 0 | [EV-0398](../evidence/2026-12-13-EV-0398-ane-standard-user-presenter-verified.md) ordinary-user presenter component only; [EV-0445](../evidence/2026-12-14-EV-0445-ane-resource-pass-settlement-stop.md) actual full host resource pass/settlement STOP; [EV-0446](../evidence/2026-12-14-EV-0446-ane-process-channel-stop-reconciled.md) inner channel failure. [EV-0447](../evidence/2026-12-14-EV-0447-ane-sticky-channel-fault.md) 9/9 transport, [EV-0448](../evidence/2026-12-14-EV-0448-ane-channel-caller-integration.md) 4/4 caller, [EV-0449](../evidence/2026-12-14-EV-0449-ane-journey-stage-isolation.md) 6/6 stage synthetic tests; [EV-0451](../evidence/2026-12-14-EV-0451-ane-native-client-contract.md) 4/4 native-client synthetic tests, 2/2 pure reuse-contract checks. Full ordinary-user host/custody/restart/settlement proof outstanding. |

Current 8/9 = 88.9%; previous checkpoint 8/9 = 88.9%; delta 0 percentage points. Last earned increase EV-0395 (+11.1 percentage points). Next target 9/9 = 100% (ANE-09). Formal P4 2/5 (40%), formal P4 checks 1/3, overall 13/33 (39.4%), closed packages 4/11. Fully terminated-process original FX-14/15 obligations remain separate and open.

Each continuation must deliver a meaningful product increment, integrated verification, or resolution of a genuine blocker. Combine implementation, affected verification and checkpoint; avoid repeated preparation or unnecessary owner actions. Mandatory evidence, safeguards and existing authority remain.


Last earned milestone: [EV-0395](../evidence/2026-12-13-EV-0395-ane-automatic-tray-verified.md). Latest target disposition: [EV-0478](../evidence/2026-12-15-EV-0478-ane-ev0477-target-admitted.md) / `ADR-075` records one-use owner admission (`PREPARED, not ISSUED` — `IsAdmin=False` and `921.3 MiB < 1,500 MB` in agent shell) for EV-0477 (`8b081dbb1a154e0b4e693a9f101ba6f178b7321a`) on top of [EV-0475](../evidence/2026-12-15-EV-0475-ane-aggregate-reconciliation-and-thin-parent.md), [EV-0476](../evidence/2026-12-15-EV-0476-ane-launcher-streamed-syntax-and-accounting.md), and [EV-0477](../evidence/2026-12-15-EV-0477-ane-wrapper-verified-absence.md). Dedicated Admin PowerShell handoff published; no new credit. [Current target handoff](P4_ANE_FULL_TARGET_BUILD_CURRENT.md); [exact prior chronology](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/948a43bbbf87cc9b0275d9e7d676beefe40e265a/docs/implementation/P4_ANE_ACCOUNTABILITY_CURRENT.md) and [evidence register](../evidence/README.md) preserve history.
