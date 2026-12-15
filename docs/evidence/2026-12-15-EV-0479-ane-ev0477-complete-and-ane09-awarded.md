# EV-0479 | ADR-075 / EV-0477 ordinary-user ANE execution `COMPLETE` and ANE-09 awarded (`9/9 = 100.0%`)

## Summary

The owner executed the admitted **ADR-075** (`EV-0478`) no-build thin-parent acceptance batch (`commit 8b081dbb1a154e0b4e693a9f101ba6f178b7321a`, `research/probes/p4_ane_0475/run.ps1` blob `33d0dab0e7f83611ef9d05f9c417c75e6d6f8666`, `research/probes/p4_ane_0475/parent_wait.py` blob `dfde05eed05e71e23595d0971b228b0aa5a092ab`, unchanged EV-0467 target `c0a858e78390e21a9661e95404de30546ceb8d79`, prepared SHA-256 `dae9512da83672102494a122d1d84dc63993c01f4ea493a0ca3b4976adfb5527`) in a dedicated Administrator Windows PowerShell 5.1 window, and both launcher and target returned **`COMPLETE`**.

Antigravity independently inspected and verified all raw local receipts and artifacts in `.academiq-local/p4-ane-0475/.academiq-local/p4-ane-0434/` read-only without recompilation, replay, settings changes, or mutation of raw local custody.

- **ADR-075 disposition**: **fulfilled and consumed** (`noReplay: true`; all Windows target routes parked).
- **Supplemental ANE scorecard**: **ANE-09 earned** -> `8/9 (88.9%) -> 9/9 (100.0%, +11.1 percentage points)` at bounded synthetic ordinary-user Windows scope.
- **Formal P4 scorecard**: **unchanged** (`2/5` milestones verified [`P4-M01`, `P4-M02`], `1/3` formal checks [`FX-13/P4-C01`], overall `13/33` delivery checks, `4/11` packages closed) because formal `P4-M03..M05`, `FX-14/P4-C02`, `FX-15/P4-C03`, TG02 six experiment groups, and terminated-process native delivery obligations remain open under ADR-050 and `AGENTS.md`.

## Independent read-only receipt and pin verification

All checks ran read-only against `.academiq-local/p4-ane-0475/.academiq-local/p4-ane-0434/` on parent HEAD `ef72d2a8cd20bfbd8413cf94bf10179a72d25fec` (clean working tree, `ScopedLive = 0`, `recompiled = false`):

1. **Allowlisted terminal & public receipt equivalence**:
   - `public.receipt.json == terminal.receipt.json` (byte-identical, 563 bytes, SHA-256 `d2c347edee70f88fca76b352c0e3fb0fe77e00cb64e9d320d5566faee3d997d2`).
   - `windows-attempt/stop.request` is **absent**.
2. **Verifier checks**:
   - `verifyOuterReceipt({ nonce, target, outer, launcherExit: 0 })` (`research/probes/p4_ane_full_platform/outer_receipt.cjs`): **PASSED** -> `status = "COMPLETE"`.
   - `projectAttribution(outerAttr, outerRec)` (`research/probes/p4_ane_full_platform/attribution_report.cjs`): **PASSED** -> `firstViolation = null`, `snapshots = 674`, `listErrors = 0`, `identityErrors = 0`, `overflow = 0`, `finalTotal = 9`, `observedIdentities = 8` (`HOST_IMAGE = 1`, `OBSERVER_IMAGE = 1`, `CUSTODY_IMAGE = 2`, `JOURNAL_IMAGE = 2`, `PRESENTER_IMAGE = 2`; `SYSTEM_CONHOST_CANDIDATE = 0`, `SYSTEM_OPENCONSOLE_CANDIDATE = 0`, `UNKNOWN_IMAGE = 0`, `UNREADABLE_IMAGE = 0`; 1 short-lived `v16_custody_worker.exe --prepare-fixture` bootstrap exited between 100ms polls -> `8 + 1 = 9`).
