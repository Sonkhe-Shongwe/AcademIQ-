# EV-0386 | Bounded ANE tray transport and target candidate

Parent 17f0137fb3835012c4e83d8d5d6ad9b05e979aac. Existing ADR-024/035/050 source and no-effect authority only; no new Windows effects, no ADR-054 replay. Owner-local dirty/unpublished state unknown; untouched.

Implemented explicit bounded tray workspace profile and trusted intent dispatch (close main, reopen, exit), separate target journal, target presentation attempt limit retained at two. Added identity-bound sequenced mailbox with 16 transition/intent limits, exact receipt match, 2-second default deadline, bounded frames, resource admission and fail-closed behavior; no renderer or HTTP access. WinForms TrayMailbox composes TraySurface with the existing popup Presenter and Supervisor in optional explicit tray modes. Historical EV-0382 binary remains untouched; changed-source compile is required for new candidate. The source-level target window is a synthetic verification form, not production workspace integration.

Agent-executed Node v22.16.0: 8/8 tray transport unit cases, zero failures/skips/cancellations, 112.478161 ms; source and test reconstructed into isolated container with exact Git blob hashes. Connector V8: same 8/8 (not additive) plus 19/19 background cases passed, using synchronous assertion harness. JS syntax parsed for modified JS source and target; native entrypoint structural readback found all six expected binding markers after correcting an incomplete initial candidate tree readback. C# compiler unavailable, Windows mailbox and actual target not executed; actual filesystem mailbox exchange not yet tested. Git direct access failed DNS, so no live SQLite/HTTP execution here. The prepared 38-case gate (8 transport +19 background +11 affected HTTP cases) is unexecuted, as are changed-source compile and actual target. Runner source adapted from earlier bounded verified runner; not independently executed or syntax-validated in Python. An initial connector script syntax error during runner diagnostic enhancement caused no publication; corrected candidate. No actual effects, new dependencies, installation or CI.

Candidate pins:
- src/portable/core/ane_background_session.cjs: 08f9d003638583dc4abb2af86cf15ade78551ace
- src/portable/workspace/server.cjs: c05d99079f54acb65547353e7e749b8df483c4c0
- src/native/ane_presenter/Popup.cs: 0092124ff7c38358a172ba843330b00b879c8a69
- src/native/ane_presenter/Supervisor.cs: fcef9721b590c56328391760743ea784fb6e9fb5
- src/native/ane_presenter/TrayMailbox.cs: 0c1ff1bc4231f78b810347448aad157e442190ca
- src/portable/core/ane_tray_transport.cjs: 9d5359fc117cba5fe72ba4d1efec0f494dbee2b8
- src/portable/core/ane_tray_mailbox.cjs: 6fe3e52e52497d8b21ba98732edf13e8fbdea37b
- tests/portable/ane_tray_transport.test.cjs: 1b7df1199d15d1e5e28d1efc9ceaa87445095798
- research/probes/p4_ane_tray/prepare.ps1: 0e88efa1dad25bd64c4917b5b869b7764e8d23a8
- research/probes/p4_ane_tray/target.cjs: 38bf958610e0ac97161f62ecfc56a4c1c1bfe655
- research/probes/p4_ane_tray/run.py: 6ca33500a3cc5947766cce2ae4f76f2240d8eba3

ANE 7/9 (77.8%) unchanged; ANE-08 requires actual target and human tray observations; ANE-09 standard-user remains. Formal P4 2/5, 1/3; overall 13/33 and packages 4/11. See [target proposal](../implementation/P4_ANE_TRAY_TARGET_PROPOSAL_CURRENT.md). No new authority. Next obtain specific owner approval and run one bounded admitted candidate, with all preflight and evidence requirements. R0.
