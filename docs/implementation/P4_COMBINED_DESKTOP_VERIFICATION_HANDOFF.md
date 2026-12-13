# EV-0316 | Single combined desktop verification (ADR-040)

PREPARED, not executed. Expected parent 3555fec9b5db20cd670e2b7bba40deab17c9287c; exact containing revision supplied by agent. One bounded batch admitted, no old attempt replay. Administrator Windows PowerShell in primary clone. Verify live state still admits exact candidate before executing. Fetch without merge/checkout, use fresh Git-ignored .academiq-local/p4-custom-0316 only. Check all parent paths for reparse points; create root with protected ACL allowing current SID, SYSTEM, Administrators only; no global changes. Archive only src/portable/core, docs/implementation/A5_REQUEST_SCHEMAS.json and research/probes/p4_custom_desktop from exact containing revision. Extract into protected root. Validate run.py and windows.ps1 and Popup.cs blob pins; parse PowerShell before launch. Convert archive, runner and existing Windows PowerShell executable paths with wslpath through existing Ubuntu-24.04 non-root WSL. Verify Microsoft signature on existing Windows PowerShell. Invoke python3 -S -B with runner, archive, revision, Linux-form Windows PowerShell executable path. No installation, execution policy change, startup or native task/toast.

- custom_session.cjs: 26bc2c84fd0444ea921f730606148a9cfbeda639
- quiescence.test.cjs: 3d56f51df847f0af9701e7e7bd5f1a28e32e4071
- custom_v16.test.cjs: 85b6a061634ff80c70ac2ca99891c049603ea6b9
- receipt.cjs: 72ee93c59ff0a323115c99dfe873e25c3ff1ebe8
- receipt.test.cjs: fd2432b21f8fdb964962eb15bf96569ae58d6f63
- Popup.cs: e0f971fe7a917e39b969632a1c627fc891ccb54b
- windows.ps1: f1b1d1045bb604f19883d8b7d914e844df5d1314
- vertical.cjs: 4ab472976835d871801ea634717d66392e7b695d
- run.py: 05c6fec25d5cf3b526d92719fb7d73755ebe6567

Runner verifies core tree/schema and all blobs, private WSL workspace and exact earlier runtime. Runs 29 receipt, 16 journal and 12 actual v16 cases, fail fast. If pass, checks existing WSL interop and Windows source, compiler and reference rights/identity/availability, host reserve, private ACL and interactive admin context. One Windows helper only after durable actual synthetic due-rule issue. Main hidden, popup automatically displayed about eight seconds, automatic Dismiss/restore/menu exit, process/receipt verification and journal reopen. No clicking required. Watch screen if available; only one human observation question after success (yes if exactly one popup was seen with readable text and Dismiss visible, no if not, unknown if unsure; do not infer perception from programmatic receipt). Return final JSON and observation, no raw logs/paths. On STOP preserve both private attempts and return exact allowlisted reason, no retry or install. If user misses popup, retain unknown; no repeat solely for observation.

Limits: existing 350 MB / 500 MB sampled partial resource estimate and reserves, Windows owned process watchdog, WSL deadlines. No production/native/ordinary-user acceptance, no assurance after complete app termination, no full accessibility or shell-icon absence proof. No production data. User's approved one Windows execution remains unconsumed until launched; if interruption, reconcile first.
