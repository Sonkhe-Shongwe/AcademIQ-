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
| ANE-09 | Ordinary-user compatibility | 1 | [EV-0479](../evidence/2026-12-15-EV-0479-ane-ev0477-complete-and-ane09-awarded.md) ADR-075 COMPLETE (`actions=4`, `popups=2`, `total=9`, `active=0`, `combined=265,564,160 <= 350,000,000`, `reserve=1,523,089,408 >= 500,000,000`, `wrapperAbsence={verified:true,exitCode:0,handleSignaled:true}`, `parentPrivate=15,118,336`, `firstViolation=null`, `limitedToken=true`, `independentProcessSettlement=true`, `restartNoReplay=true`) across full bounded synthetic ordinary-user Windows custody/host/presenter/journal lifecycle; prior [EV-0398](../evidence/2026-12-13-EV-0398-ane-standard-user-presenter-verified.md) presenter and [EV-0445–0478](../evidence/README.md) diagnostic/recovery steps retained. |

Current 9/9 = 100.0%; previous checkpoint 8/9 = 88.9%; delta +11.1 percentage points. Last earned increase EV-0479 (+11.1 percentage points). Supplemental ANE objective set 9/9 complete at bounded synthetic ordinary-user scope. Formal P4 2/5 (40%), formal P4 checks 1/3, overall 13/33 (39.4%), closed packages 4/11. Original M03–M05, FX-14/15, TG02 and fully terminated-process obligations remain separate and open.

Each continuation must deliver a meaningful product increment, integrated verification, or resolution of a genuine blocker. Combine implementation, affected verification and checkpoint; avoid repeated preparation or unnecessary owner actions. Mandatory evidence, safeguards and existing authority remain.


Last earned milestone: [EV-0479](../evidence/2026-12-15-EV-0479-ane-ev0477-complete-and-ane09-awarded.md) (`ANE-09`, ANE `9/9 = 100.0%`). **ADR-075 fulfilled and consumed** (`noReplay = true`; all target routes parked) at EV-0477 (`8b081dbb1a154e0b4e693a9f101ba6f178b7321a`, `run.ps1` `33d0dab0`, `parent_wait.py` `dfde05ee`) reusing all 5 verified binaries and 125 EV-0467 sources (`c0a858e7`). Next: formal P4 closure path (`FX-15`/`P4-M04` consolidated verification and ADR-050 disposition for `FX-14`/`TG02`/`P4-M03..M05`). [Current parked handoff](P4_ANE_FULL_TARGET_BUILD_CURRENT.md); [exact prior chronology](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/948a43bbbf87cc9b0275d9e7d676beefe40e265a/docs/implementation/P4_ANE_ACCOUNTABILITY_CURRENT.md) and [evidence register](../evidence/README.md) preserve history.
