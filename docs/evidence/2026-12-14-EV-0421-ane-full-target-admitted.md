# EV-0421 | ADR-059 full ANE target admitted

Verified exact owner-approved candidate `3f8cf27016478f8bb45d83fb73a6d99c8d0fb12e`, tree `28abc305ca2ee9c36ff2d9a878ed511413e141dc`. No recorded interrupted operation; owner-local state inaccessible. Explicit owner wording:

> I authorise the single bounded EV-0420 offline build and ordinary-user Windows verification batch at commit 3f8cf27016478f8bb45d83fb73a6d99c8d0fb12e, including the proposed build-only 1 GB job ceiling, 500 MB reserve and 900-second Rust compilation limit, subject to all existing safeguards and acceptance requirements. Proceed.

ADR-059 / EV-0421: Owner expressly authorises one bounded EV-0420 offline build and ordinary-user Windows synthetic verification at exact candidate 3f8cf27016478f8bb45d83fb73a6d99c8d0fb12e (tree 28abc305ca2ee9c36ff2d9a878ed511413e141dc). Existing protected primary clone and private WSL companion; 68 affected no-effect checks, retained review/lock/cache/rights and exact Node/presenter pins; signed inbox C# observer build and locked offline one-job Rust build of only two workers. Build-only job committed-memory ceiling 1000000000 bytes, reserve >=500000000, 900-second Rust cap, active limit 16; all candidate stage deadlines retained. Single ordinary-user Explorer launch after genuine PREPARED receipt and revalidation, existing 350000000-byte combined target limit, 500000000 reserve, 95/115-second bounds, two synthetic popups, four owned callbacks, consent/mutation fence, durable restart/no replay, independently settled processes, paired receipts and actual launcher exit. No new dependency acquisition, installation, settings/UAC/account/startup/task/service changes, production data, global input, CI, paid services, P5, A7 or release. Original FX-14/15, fully terminated-process, formal P4/TG/AC/F and rights obligations retained. R0. PREPARED for one owner invocation, not ISSUED; STOP/UNKNOWN reconcile before further action, no automatic replay.

Nine exact source pins matched:
- `OuterJob.cs`: `8eff8e04216664b6fddf37e7329c5ccda6e21c32`
- `ProcessObserver.cs`: `6d8a4f952451c6bff991018242019a50fa8b8b1a`
- `build_and_launch.ps1`: `7b965a2402edb291e50e2ab1d1cd32a4765fe156`
- `build_batch.py`: `03747b35439dee63f25314dcf9aa94462ed6d17e`
- `build_job.py`: `f3360ed8294424f992fa98ac39ffb8c4edac7d76`
- `launch_observed.ps1`: `59a6b69eacf972725cdd362372c32a86e42b90d6`
- `observed_target.cjs`: `e45d48f61aaaeee3e8e1557a451cda2e5bcaa48a`
- `regress_affected.py`: `1ececb2c29cb9937b56deac6abe39469e67006d6`
- `windows_observer.cjs`: `d7a7e0a70106301e6e20b7e3fd1442f07c41918e`

Approval-only checkpoint; no source changes or new execution evidence. Prior EV-0420 evidence retained. PREPARED, not ISSUED. [Pinned handoff](../implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md). ANE 8/9, P4 2/5,1/3, overall 13/33,4/11 unchanged. R0.
