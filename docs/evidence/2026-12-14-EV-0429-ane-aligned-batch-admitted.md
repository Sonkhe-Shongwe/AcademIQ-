# EV-0429 | ADR-062 page-aligned ANE batch admitted

Exact owner-approved candidate `a6f3384bc0fdf83480a4068b3efd3537de94386a`, tree `4595cecef211d4c465b89905228ba4ce563414e5`. Actual EV-0428 owner-returned empty-job readback retained, prior ADR-059/060/061 consumed. Explicit owner wording:

> I authorise one corrected EV-0428 offline build and ordinary-user Windows verification batch at commit a6f3384bc0fdf83480a4068b3efd3537de94386a under unchanged ADR-059 safeguards and acceptance requirements, including the conservative page-aligned resource ceilings. Proceed.

ADR-062 / EV-0429: Owner explicitly authorises one corrected EV-0428 offline build and ordinary-user Windows verification batch at exact candidate a6f3384bc0fdf83480a4068b3efd3537de94386a (tree 4595cecef211d4c465b89905228ba4ce563414e5) under unchanged ADR-059 safeguards and acceptance requirements, including conservative page-aligned resource ceilings. ADR-059/060/061 consumed; preserve prior p4-ane-0419 attempt. New protected .academiq-local/p4-ane-0428 and private WSL qa/ane-0428. Exact source, custody, lock/review/cache/runtime checks, 68 affected WSL assertions, signed inbox C# and locked offline Rust two-worker build. Build-only job upper bound 1000000000 bytes, floor to system page (999997440 on observed 4096-byte pages), exact readback, active limit 16, reserve >=500000000, Rust <=900 seconds; remaining stage bounds retained. One ordinary-user synthetic Explorer target only after genuine PREPARED receipt, unchanged 350000000 combined upper bound, page-floor residual job cap, reserve >=500000000, 95/115-second bounds, two popups/four callbacks, consent/mutation/restart, exact process settlement and paired receipts. No acquisition/install/settings/global changes/CI/production/P5/A7/release, R0. PREPARED not ISSUED; STOP/UNKNOWN reconcile, no retry. Original FX-14/15 and formal obligations retained.

Ten source pins matched:
- `build_job.py`: `b3dce6ad58f5289393d25ca3aa1d83cef6b1d1e0`
- `OuterJob.cs`: `47eba21aca93ca66cebbc4925b7851ee1afdb29e`
- `build_batch.py`: `cdaf352de5316504a0a86235965059da05596077`
- `build_and_launch.ps1`: `5043b795a5a2dff371c7c855d689f880101d90bd`
- `launch_observed.ps1`: `a96e9f9ba328ee512fdefd284085512f637cc9aa`
- `target_entry.cjs`: `1c20e6d46e372a4062deb1f22f05f045d16f8546`
- `regress_affected.py`: `1c61a02b8095fa1d760c589b9b7d8a038b3e973d`
- `ProcessObserver.cs`: `6d8a4f952451c6bff991018242019a50fa8b8b1a`
- `observed_target.cjs`: `e45d48f61aaaeee3e8e1557a451cda2e5bcaa48a`
- `windows_observer.cjs`: `d7a7e0a70106301e6e20b7e3fd1442f07c41918e`

No source changes, compilation, local execution or new acceptance credit. Current local state inaccessible. PREPARED not ISSUED. [Owner command](../implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md). ANE 8/9, P4 2/5 and 1/3, overall 13/33 and 4/11 unchanged. R0.
