# EV-0319 | Timing-corrected combined candidate with mandatory no-effect gate

Expected parent 0eb694f34681ef93a6f160d052df360f3bc974db, tree c52a0956a981bc045dbe7581f69544a7319e0b9d. Owner authorises the EV-0318 timing correction and one fresh bounded combined verification batch; first verify complete database sequence autonomously without Windows effects; preserve all safeguards, evidence, requirements and R0. ADR-041 admits the exact corrected isolated synthetic candidate and one fresh automated target batch only, gated by successful complete database-only verification before Windows compilation or display. No production data/binding, UAC/account/startup changes, native scheduling/replay, installation, dependencies, scope reduction, CI, release, A7 or phase advance. Preserve EV-0316/0317/0318 attempts; no replay.

Implemented new isolated candidate research/probes/p4_custom_desktop_timing; no original files overwritten. Shared database_flow.cjs used by database-only test and actual target. Fresh 60-second cancellation and five-second due triggers generated after fixture setup, real early-window assertion, monotonic bounded due wait (12 seconds, 1000 iterations maximum, clock discontinuity fences), fresh actual-clock occurrence/generation/trigger check before issue. No production clock or future-only resolver changes. Verified existing sequence retains closure, restart no replay and final cancellation, with explicit simulated closure only in no-effect test and exact owned Windows receipt in target. Allowlisted per-step failure stage. Windows helper unchanged; wrapper scope changes only to fresh path. No Windows effects or production mutation in this session.

Exact timing.cjs and timing.test.cjs executed in agent-local Node v22.16.0 with exact pinned core reminder_trigger.cjs blob 4091a6c969dbb337c6909ddeda1438bdd734c25d; Git hash-object matched all three. 9/9 TAP, zero fail/cancel/skip/todo, exit 0, 121.384233 ms. stdout SHA-256 235685775dd0fc78fd4675b6edec854bd0408a4071bcd24fcbef55388a9e8a7a; stderr e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855. Same 9 assertions also executed in connector V8 (overlap, not additive). New JavaScript modules syntax parsed in V8; revised Python runner and Windows wrapper source reviewed, not parser/runtime verified at revised bytes. Full pinned core unavailable to agent-local Node: Git DNS failed and public archive retrieval unavailable. Thus actual full database-only test is authored, not executed; no claim of its pass. Owner explicitly requested autonomous verification first; one owner-launched automated batch is necessary with currently available runtime, and enforces this order without manual intervention: 9 timing + prior 57 regression cases + 1 complete real-clock v16 database sequence with explicit simulated delivery and no Windows calls = 67 checks. Only exact 67 pass permits existing Windows Prepare/Display calls in same batch; fail fast, no retry. Database-only fixture is distinct from actual target fixture, same sequence. Prior 57/57 retained at earlier source, not counted again as new. No actual Windows compilation/rendering/settlement for this candidate yet. Combined resource estimates and prior limitations remain unchanged.

Pins:
- custom_session.cjs 26bc2c84fd0444ea921f730606148a9cfbeda639
- quiescence.test.cjs 3d56f51df847f0af9701e7e7bd5f1a28e32e4071
- custom_v16.test.cjs 85b6a061634ff80c70ac2ca99891c049603ea6b9
- receipt.cjs 72ee93c59ff0a323115c99dfe873e25c3ff1ebe8
- receipt.test.cjs fd2432b21f8fdb964962eb15bf96569ae58d6f63
- Popup.cs e0f971fe7a917e39b969632a1c627fc891ccb54b
- windows.ps1 db10e0c0e4bd09ddf1e38716454dd9f46c26671a
- timing.cjs 50e8595f4102feb08740989d248cdb290b3214df
- timing.test.cjs e36f53110963948e967248f2cfb3458322053d8c
- database_flow.cjs 336597bd000cb224f16004ce6ff861d0cf8357fc
- database_only.test.cjs c7a4ab7c018e59950568c7d5dd21a6656df7637f
- vertical.cjs ff76d6322ad92813b082bee4528cc3d53bf3450e
- run.py 4b51f7ed3861450899737ddc9b2360e7ebdedfd1

Core tree b078296970c47e950e962ead8ebaffb35e7e602c and request schema 7c2415a2995aa83f135e1a0078a704dffd41d91b unchanged. [Handoff](../implementation/P4_TIMING_CORRECTED_VERIFICATION_HANDOFF.md) exact fresh candidate only; no old attempt replay. Local unpublished work unknown. P4 2/5, 1/3; overall 13/33; packages 4/11; R0. FX-14/15 remain open. No new formal credit.
