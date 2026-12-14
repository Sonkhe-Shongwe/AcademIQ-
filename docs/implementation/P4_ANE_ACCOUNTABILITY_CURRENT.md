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
| ANE-09 | Ordinary-user compatibility | 0 | EV-0398 actual ordinary-user presenter COMPLETE, 15 new +61 retained, medium limited tokens, two popups, four callbacks, clean exit; EV-0399 native journal source and 7/7 portable SQLite checks; EV-0400 typed lifecycle 10/10 portable, native typed operations and v16 opt-in route source only; EV-0401 reference channel 7/7, native endpoint source; EV-0402 affected v16/HTTP 22/22 passed, handoff consumed; EV-0403 owned Linux child transport 7/7, native worker source; EV-0404 integrated durable worker 7/7, v16 native file primitives source; EV-0405 platform scope 10/10, v16 source connection syntax only; EV-0406 native driver/worker and explicit host source, client 6/6; EV-0407 35/35 named checks passed including platform integration, custody file pass/count STOP; EV-0412 portable affected regression COMPLETE 152/152 at prior pins; EV-0413 bounded Windows platform tray host and native bootstrap source-connected, 7/7 isolated worker lifecycle tests; EV-0414 shared scenario 4/4 simulated-host HTTP checks; EV-0415 actual portable platform background case and affected host regression COMPLETE 31/31 at prior pins; EV-0416 PID/startup gate 12/12 actual Linux child tests, native source connected; [EV-0417](../evidence/2026-12-14-EV-0417-ane-windows-process-observer.md) 14/14 protocol/bootstrap tests, query-only observer and Windows factory source connected; [EV-0418](../evidence/2026-12-14-EV-0418-ane-observed-full-journey.md) observed full application source, 10/10 isolated tests; outer supervision, native compile/ACL and actual target pending |

Current 8/9 = 88.9%; previous checkpoint 8/9 = 88.9%; delta 0 percentage points. Last earned increase EV-0395 (+11.1 percentage points). Next target 9/9 = 100% (ANE-09). Formal P4 2/5 (40%), formal P4 checks 1/3, overall 13/33 (39.4%), closed packages 4/11. Fully terminated-process original FX-14/15 obligations remain separate and open.

Each continuation must deliver a meaningful product increment, integrated verification, or resolution of a genuine blocker. Combine implementation, affected verification and checkpoint; avoid repeated preparation or unnecessary owner actions. Mandatory evidence, safeguards and existing authority remain.


Latest decisive evidence: [EV-0395](../evidence/2026-12-13-EV-0395-ane-automatic-tray-verified.md). ANE-07 [EV-0382](../evidence/2026-12-13-EV-0382-ane-reusable-desktop-verified.md) retained. Earlier chronology: [evidence register](../evidence/README.md); exact prior scorecard: https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/a3615314f67d540eb41fae36e6765c1383d337ff/docs/implementation/P4_ANE_ACCOUNTABILITY_CURRENT.md.
