# EV-0426 | ADR-061 full ANE batch admitted

Exact owner-approved candidate `be59de854a1a77c6a8c163016a66ccf5448a9e29`, tree `f13963bda70a0810cda458ced75f7b8738a6b387`; verified current parent `62404ff3b3f3fae402ec184f933556f57e135718`. EV-0425 actual owner-returned Windows preflight PASS retained. Prior ADR-059/060 consumed. Explicit owner wording:

> I authorise one full EV-0424 offline build and ordinary-user Windows verification batch at commit be59de854a1a77c6a8c163016a66ccf5448a9e29 following the successful EV-0425 preflight, under unchanged ADR-059 safeguards, resource limits and acceptance requirements. Proceed.

ADR-061 / EV-0426: Owner explicitly authorises one full EV-0424 offline build and ordinary-user Windows verification batch at exact candidate be59de854a1a77c6a8c163016a66ccf5448a9e29 (tree f13963bda70a0810cda458ced75f7b8738a6b387), following EV-0425 PREFLIGHT_PASS, under unchanged ADR-059 safeguards, resource limits and acceptance requirements. ADR-059/060 consumed by earlier preflight STOPs; no replay. Exact private custody, lock/review/cache/runtime checks, 68 affected WSL assertions, signed inbox C# and locked offline Rust two-worker build, build-only 1000000000-byte job cap, 500000000 reserve, 900-second Rust limit, all other stage limits retained. One ordinary-user synthetic Explorer target only after genuine PREPARED receipt, 350000000 combined cap, 500000000 reserve, 95/115-second bounds, two popups/four owned callbacks, consent/mutation/restart, exact process settlement and paired receipts. No acquisition/install/settings/global changes/CI/production/P5/A7/release, R0. PREPARED not ISSUED; STOP/UNKNOWN reconcile, no retry. Original FX-14/15 and formal obligations retained.

Nine source pins matched both candidate and current tree:
- `build_and_launch.ps1`: `e5157d67634b9f9dfe99748d5ffbe341ad9c9978`
- `launch_observed.ps1`: `88a18a682d46b6e735d1d94fdbac4491d7bd045d`
- `build_batch.py`: `eb484017fd194e5eda7901a767973fd473099a28`
- `build_job.py`: `f3360ed8294424f992fa98ac39ffb8c4edac7d76`
- `regress_affected.py`: `1ececb2c29cb9937b56deac6abe39469e67006d6`
- `OuterJob.cs`: `8eff8e04216664b6fddf37e7329c5ccda6e21c32`
- `ProcessObserver.cs`: `6d8a4f952451c6bff991018242019a50fa8b8b1a`
- `observed_target.cjs`: `e45d48f61aaaeee3e8e1557a451cda2e5bcaa48a`
- `windows_observer.cjs`: `d7a7e0a70106301e6e20b7e3fd1442f07c41918e`

No source changes, compilation, local execution or new acceptance credit. Current local state inaccessible. PREPARED not ISSUED. [Owner command](../implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md). ANE 8/9, P4 2/5 and 1/3, overall 13/33 and 4/11 unchanged. R0.
