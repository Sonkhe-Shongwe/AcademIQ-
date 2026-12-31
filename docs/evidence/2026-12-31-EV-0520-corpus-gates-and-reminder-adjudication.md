# EV-0520 | Corpus gates and reminder adjudication

The owner certified the permitted EV-0519 production corpus at its recorded scope and adopted the verified scripted timings and action counts as the review-time proxy. The accepted measurements describe the scripted workflow. Human review speed remains unmeasured. Using the existing EV-0519 receipts and original criteria, the independent ADR-074 reviewer passed **TG03 and TG06**. The TG06 dependency on TG03 is satisfied. No tests were repeated. [Source corpus and review receipt](2026-12-31-EV-0519-bounded-windows-and-corpus-adjudication.md#independent-tg03-and-tg06-decisions)

The reviewer also accepted five of the six TG02 cases using saved evidence.

| Case | Independent disposition |
| --- | --- |
| TG02-E01 | Pass. Stable-tag scheduling and cancellation, plus exact Windows notification history while AcademIQ was running. EV-0502 and EV-0505. |
| TG02-E02 | Pass. Exact Windows history and queue removal with zero app processes and verified disconnection, followed by offline restart recovery. EV-0505. |
| TG02-E03 | Pass at combined product and native adapter scope. EV-0480 verifies signed revision, completion and withdrawal through durable cancellation. EV-0500, EV-0502 and EV-0503 verify actual Windows cancellation, replacement and snooze on that shared path. |
| TG02-E04 | Pass. App-specific denial, quiet-hours behavior, unavailable-query handling and truthful in-app fallback. EV-0500, EV-0504 and EV-0506. |
| TG02-E05 | Deferred and unverified. All four retained observations matched Windows history with zero app processes. None has a verified sleep interval spanning its due time. EV-0506 preserves the early-wake finding. |
| TG02-E06 | Pass. Controlled lost response, generation fencing and reconciled retry, plus installed recovery to an honest unknown state with zero duplicates. EV-0485, EV-0500 and EV-0519. |

Read-only preflight reported S0 Modern Standby on the target. The retained scoped installer, launcher and WinRT bridge match their recorded hashes. The reviewer admitted that retained installation for a fresh authorized physical observation, conditional on identity, ordinary-user token, receipt and queue preflight. EV-0519 remains the separate evidence for current installation, migration and cleanup, and its verification authorization remains consumed. The final case needs a sleep interval spanning the exact reminder's due time, positive low-power residency in a paired same-boot record, conclusive same-tag WinRT/app wake recovery and scoped cleanup. The observer already automates arming, event and history collection, restart recovery and cleanup. This checkpoint did not arm a notification or trigger a power transition. [Microsoft Modern Standby states](https://learn.microsoft.com/en-us/windows-hardware/design/device-experiences/modern-standby-sleepstudy) · [Retained physical evidence](2026-12-21-EV-0506-physical-receipt-reconciliation.md)

Full technical gates advance from **5/8 to 7/8**. Original delivery remains **29/33 (87.9%)**, applicable delivery **29/32 (90.6%)**, mandatory criteria **11/12 (91.7%)**, foundation **4/4 provisional** and packages **9/11 (81.8%)**. FX-14 and AC-10 await TG02-E05, and FX-28 awaits AC-10. FX-33 needs a fresh independent local readiness decision after applicable obligations close. Final packaging, portfolio preparation, paid signing and A7 public distribution remain under their existing holds. Additional cost was R0. [Scorecard](../PROJECT_STATUS_CURRENT.md)
