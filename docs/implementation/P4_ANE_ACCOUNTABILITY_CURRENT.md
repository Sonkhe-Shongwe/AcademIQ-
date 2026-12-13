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
| ANE-08 | Background and tray operation | 0 | Actual consenting tray lifecycle pending |
| ANE-09 | Ordinary-user compatibility | 0 | Actual standard-user verification pending |

Current 7/9 = 77.8%; previous 66.7%; delta +11.1 percentage points. Targets 7/9 = 77.8%, 8/9 = 88.9%, 9/9 = 100%. No inferred completion timeframe. Formal P4 2/5 (40%), formal P4 checks 1/3, overall 13/33 (39.4%), closed packages 4/11. Fully terminated-process original FX-14/15 obligations remain separate and open.

Each continuation must deliver a meaningful product increment, integrated verification, or resolution of a genuine blocker. Combine implementation, affected verification and checkpoint; avoid repeated preparation or unnecessary owner actions. Mandatory evidence, safeguards and existing authority remain.

EV-0379: compiler and evidence admission passed; startup readiness STOP, actual desktop delivery unverified; no accountability increment.

EV-0380: compiled binary verified, resource/cleanup diagnosis passed, clock-offset defect addressed by monotonic readiness; 18/18 connector fixture checks. Actual delivery remains unverified, no accountability increment.
EV-0381: ADR-054 approved binary reuse and corrected readiness target. Actual delivery remains unverified; accountability unchanged.

EV-0382: ANE-07 earned, actual two-popup delivery verified with owner observation, 44 retained checks and 18/18 changed readiness checks, no recompilation. Next ANE-08 then ANE-09; formal P4 unchanged.
