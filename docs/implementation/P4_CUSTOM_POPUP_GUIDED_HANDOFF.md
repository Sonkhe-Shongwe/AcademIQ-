# EV-0310 | Guided custom popup verification (consumed)

**Do not execute.** Actual target receipt: [EV-0311](../evidence/2026-12-13-EV-0311-p4-guided-popup-target-reconciled.md).

Use the exact containing commit supplied by the agent; expected parent 11c3b539bbbe8a3403d8ba691a4a91df9b03d91f. This is a distinct corrected candidate under ADR-038, not EV-0309 replay. Existing primary clone, Administrator Windows PowerShell, fresh ignored .academiq-local/p4-custom-0310 only. Fetch without merging, archive only research/probes/p4_custom_popup_guided, validate all three blob hashes, parse script, then run once. Preserve earlier attempts. No settings changes or installation.

- `research/probes/p4_custom_popup_guided/ReminderModel.cs` blob `1cea4554cb79a493c93107d1af8dd0fb3d042edc`
- `research/probes/p4_custom_popup_guided/PopupPrototype.cs` blob `83e1b509aceae27b2de8c8d12994aed481bd69e9`
- `research/probes/p4_custom_popup_guided/run.ps1` blob `be6f34f9de5cdf18cb632ec77b879d1412378c34`

1. In visible main window click Arm first reminder, then Cancel pending before the first 60-second timer expires.
2. Click Arm replacement and hide. The custom popup appears after eight seconds.
3. Dismiss the popup. Find blue information icon near Windows clock (under up arrow if hidden); right-click Open prototype, then right-click Exit prototype.
4. Answer yes if exactly one custom popup appeared. Send terminal result, no repeat.

App lifetime bounded 180 seconds; monitor 195 seconds, existing 350 MB private / 500 MB reserve checks. Exact child process handle retained and WaitForExit used before ExitCode; absent code fails closed. Same 14 preflight assertions. No native fixture, production or ordinary-user acceptance. On STOP preserve output, no blind retry.
