# P4 | AcademIQ Notification Engine (ANE)

Adopted direction: ADR-050 / EV-0364. Primary in-app and app-owned desktop session notifications, optional platform integrations. This is a direction decision, not verified production functionality or approval to discard original acceptance.

## Product contract

- Core owns durable intent, generation and epoch checks, due/overdue timing, acknowledgement, cancellation and recovery; existing v16 controller and outbox remain authoritative.
- Trusted host owns exclusive delivery session, bounded resource admission and presentation lifecycle; no renderer/HTTP capability to invoke arbitrary platform effects. Distinguish issued, presented, closed, unknown and acknowledged. No automatic replay of unknown effects.
- Primary notification centre remains useful even without a display adapter. Use explicit user consent for app-owned popups and tray-running; respect in-app mute, quiet periods and desktop restrictions. Never use a custom popup to circumvent a user's notification preference. Show missed reminders after restart/resume without claiming historical delivery.
- Ordinary app use must be standard-user, offline and independent of machine-specific configuration, UAC, WSL, dev tools, hardcoded account/path or native SDK presence. Windows-first supported profile; other OS adapters are future options, not promised support.
- Closing the main window while a consenting tray session runs is not process exit. Fully terminated process cannot deliver by itself. Native scheduling or another OS-supported mechanism is optional integration; closed-process requirement stays outstanding pending an explicit acceptance disposition. No silent change to FX-14/15 or counts.

## Verified baseline (EV-0382)

| Capability | Decisive evidence | Remaining |
| --- | --- | --- |
| Durable intent, outbox, fallback and restart | EV-0298 FX-13, EV-0300 integrated browser | Original FX-14/15, broader finality |
| ANE policy and synthetic host | EV-0367 27/27 actual synthetic v16/HTTP | Persistent production preferences, tray consent and ordinary-user proof |
| Reusable presentation and transport | EV-0370 33/33 synthetic, EV-0371 10/10 actual harmless Node children; EV-0373 44/44 affected checks | General installed/production integration |
| Actual Windows desktop | [EV-0382](../evidence/2026-12-13-EV-0382-ane-reusable-desktop-verified.md): 44/44 reused, 18/18 readiness, same compiled 18432-byte binary, 2/2 actual owner-observed distinct popups, mutation fence, restart no replay, clean child/bridge exit | ANE-08 tray, ANE-09 ordinary-user, broader original acceptance |

EV-0382 sampled 125 resource observations: peak combined envelope 249954816 bytes (limit 350000000), minimum Windows reserve 528461824 bytes (limit 500000000). Conservative Linux envelope, elevated synthetic academic data, not general production or standard-user proof. No compilation or repeated application tests. Original Windows native fixture not passed; ANE path is application-owned.

## Active interfaces

- [Policy](../../src/portable/core/ane_session_host.cjs) and [durable session](../../src/portable/core/custom_delivery_session.cjs): existing v16 controller and private journal, consent/quiet/mute/visible-hidden-exited gating and generation/epoch fences.
- [Presentation lifecycle](../../src/portable/core/ane_presentation_host.cjs), [wire adapter](../../src/portable/core/ane_wire_presenter.cjs), [owned-process transport](../../src/portable/core/ane_owned_process_wire.cjs): identity-bound serial issuance, observation, settlement and no replay.
- [Workspace](../../src/portable/workspace/server.cjs): explicit synthetic and bounded actual target profiles, truthful delivery status. POSIX UID/mode/file custody remains Linux-only; do not bypass it for Windows production. Existing synthetic 32-attempt and actual trial two-attempt limits are not production decisions.
- [WinForms presenter](../../src/native/ane_presenter/Popup.cs), [Windows supervisor](../../src/native/ane_presenter/Supervisor.cs), [monotonic readiness](../../research/probes/p4_ane_startup_recovery/readiness.cjs): verified bounded target path. Readiness uses observed heartbeat progression rather than cross-OS wall-clock age. Do not weaken identity, resource or unknown-effect gates. No automatic native/custom double delivery.

- [Windows private journal candidate](../../src/native/p0_store/src/ane_private_journal.rs): EV-0399 existing native private root and SQLite guards, same portable journal schema, 7/7 actual portable SQLite checks; native compile and full host binding pending. Existing POSIX path not weakened.

- [Typed session](../../src/portable/core/ane_typed_session.cjs) and [SQLite reference ledger](../../src/portable/core/ane_sqlite_ledger.cjs): EV-0400 10/10 actual no-effect portable tests with unchanged presentation host/policy and synthetic controller/presenter. Explicit Linux-only typed v16 route and affected regressions verified EV-0402 (22/22); matching Rust methods remain source only; actual native transport and Windows-compatible v16 custody still required.

- [Journal channel](../../src/portable/core/ane_journal_channel.cjs): EV-0401 7/7 actual no-effect reference tests, identity/sequence/resource fences; matching native frame endpoint source only. Actual native transport and v16 custody remain open. [Affected v16 handoff](P4_ANE_TYPED_V16_HANDOFF.md) fulfilled and consumed EV-0402; no replay.

- [Owned journal process](../../src/portable/core/ane_journal_process.cjs): EV-0403 actual harmless Linux child transport 7/7, bounded frames, waits, error fences and observed exit. [Native stdio worker](../../src/native/p0_store/src/bin/ane_journal_worker.rs) source only; integrated channel/native IPC, executable identity and Windows v16 custody remain unverified. Synthetic engineering only.

- [Owned durable ledger](../../src/portable/core/ane_owned_journal_ledger.cjs): EV-0404 actual Linux child + file-backed SQLite + typed channel/host 7/7, including exclusive lease and lost-receipt recovery; synthetic controller/presenter. [Native v16 protected file primitives](../../src/native/p0_store/src/v16_private_files.rs) implemented using existing ACL and ordinary-owner guards. Native source only; preserve v16 controller/backup/activation semantics, bind remaining platform operations, verify native compile/ACL and full target. P0 schema v2 is not a substitute.

