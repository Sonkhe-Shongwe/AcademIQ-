# EV-0503 | Installed snooze, licence bundle and uninstall

Parent `1e77a940cb4dfb85596e989a6950e3fc8346acb9`. Administrator PowerShell orchestrated the run. The isolated v18 application and NSIS installer ran under the ordinary desktop user's token. All academic fixtures were synthetic. Additional cost was R0.

- The installed app accepted its signed snooze action for a missed reminder. The existing occurrence advanced one generation, became upcoming and received a fresh Windows schedule. The committed time was ten minutes after the action, and Windows returned exactly one matching tag at that time. The same run verified four reminder types, cancelled and edited generation readback, one closed-app history match and restart reconciliation.
- The ordinary-user NSIS uninstaller cleared pending schedules and history before unregistering the Windows identity. It removed the installation directory and scoped registry keys and preserved the synthetic userdata. The first attempt exposed filesystem redirection to 32-bit PowerShell, where the host refused script execution. That installation was reconciled through the approved 64-bit shell with four schedules cleared, zero remaining schedules and history entries, and verified removal. The corrected installer resolves native PowerShell from its 32-bit NSIS stub and preserves the existing PowerShell execution policy.
- The installed extraction job completed in 151 ms and reported that its worker was reaped. The Win32 sampler recorded 565 launcher-tree samples across extraction and reminder operations, including 17 idle samples. Idle peak private memory was 71,950,336 bytes, workload peak private memory was 161,153,024 bytes, peak tree working set was 231,374,848 bytes, and minimum available physical memory was 702,767,104 bytes. The sampled workload stayed inside the 350 MB ceiling and above the 500 MB reserve. This sample covers the installed launcher tree and one synthetic document. Edge was verified separately during fixture seeding.
- The installed licence file matched the release manifest. The offline generator independently matched the tracked bytes against 59 SHA-512-pinned npm production archives, the 20-package reviewed Windows Cargo graph, and pinned Node.js, Rust runtime, NSIS and Preact texts. The frontend typecheck and production build succeeded using the existing local dependency cache and unchanged lockfile. The builder also checked the pinned Stage-1 model artifact.
- Builds `acceptance-v2-c` and `acceptance-v2-d` produced byte-identical installers and matching 159-entry file inventories on the same Windows host. The ordinary-user verification used an isolated NSIS installer with the same staged payload and scoped registration paths. Private artifacts and full receipts remain in the ignored primary-clone tree.
- The four affected portable HTTP and FX-15 cases passed on the existing private Linux test companion. Earlier attempts hit the POSIX custody guard on Windows and the Windows-mounted filesystem, then a missing SQL test dependency in the private snapshot. The older P10 power fixture also rejected those test contexts. Windows lifecycle evidence above comes from the current ordinary-user installed runner.

| Artifact | SHA-256 |
| --- | --- |
| Windows installer, 37,023,038 bytes | `2eb3d53dcf7559ec3f774171186b6859cd4ce30a11d7bf896756c5e5738956f7` |
| Scoped installer used for the run | `4a0025f1b9caaf8b041a3ace02791f2f01e6b2a4af742c7019228d34bdeaac69` |
| 159-entry SHA256SUMS inventory | `384b7ccafbf8286ba7eb0946177f045d51333bc4ebe2f29e754c5c0e3464de52` |
| [Installed licence bundle](../../THIRD_PARTY_LICENSES.txt), 488,262 bytes | `49692a76ee30be7a70fb60381f9aa0d3e5cfb62a99b4f527e65bfb7982e08352` |

## Independent adjudication

| Check | Evidence and disposition |
| --- | --- |
| FX-14 and TG02 | [EV-0502](2026-12-20-EV-0502-installed-windows-reminder-workflow.md) and this run cover awake closed-app delivery, generation replacement and restart. The [combined Windows session](../release/INSTALL_AND_VERIFY.md#5-combined-windows-acceptance-fx-14-tg02-e05-and-fx-32) collects Windows refusal, Do not disturb, closed-app offline history, physical sleep and installed wake recovery. Those observations are pending. |
| FX-28 and FX-29 | [EV-0500](2026-12-18-EV-0500-independent-audit-p9-p10-adjudication-and-main-integration.md) retains the bounded fixture and integrated recovery results. [EV-0501](2026-12-20-EV-0501-owner-transfer-windows-lifecycle-and-release-reproducibility.md) retains current-baseline upgrade, integrity and lifecycle evidence. Independent adjudication of the adopted AC and F families and applicable target gates is pending. |
| FX-30 and TG03-E05 | This run adds installed ordinary-user process-tree and worker-reap measurements. Prior cold/warm, target and R0 results remain at their recorded pins. |
| FX-31 and FX-32 | This checkpoint adds installed upstream licence texts, same-host reproducibility and native uninstall cleanup. Use EV-0501 for upgrade and recovery and the combined session for the remaining notification observations. Independent rights and release scope review remain applicable. |
| FX-33 | The [release runbook](../release/PRODUCTION_RELEASE_CHECKLIST.md) covers rollback and support. Independent readiness sign-off and A7 public distribution authority are pending. The installer is unsigned. |

Formal acceptance remains 9/11 packages (81.8%) and 25/33 original checks (75.8%). EV-0500's 6/7 internal bounded findings and supplemental ANE 9/9 remain at their recorded scopes.