3. **Artifact, binary, source & ACL custody**:
   - `5/5` verified binaries match `prepared.json` and `target.claim.json` (`host`/`node.exe` `ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c`, `observer`/`AcademIQ.Observer.exe` `ddeb0658659928d11cfb88dfcd4153953cf1ca33551813fdc79c5974d3d3c5c9`, `custody`/`v16_custody_worker.exe` `314b8b222f0ca1bd2a09ee3bdc8d2a1fce4dbd8f4ac760e077f1a98b3d224575`, `journal`/`ane_journal_worker.exe` `be5d3acae957153fb2a253d0059ba304c4bdd55dd6e10f2ecdea9811756592b3`, `presenter`/`AcademIQ.ANE.exe` `ce32911dfdf2ed145b4d46022e52c6d16fc036f8bb05e1ee56359d2b14babd1a`).
   - `125/125` staged target source blobs match `source.pins.json` at EV-0467 commit `c0a858e78390e21a9661e95404de30546ceb8d79`.
   - `10/10` prepared build/evidence receipts and `launch.ps1` Git blob match `prepared.json` (`dae9512da83672102494a122d1d84dc63993c01f4ea493a0ca3b4976adfb5527`).
   - `parent_wait.py` Git blob matches `dfde05eed05e71e23595d0971b228b0aa5a092ab` (`parentRuntime = "python312"`).
   - `presenter.binding.json` confirms `25,600` bytes, PE subsystem `2` (`WINDOWS_GUI`), SHA-256 `ce32911dfdf2ed145b4d46022e52c6d16fc036f8bb05e1ee56359d2b14babd1a`.
   - Protected ACLs confirmed (`AreAccessRulesProtected = True`) on both `.academiq-local/p4-ane-0475` and `.academiq-local/p4-ane-0475/.academiq-local/p4-ane-0434`.
   - Cross-file ordinary-user `nonce`, `hostPid`, presenter `pid`, and `outer.entry == parent.ready` bindings verified without exposing raw nonces or PIDs.
   - `tray-*/drive-1..4` and `tray-*/driven-1..4` confirm all `4` automated tray callbacks.
   - `7/7` prior EV-0470 receipt hashes referenced in `recovery.receipt.json` (`previousEvidenceHashes`) remain immutable and untouched.

## Verified ANE-09 predicate measurements

| Domain | Predicate / Metric | Verified Result | Threshold / Requirement |
| --- | --- | --- | --- |
| Terminal & No Replay | `status`, `issued`, `launcherExit`, `noReplay` | `COMPLETE`, `true`, `0`, `true` | Clean `0` exit; one-use authority consumed |
| Notification Lifecycle | `target.status`, `actions`, `popups` | `TARGET_COMPLETE`, `4`, `2` (`shows=2`, `closed=2`) | `4` callbacks, `2` distinct desktop popups |
| Integrity & Fences | `distinctOccurrences`, `mutationFenced`, `consentMuteVerified`, `explicitTrayExit`, `restartNoReplay`, `independentProcessSettlement` | All `true` | Durable journal/restart/no-duplicate/consent/settlement |
| Outer Job Supervision | `status`, `reason`, `hostExitObserved`, `hostExitCode`, `forced`, `assignedBeforeResume`, `limitedToken` | `OUTER_COMPLETE`, `NONE`, `true`, `0`, `false`, `true`, `true` | Ordinary-user limited token + suspend-before-resume assignment |
| Process Counts & Attribution | `totalProcesses`, `activeProcesses`, `limitTerminations`, `samples`, `firstViolation` | `9`, `0`, `0`, `674`, `null` | Exact `9` cumulative, `0` active, `<= 8` active, `0` conhost/unknown |
| Memory & Reserve (Outer) | `jobPeakBytes`, `externalPeakBytes`, `conservativeCombinedBytes`, `minimumReserveBytes` | `228,843,520`, `36,720,640`, `265,564,160`, `1,523,089,408` | Combined `<= 350,000,000` (`84.44 MB` headroom); reserve `>= 500,000,000` (`>1.02 GB` headroom) |
| External Memory Delta vs EV-0472 | `externalPeakBytes` reduction | `159,961,088 -> 36,720,640` (`-123,240,448` bytes / `-117.53 MiB`) | Thin Python parent + kernel-verified wrapper exit eliminated PowerShell `externalPeakBytes` |
| Kernel Wrapper Absence | `wrapperAbsence` (`verified`, `exitCode`, `handleSignaled`), `wrapperPrivateBytesBeforeTarget` | `true`, `0`, `true`, `76,492,800` | `OpenProcess(0x00101000)` + `GetProcessTimes` + `WaitForSingleObject == 0` + `GetExitCodeProcess == 0` |
| Thin Parent Gate | `parentGate` (`session`, `privateBytes`, `availableBytes`, `shellExecuteExitedBeforeReady`) | `2`, `15,118,336`, `2,153,922,560`, `true` | `privateBytes <= 150,000,000`, `availableBytes >= 1,500,000,000` |
| Inner Sampling & Supervisor | `target.receipt` (`samples`, `peakCombinedBytes`, `minimumReserveBytes`); `supervisor.receipt` (`samples`, `peakCombinedBytes`, `minimumReserveBytes`) | `32,382` samples (`224,002,048` / `1,523,171,328`); `158` samples (`252,473,856` / `1,523,257,344`) | All samples within ceiling and reserve |

