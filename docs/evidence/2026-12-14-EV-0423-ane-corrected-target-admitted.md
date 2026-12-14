# EV-0423 | ADR-060 corrected ANE target admitted

Exact owner-approved candidate `afb1333ef0e6440cf4a0230f8990067a1dc5f4fe`, tree `8c33ae315ce1b1f19f1976ba579ae05eb17badcb`; prior ADR-059 consumed by EV-0422 STOP before build/target. Explicit owner wording:

> I authorise one corrected EV-0422 verification attempt at commit afb1333ef0e6440cf4a0230f8990067a1dc5f4fe under the unchanged ADR-059 safeguards, resource limits and acceptance requirements. Proceed.

ADR-060 / EV-0423: Owner explicitly authorises one corrected EV-0422 verification attempt at exact candidate afb1333ef0e6440cf4a0230f8990067a1dc5f4fe (tree 8c33ae315ce1b1f19f1976ba579ae05eb17badcb), under unchanged ADR-059 safeguards, resource limits and acceptance requirements. Prior ADR-059 consumed by preflight STOP, no replay; absent attempt/claim flags retained. Scalar path self-check before creation; exact private custody, lock/review/cache/runtime checks, 68 affected WSL assertions, signed inbox C# and locked offline Rust two-worker build, build-only 1000000000-byte job cap, 500000000 reserve, 900-second Rust limit, all other limits retained. One ordinary-user synthetic Explorer target only after genuine PREPARED receipt, 350000000 combined cap, 500000000 reserve, 95/115-second bounds, two popups/four owned callbacks, consent/mutation/restart, exact process settlement and paired receipts. No acquisition/install/settings/global changes/CI/production/P5/A7/release, R0. PREPARED not ISSUED; STOP/UNKNOWN reconcile, no retry. Original FX-14/15 and formal obligations retained.

Nine source pins matched:
- `build_and_launch.ps1`: `fd1e88cd97cf3429af1968df09b8eac65919fd30`
- `launch_observed.ps1`: `88a18a682d46b6e735d1d94fdbac4491d7bd045d`
- `build_batch.py`: `812b074b0cc2d5d74241f154f9e4f681c55910ce`
- `build_job.py`: `f3360ed8294424f992fa98ac39ffb8c4edac7d76`
- `regress_affected.py`: `1ececb2c29cb9937b56deac6abe39469e67006d6`
- `OuterJob.cs`: `8eff8e04216664b6fddf37e7329c5ccda6e21c32`
- `ProcessObserver.cs`: `6d8a4f952451c6bff991018242019a50fa8b8b1a`
- `observed_target.cjs`: `e45d48f61aaaeee3e8e1557a451cda2e5bcaa48a`
- `windows_observer.cjs`: `d7a7e0a70106301e6e20b7e3fd1442f07c41918e`

No source changes, compilation, local execution or new acceptance credit. Current local state inaccessible. PREPARED not ISSUED. [Owner command](../implementation/P4_ANE_FULL_TARGET_BUILD_CURRENT.md). ANE 8/9, P4 2/5 and 1/3, overall 13/33 and 4/11 unchanged. R0.
