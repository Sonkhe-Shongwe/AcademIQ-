# EV-0502 | Installed Windows reminders and closed-app delivery

Parent 9988c910da582396718f7425b175a8b69d84e21c. Administrator PowerShell governed development and test orchestration. The isolated installed app established its ordinary-user token. The writer lease and published parent were reconciled before edits.

- The installed workspace now exposes reminder timing on tasks, assessments and calendar sessions. Reminders supports custom entries, editing, cancellation, acknowledgement and a Windows opt-in. Explicit times use the device time zone. Relative reminders resolve against the committed target time.
- The host persists opt-in separately from academic records. The existing outbox owns generation and cancellation ordering. The Windows adapter uses one scoped tag per generation and reads the OS queue and history. Generic toast text keeps academic details in the app. Confirmed cancellation gates replacements. The app records matched history on restart and brings overdue reminders to attention without claiming unobserved delivery.
- The project-local npm install completed with lifecycle scripts disabled. It installed 126 packages for the Windows profile from the unchanged lock. Frontend typecheck and build passed, with the Vite bundle-size warning. Dependency files and the npm cache are in the ignored primary-clone tree. The local release builder produced **3af614110030b4720fbabe71f4e45992c8718125094b56abfade4c2a4a854120** (36,965,149 bytes). The installed test compiled a scoped per-user NSIS installer from the same staged payload.
- The installed ordinary-user app seeded schema v18 and loaded the workspace in Edge. Signed product commands created task, assessment, relative study-session and custom reminders. Windows readback showed exactly one entry per expected active tag and no entries for the cancelled assessment or the replaced task generation. All AcademIQ processes were stopped at both observations surrounding the short reminder's due time. Windows history contained one exact match with zero still queued. Restart imported the history and surfaced an overdue control without a delivery observation. Opt-out cleared remaining schedules. Scoped notification state was removed and uninstall preserved synthetic userdata.
- The reminder tests passed **33/33** and the power observer classifier passed **11/11**. The first Windows trial found notification permission unavailable before WinRT initialization. Explicit opt-in now permits one generic setup toast request if Windows cannot yet report permission. A later fixture respected an existing calendar availability requirement after correcting its setup. An earlier successful command sequence stopped on a null harness diagnostic before closed-app measurement. The scoped runs and their cleanup receipts remain in private custody.

An additional noninteractive control matched a real installed reminder to the physical observer while the app was closed. It stopped at the human sleep prompt and verified cleanup. No physical transition was issued or earned.

## Remaining acceptance

The awake test captured Windows Notification Center history. Physical sleep with installed catch-up, a disconnected-network run, system denial and quiet-hours evidence remain open. The [consolidated physical runner](../release/INSTALL_AND_VERIFY.md#5-physical-power-transition-evidence-tg02-e05) arms a reminder through the installed app, binds its tag to OS power evidence, and checks recovery and cleanup. Human observation and Windows history are separate fields.

Formal closure remains 9/11 packages (81.8%) and 25/33 original checks (75.8%). EV-0500 retains 6/7 internal bounded checks at its original scope. Supplemental ANE stays 9/9. P4-C02 and applicable P9/P10 checks still require remaining target cases and independent adjudication. Full rights review and A7/public distribution remain open. No additional cost was incurred.

## Source pins

| Input | SHA-256 |
| --- | --- |
| [installed_app_workload.cjs](../../src/portable/packaging/installed_app_workload.cjs) | f844b3930d9a877aa65e1fc41919b8bba830628079a31da098fa25ac9dabadf0 |
| [native_reminder_delivery.cjs](../../src/portable/packaging/native_reminder_delivery.cjs) | 7a64128596cb8d5b59eb15fd76958ace6999e2faee195a7898ddb37f53315b77 |
| [WinRtNotificationBridge.ps1](../../src/portable/packaging/WinRtNotificationBridge.ps1) | 91ee95178acca90f7a179caf1d79c61aaa006631aba82667d6de545ae3bf21d2 |
| [reminder_reconciliation.cjs](../../src/portable/core/reminder_reconciliation.cjs) | 7187d4f0324f50b0682f7502ece8668dc5181d42e239e9df6cf0140c93658255 |
| [server.cjs](../../src/portable/workspace/server.cjs) | 61a817f4f701671265dc20d27f4b22ce01c979b1a018388ddfab3c269e8c1729 |
| [v2_payload.cjs](../../src/portable/workspace/v2_payload.cjs) | 46c6a001be34f236e90e106027408b9e13ebb3e80cb01dab394b542ad74f726a |
| [academiq-v2.js](../../src/portable/workspace/bundle/academiq-v2.js) | a2b4454163999e60336bed3fff3869ddc49b3afe5c0c2f7632c2e652224cb2cd |
| [package-lock.json](../../frontend/package-lock.json) | fc2132ba141d3ac75aa39e8983f7094bb75e0101ebe7f10e4b8244d6f00582ae |
| [verify_winrt_power_transition.ps1](../../tools/verify_winrt_power_transition.ps1) | 3ed2b9c99e9c083559817f8bd4ef71182b1a0732311f796eac62dcc150725400 |
| [verify_installed_reminders.ps1](../../tools/verify_installed_reminders.ps1) | d926f2170760018c5270f3f40426ba3c4d9bf4d01454841fb9cd382dab29f5ed |
| [installed_reminder_workflow.cjs](../../tests/portable/installed_reminder_workflow.cjs) | 633427276e557ac4c6dbeee871facc2d0e2dd48ce4531cfecffdec7e82aee19e |