## Allowlisted SHA-256 verification table (no raw nonces, PIDs, SIDs, or user paths)

| Artifact (`.academiq-local/p4-ane-0475/.academiq-local/p4-ane-0434/`) | SHA-256 |
| --- | --- |
| `public.receipt.json` (`== terminal.receipt.json`) | `d2c347edee70f88fca76b352c0e3fb0fe77e00cb64e9d320d5566faee3d997d2` |
| `prepared.json` | `dae9512da83672102494a122d1d84dc63993c01f4ea493a0ca3b4976adfb5527` |
| `recovery.receipt.json` | `5fd885e1ba6c9d5579fab23123bf5244a060d189829856f4135fc0e56ce75dff` |
| `parent.attached` | `6a92b25c53110f620c13b2c0c95b8f84c6bd252a9f4fb5bb9d5953f263effcdf` |
| `parent_wait.py` | `3777af72ed305e65608540388a5f212cc0434054b835ea2e4eabfaa122ad6957` |
| `windows-attempt/outer.claim` | `d8206dab6d090f7d986f55ebffcf55127e4abb031c9f64e426e06f163f3a56ef` |
| `windows-attempt/outer.entry` (`== windows-attempt/parent.ready`) | `84167a3dde58eff4a6284eeb967a79e481516fe2fc71adedb9c8a31c5242095b` |
| `windows-attempt/outer.ready.json` | `188b4b1fbf41ee4d58c6c881defe2978d8af99e8a769671d24b15ada6aae4a68` |
| `windows-attempt/outer.receipt.json` | `46c3a17a25726ca46bb83b7c47e3f4274b803d0cad23fab0ca557ca94f65df7e` |
| `windows-attempt/outer.attribution.json` | `5e675f7082d22c76c27d6a570af389d40acc6141218f93e3115a0cd5e1ec698e` |
| `windows-attempt/target.claim.json` | `f403bbc440ae00dcf1f0010ec5e100c1ec112dcb9ffedd2fbe5621b25f7da80c` |
| `windows-attempt/target.entry.json` | `22b8197fd55a5b8d4fed52543057784b543678e56c9f6fc9b34ddde2a6d7a4cb` |
| `windows-attempt/target.receipt.json` | `8dec74c3c31e213a78deb30a99ec2a8b1a8686682aff8d83f500f6a1a70d53cc` |
| `windows-attempt/presenter.binding.json` | `a06cf0e45d5964809614155da2033e35363172fad084c9fc6a4276694f9efb1d` |
| `windows-attempt/ready.json` | `dccbef90dbd73c90b9d431bdf6d0f83ced55f5658548ea1a727d7e1e0c828ea5` |
| `windows-attempt/supervisor.receipt.json` | `623b0114421513f52ea6bd59efb2e0b544360aac0a40e3a792c6ff9aa1a362e4` |

## Formal P4 closure gap (next after ANE 9/9)

Supplemental ANE (`9/9 = 100.0%`) is complete at bounded synthetic ordinary-user Windows scope. Per ADR-046, ADR-050, `docs/DEVELOPMENT_ROADMAP.md`, and `docs/implementation/A5_ACCEPTANCE_FIXTURES.json`, P5 cannot start until formal P4 closes cleanly. Formal P4 remains at `2/5` milestones (`P4-M01`, `P4-M02`), `1/3` formal checks (`FX-13/P4-C01`), overall `13/33` checks, `4/11` packages closed:

1. **`P4-M04` / `FX-15` (`P4-C03`)**: Portable fallback/management and ANE consent/mute/restart paths exist across EV-0294/0296/0298/0300 and EV-0479, but an integrated end-to-end **FX-15** verification proof covering revised-due/completed/withdrawn reconciliation + denied native permission + in-app fallback + native ID enumeration has not yet been consolidated/adjudicated. This can be advanced autonomously in bounded source/tests next.
2. **`P4-M03` / `FX-14` (`P4-C02`) & `TG02`**: Original `FX-14` specifies installed native closed-app (`terminated process`), offline, denied, sleep/resume, and retry observations, and `TG02` defines six technical experiment groups; ADR-050 retains these obligations as open pending either separate native/installed target authorization or an explicit owner ADR-050 acceptance disposition reconciling ANE `9/9` with `P4-M03`/`M05` closure boundaries before advancing to P5.
