# EV-0506 | Physical notification receipt reconciliation

Parent `20cf13579229a0ff3a1f5c9c23350454e9162f99`. This follow-up to the [EV-0505 closure matrix](2026-12-20-EV-0505-v2-closure-matrix.md) reconciles the latest owner-run physical attempt using its original receipts and Windows' event records. Development and readback ran under Windows PowerShell 5.1 with Administrator orchestration. Notification observations used the ordinary-user bridge.

| Observation | Result |
| --- | --- |
| Owner sighting | The owner reported completing the sleep action and seeing a notification. The owner report is retained separately from the original automated observation. |
| Scoped Windows notification | The original observer matched the exact installed reminder in Windows history with zero AcademIQ processes. On restart, the installed product recovered that observation and opt-out settled. |
| Physical interval | The reminder was due at `08:16:44Z`. The only paired Kernel-Power events in the armed window, records `9870/9871`, ended at `08:15:43.656Z`, around 60 seconds before due time. The pair reported about 0.36 seconds in the session and zero low-power residency. The Windows system power report classified it as **Screen Off** with a keyboard-input exit. The original physical result remains unverified. [Microsoft SleepStudy state and exit definitions](https://learn.microsoft.com/en-us/windows-hardware/design/device-experiences/modern-standby-sleepstudy) |

The original automated observation SHA-256 is `a776b97edf418768a44e1159b9b35c81dd94f992ef434ee984ff3e0c285612bc`. The archived receipt is intact. The observer's read-only reconciliation reproduced `ENDED_BEFORE_DUE` on the exact event window. All 17 classifier checks passed. The Windows runner now reports the power-window result, uses a single timed wait on the automatic path, and offers an arm-only path that exits before sleep. Collection resumes from the same persisted reminder and keeps the original window and outcome.

A separate ordinary-user awake control passed arming, resumption of the same reminder, exact Windows history, restart recovery and scoped uninstall with userdata preserved. It remained unverified for physical sleep. The control exposed a workspace overlap after recovery and a transient Windows Settings handle race. The runner now stops the recovered workspace before any additional case and reads the window handle once. The new fixture deferred its own denial check when Windows Settings was unavailable. The owner's earlier verified denial receipt was reused.

## Acceptance and release disposition

- **FX-14 / TG02-E05** retains confirmed notification delivery, owner sighting and restart recovery. Verification still requires an observed power interval spanning the due time. The [power-only retry](../release/INSTALL_AND_VERIFY.md#5-combined-windows-acceptance-fx-14-tg02-e05-and-fx-32) reuses the installed fixture and earlier checks.
- **FX-27 through FX-33** retain the evidence and dispositions in the EV-0505 matrix. Independent ADR-074 review can proceed on FX-28 through FX-33 and on the verified parts of FX-14 without waiting for another physical run. FX-27 retains its nonapplicable disposition under ADR-080 and stays in the original denominator.
- The retained local v2.0.0 installer still hashes to `2eb3d53dcf7559ec3f774171186b6859cd4ce30a11d7bf896756c5e5738956f7`. Windows reports `NotSigned`. Independent readiness and the owner's applicable A7 disposition govern public distribution. The tested installer and private receipts remain in local custody.

Formal acceptance remains **9/11 packages (81.8%)**, **25/33 original checks (75.8%)** and **ANE 9/9**. No physical or formal pass was added.
