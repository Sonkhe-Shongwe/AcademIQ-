# EV-0385 | ANE background host and Windows tray surface source

Parent 337d8101c6c56401a302bc24d20800faf6b5b6f9. Existing ADR-024/035/050 source and synthetic no-effect authority; no new target effects, no ADR-054 replay. Owner-local dirty/unpublished state unknown; connector does not touch local clone.

Added explicit trusted synthetic background workspace profile on the existing v16 presentation journal path, with independent consent, hide/reopen, unchanged controller mutation fence, projected reminder delivery status, and explicit exit that closes the HTTP host after journal settlement. Added trusted interruption of faulted background session; repeated interruption does not close the journal twice. Existing default profiles and actual bounded desktop presenter are not activated or replaced. Added replaceable WinForms TraySurface source with separate main-window-close, reopen and explicit exit requests; no automatic startup, registration or settings changes. The class is not yet bound to an actual desktop host/transport, compiled or executed. NotifyIcon visibility is not human-observed tray proof. Full process termination cannot deliver.

Verification:
- Agent-executed Node v22.16.0, exact reconstructed files matching Git blob hashes: background suite 19/19 PASS, 0 fail/skip/cancel, 77.391777 ms. Existing host/policy pins 515741ad38f41ee33c386a91135a4d630b62c70c and 1246dfc9d16745bf56a196702ab4068b75b1c4ed.
- Connector V8 synchronous harness, exact same background 19 plus 20 session and 13 presentation cases, 52/52 total, overlapping 19 Node results not additive. Additional 3/3 trusted server function wiring cases in V8 with stubbed filesystem, journal and HTTP boundaries: default-off closure, hidden/reopen with projection and mutation fence, unresolved effect blocked exit and interruption. No live database/HTTP from these stubs.
- Four changed JS files parsed. Three new actual v16 SQLite/HTTP integration cases authored but not executed: complete checkout unavailable (Git DNS/archive retrieval failed); C# compiler not available. Native adapter uncompiled, actual target and general regression not claimed. Prior EV-0382/0384 retained at exact scopes.
- Exact candidate Git blobs:
- src/portable/core/ane_background_session.cjs: 5e90428db39782bf73084fd1b88e402587af4ec8
- src/portable/workspace/server.cjs: c58595b642fb65d35dc54fd2ee4ac59b76ff3acd
- tests/portable/ane_background_session.test.cjs: 3ea62c8bc7b811c9453232b7f7d2132cfed5ee2f
- tests/portable/ane_background_workspace_http.test.cjs: 25c77e35e6cd7f395e1c64b8071a9a31d5ed506f
- src/native/ane_presenter/TraySurface.cs: 114bdbb007d7629bbdf59f14de42273520a98c4c

ANE 7/9 (77.8%) unchanged; ANE-08 requires actual consenting tray target evidence. P4 2/5 milestones, 1/3 checks; overall 13/33, 4/11 packages. Next: complete bounded tray host/transport binding and combine actual v16 HTTP test execution with a single applicable fresh target admission, using existing private companion/verified presentation primitives. No replay, SDK, new dependencies, installation, settings/startup changes, CI, production data, P5, A7 or release. R0.
