# EV-0521 | Physical reminder recovery and local product acceptance

The owner authorized one bounded TG02-E05 observation on the retained Windows installation and confirmed that open work was saved. The installation, ordinary-user notification identity and empty scoped queue passed preflight. The elevated engineering controller armed one reminder, requested normal Windows sleep and resumed evidence collection after wake. The notification and application checks used the ordinary-user identity. There was no new build, installation, reboot, wake task, power-policy change, release or added cost. The single-use grant is consumed. [Retained case decisions and fixture admission](2026-12-31-EV-0520-corpus-gates-and-reminder-adjudication.md)

Windows selected same-session S4 hibernation. Power-Troubleshooter recorded the low-power interval from `17:15:59.006Z` to `17:17:22.957Z`, spanning the exact reminder due time of `17:16:23Z` on 31 December 2026. The recorded target and effective states and hibernation read/write activity corroborated the interval. The wake source was undetermined. The subsequent Modern Standby records fell after the due time and earned no S0 coverage. [Microsoft Windows sleeping states](https://learn.microsoft.com/en-us/windows-hardware/drivers/kernel/system-sleeping-states)

The reminder tag was absent from the Windows queue and history after wake, with zero scoped app processes at observation. AcademIQ showed the overdue reminder as needing attention and recorded no observed delivery. The scoped cleanup removed the test notification identity and installation while preserving user data. This is evidence of recovery from a missed trigger across a genuine low-power interval. The earlier awake, app-closed and offline delivery observations retain their original scope. Raw receipts remain in owner-local custody. Observation SHA-256 `2437f9c592e5bf26d81b5ff92b639eafdcbf7248503158f9f1b8b2e07a0c3b1b`. Combined closure SHA-256 `61e445bc2ac7de9f35629023a5a074e9d4946a92e0b1ed356bdd5285897233e4`. [Retained delivery and restart evidence](2026-12-20-EV-0505-v2-closure-matrix.md)

## Independent ADR-074 decisions

The owner-authorized read-only reviewer reconciled the physical receipts and the applicable original criteria. The retained installation supplied the admitted power observation. The exact EV-0519 candidate at `bff684d3da185957920343641ee8f541086979d6` supplied current installer, lifecycle, resource and prior-good recovery evidence. [Exact candidate and earlier awards](2026-12-31-EV-0519-bounded-windows-and-corpus-adjudication.md)

| Requirement | Decision and basis |
| --- | --- |
| TG02-E05 and TG02 | Pass. Exact due-spanning S4 interval, observed queue and history outcome, truthful missed-trigger recovery and cleanup. E01–E04 and E06 retain their earlier passes. |
| AC-10 | Accepted. Retained ordinary-user Windows reminder and lifecycle evidence plus the physical missed-trigger observation. |
| FX-14 / P4-C02 | Pass. Observed native delivery, denial, suppression, cancellation and retry cases, plus truthful recovery across hibernation. |
| FX-28 / P9-C01 | Pass. All twelve applicable mandatory criteria and all eight technical gates have independent evidence. FX-29 and FX-30 had already passed. |
| FX-33 / P10-C03 | Pass for bounded local use. The reviewer reconciled the release checklist, applicable requirements, support limits and prior-good recovery. FX-31 and FX-32 had already passed on the exact candidate. |

P9 and P10 close with their dependencies and three original checks each accepted. Original delivery advances **29/33 to 32/33 (97.0%)**, applicable delivery **29/32 to 32/32 (100%)**, mandatory criteria **11/12 to 12/12**, technical gates **7/8 to 8/8** and accepted packages **9/11 to 11/11**. Foundation remains **4/4 provisional**. FX-27 remains nonapplicable under ADR-080 and retains its original check identity. Final packaging, portfolio preparation, signing and A7 public distribution remain suspended. [Current scorecard](../PROJECT_STATUS_CURRENT.md) · [Release readiness](../release/PRODUCTION_RELEASE_CHECKLIST.md)
