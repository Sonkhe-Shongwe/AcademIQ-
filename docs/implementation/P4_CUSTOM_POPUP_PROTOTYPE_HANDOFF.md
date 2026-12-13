# P4 | EV-0309 custom popup/tray prototype handoff (consumed)

**Do not execute.** See [EV-0310](../evidence/2026-12-13-EV-0310-p4-custom-popup-partial-and-guided-correction.md) and live state.

ADR-038 allows isolated bounded synthetic verification. No UAC changes, no startup registration, no old probe replay. Use the exact containing revision supplied by agent; expected parent 2ed18dc046a36009b28a3c6e5f614f4a9bc09cc3. Existing primary clone, Administrator Windows PowerShell 5.1, fresh ignored .academiq-local/p4-custom-0309/ only. Preserve old attempts. No install or dependency download. Archive only research/probes/p4_custom_popup, verify all three blob hashes and parse the runner before invoking once. If any step stops, preserve and report, no automatic retry.

- `research/probes/p4_custom_popup/ReminderModel.cs` blob `1cea4554cb79a493c93107d1af8dd0fb3d042edc`
- `research/probes/p4_custom_popup/PopupPrototype.cs` blob `a20f840e9419b96f33f117dccf49b922593ef579`
- `research/probes/p4_custom_popup/run.ps1` blob `9d9e51649f72c0764d0d9b44c2950ab338cabc18`

Runner checks existing signed Microsoft Framework64 compiler and existing System, Forms and Drawing assemblies, creates private protected attempt, compiles exact source and executes 14 deterministic lifecycle assertions before any UI. Records local framework identity and digests; no redistribution, licence or release clearance. Runs a single explicit interactive demo under current shell account, no elevation changes or ordinary-user inference. Sample private bytes and available reserve against existing 350 MB / 500 MB bounds, at most one child, 90-second demo timer and 105-second parent monitor. Sampling is a lower-bound observation; parent monitor stops only its own child on timeout/resource failure; no unrelated process termination.

Demo instructions (one sequence):
1. Click Arm 20s and hide. Immediately use the tray icon (information symbol; expand hidden icons if necessary), right-click and Cancel pending.
2. Right-click tray icon, Open prototype. Click Arm 20s and hide again.
3. Watch for the custom AcademIQ reminder near bottom-right, then click Dismiss. Right-click tray icon, Open prototype, then right-click again and Exit prototype.
4. Answer yes only if exactly one custom reminder popup appeared; no if none, unknown if unsure or multiple. Do not rerun on STOP.

Return final allowlisted JSON or screenshot of only the result. Raw toolchain/compile/receipt files remain private. Status CUSTOM_PROTOTYPE_OBSERVED requires 14/14 self-tests, cancelled and replaced reminder, one popup visible property while main hidden, dismissal, reopened main, explicit tray exit, tray disposal, sampled resource bounds, actual owner observation. This is not a system notification, not full-process termination/sleep/resume/denial/restart proof, not installed product, not durable database integration, and never FX-14/15 credit. If app not responsive, report STOP; no further effects after failure. No autorun. User may use explicit Exit prototype at any time, or bounded watchdog stops own process.