- [v16 platform custody scope](../../src/portable/core/v16_platform_custody.cjs): EV-0405 10/10 actual isolated real-file/synthetic driver tests; activation, backup, restore, custody, SQLite and guards source-connected to an explicit trusted synthetic profile. Original POSIX guards retained for unscoped paths. Actual Windows driver, affected v16 regression and integrated host remain required. No target or production admission.

- [v16 custody driver](../../src/portable/core/v16_driver.cjs): EV-0406 6/6 synthetic endpoint contract tests, native fixed-root worker and explicit platform application host source-connected. Native compilation/ACL/resource and target effects unverified; EV-0407 explicit platform 4/4 and 31 affected checks passed; [recovery handoff](P4_V16_PLATFORM_VERIFICATION_HANDOFF.md) fulfilled and consumed EV-0412, 152/152 (45 retained +107 new). Windows directory synchronization is custody recheck, not POSIX fsync or a power-loss guarantee.

- [Windows platform factory](../../src/portable/core/ane_windows_platform.cjs) and [worker lifecycle](../../src/portable/core/ane_platform_session.cjs): EV-0413 bounded win32 tray route, fixed fixture bootstrap and existing v16 sealed initialization source-connected; 7/7 local mock-receipt lifecycle tests. Independent runtime/token/executable/resource admission, changed host regression and actual native compilation/full target remain required.

- [Shared acceptance scenario](../../research/probes/p4_ane_full_platform/scenario.cjs): EV-0414 actual local loopback HTTP 4/4 with simulated host/tray; same platform/background composition exposed through Linux-only no-effect fixture, fifth actual v16/HTTP/journal case verified EV-0415. [Affected host regression](P4_FULL_PLATFORM_REGRESSION_HANDOFF.md) COMPLETE 31/31, nine suites, consumed. Native admission/build/target harness pending.

- [Owned child startup gate](../../src/portable/core/ane_journal_process.cjs): EV-0416 12/12 actual local child-process tests, nonce-bound startup frame before native storage open, exact PID callback and re-admission before/after RPC. Native factory and binary source connected; independent Windows token/image/resource observer, targeted affected regression and native compile/full target remain pending.

## Next delivery sequence

1. ANE-07 earned. Reuse EV-0382 and original 44 affected checks at unchanged pins; no repeat compilation or consumed handoff.
2. ANE-08 earned: [EV-0395](../evidence/2026-12-13-EV-0395-ane-automatic-tray-verified.md), actual elevated synthetic automatic TARGET_COMPLETE, two distinct popups, four callbacks, explicit exit/restart, 61 retained/new tests, 124 resource samples; prior human observations and historical UNKNOWN preserved. No replay. Hidden window is not process exit.
3. ANE-09: [EV-0398 standard-user Windows-only fixture](../evidence/2026-12-13-EV-0398-ane-standard-user-presenter-verified.md) COMPLETE; actual limited medium tokens, presentation and lifecycle proved, ADR-058 consumed. No replay. EV-0399 adds native journal custody source and 7/7 portable SQLite checks; EV-0400 typed lifecycle 10/10 portable, matching native typed methods and explicit v16 source route. EV-0402 actual affected v16/HTTP regression passed 22/22. EV-0403 actual owned Linux child transport 7/7 and native worker source; EV-0404 integrated Linux durable worker 7/7 and native v16 file primitives source; EV-0405 v16 platform scope 10/10, six core modules source-connected syntax only; EV-0406 native driver/worker and explicit platform host source-connected, 6/6 actual client contract tests; EV-0407 35/35 named checks passed including new scoped host, custody file pass/count STOP; corrected 152-check inventory; EV-0412 affected portable regression COMPLETE 152/152 (45 retained,107 new), corrected fixture diagnosis confirmed and interruption reconciled. EV-0413 bounded Windows platform tray host and native bootstrap source-connected, 7/7 isolated lifecycle tests. EV-0414 shared acceptance scenario 4/4 simulated-host loopback HTTP, EV-0415 actual portable platform background case and affected host regression COMPLETE 31/31. EV-0416 exact child PID/startup gate 12/12 local child tests and native binary source connected. Independent Windows observer, affected transport/host regression, native compile/ACL/resource and full target remain unverified. Administrator PowerShell engineering entrypoint preserved.
4. Map evidence to original M03–M05 and FX-14/15. Fully terminated-process delivery remains open until explicitly resolved. Formal P4 2/5, 1/3; no P5/A7/release. [Accountability](P4_ANE_ACCOUNTABILITY_CURRENT.md) tracks 8/9, not formal acceptance.

## Evidence and authority

ADR-050 primary direction; ADR-049 parked (EV-0365 reconciled no effects), ADR-051/052/053 consumed by failed attempts, ADR-054 fulfilled and consumed. [Historical target summary](P4_ANE_TARGET_PROPOSAL_CURRENT.md), [consumed successful handoff](P4_ANE_STARTUP_RECOVERY_HANDOFF.md), [parked SDK route](P4_SDK_DEVELOPMENT_HANDOFF.md). Earlier failed compile, hash and startup attempts, EV-0324 DELIVERY_UNKNOWN and EV-0307 attribution conflict preserved in [evidence register](../evidence/README.md). [Exact pre-maintenance architecture](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/5dfa57298f9262daae5ebdb112ee751a82ef3178/docs/implementation/P4_ANE_ARCHITECTURE_CURRENT.md) retains complete chronology. No new actual target effects, production binding, dependencies, installation or system changes under this document. Live state controls routing. R0.
