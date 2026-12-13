# EV-0319 | Timing corrected combined verification (ADR-041, consumed)

**Do not execute again.** [EV-0320](../evidence/2026-12-13-EV-0320-p4-combined-desktop-verification-complete.md) records 67/67, combined programmatic COMPLETE, owner observation yes and exit 0. Original instructions below retained for history only.

PREPARED, not executed. Expected parent 0eb694f34681ef93a6f160d052df360f3bc974db. Exact containing revision supplied by agent. One fresh owner-launched automated batch only, no manual test interactions. All prior EV-0316/0317/0318 artifacts and receipts retained. Use Administrator PowerShell primary clone, fetch without checkout or merge, verify exact live containing revision, fresh Git-ignored .academiq-local/p4-custom-0319; no reparse paths, protected ACL current SID/SYSTEM/Administrators. Archive only src/portable/core, docs/implementation/A5_REQUEST_SCHEMAS.json and research/probes/p4_custom_desktop_timing. Validate run.py/windows.ps1/Popup.cs pins and parse wrapper; validate Microsoft signature of existing Windows PowerShell. Direct WSL --exec wslpath conversions with reverse roundtrip and file existence checks; no default shell path handling. Use a single enclosing script block terminating on preflight errors. Private existing Ubuntu-24.04 non-root WSL and pinned Node toolchain, fresh qa/custom-0319; no new install/settings. Invoke exact runner python3 -S -B with archive path, containing revision and Linux-form Windows PowerShell path. Runner verifies all exact pins and private roots. Prior marker or path conflict stops. No retries after any STOP.

- custom_session.cjs: 26bc2c84fd0444ea921f730606148a9cfbeda639
- quiescence.test.cjs: 3d56f51df847f0af9701e7e7bd5f1a28e32e4071
- custom_v16.test.cjs: 85b6a061634ff80c70ac2ca99891c049603ea6b9
- receipt.cjs: 72ee93c59ff0a323115c99dfe873e25c3ff1ebe8
- receipt.test.cjs: fd2432b21f8fdb964962eb15bf96569ae58d6f63
- Popup.cs: e0f971fe7a917e39b969632a1c627fc891ccb54b
- windows.ps1: db10e0c0e4bd09ddf1e38716454dd9f46c26671a
- timing.cjs: 50e8595f4102feb08740989d248cdb290b3214df
- timing.test.cjs: e36f53110963948e967248f2cfb3458322053d8c
- database_flow.cjs: 336597bd000cb224f16004ce6ff861d0cf8357fc
- database_only.test.cjs: c7a4ab7c018e59950568c7d5dd21a6656df7637f
- vertical.cjs: ff76d6322ad92813b082bee4528cc3d53bf3450e
- run.py: 4b51f7ed3861450899737ddc9b2360e7ebdedfd1

Execution order: nine timing tests, 29 receipt tests, 16 journal settlement tests, 12 actual v16 regression cases, one actual complete real-clock v16 database-only test (simulated delivery, no Windows calls). If any fail, no Windows Prepare or Display. If all 67 pass, only then the single combined Windows helper invocation with the same shared database sequence on a separate disposable fixture. Automatic dismissal/restore/exit. Same existing watchdogs and resource checks; no manual tray interactions. On full completion one optional observation yes/no/unknown, separate from programmatic evidence. Send final allowlisted JSON/exit and observation only. On failure preserve everything, no automatic retry. Full database-only gate not yet executed; local agent runtime could not obtain full pinned source. No production/native acceptance, no proof after complete process termination, no full accessibility or shell icon absence proof. No further effects without applicable authority.
