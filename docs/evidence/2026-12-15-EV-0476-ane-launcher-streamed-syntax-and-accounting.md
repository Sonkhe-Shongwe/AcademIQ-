# EV-0476 | Fix `CreateProcessW` command-line limit and verify accounting equivalence

Independent review of EV-0475 (`8577519aed8c86d589504b84515bbb9d749397f3`) identified a blocking launcher defect in `research/probes/p4_ane_0475/run.ps1`: Base64-encoding the 44,709-byte `research/probes/p4_ane_0475/parent_wait.py` (git blob `3ad5c6670d1938979d2d6be11b71dff441d688d5`) produced a `59,612`-character command-line argument, exceeding Windows `CreateProcessW`'s `32,767`-character maximum.

EV-0476 fixes `research/probes/p4_ane_0475/run.ps1` (new git blob `31bbe559ede9990f0a7fe347e4e2ba0cbe3c1bc4`), retains `parent_wait.py` (`3ad5c6670d1938979d2d6be11b71dff441d688d5`), all 5 verified binaries, and all 125 target sources / 75 `src/native` entries at `c0a858e78390e21a9661e95404de30546ceb8d79` unchanged, and verifies the corrected invocation and resource-accounting equivalence under Windows without issuing the notification target.

## Launcher correction (`run.ps1`)

1. **Streamed stdin syntax validation (`TestPythonSyntax`)**: Spawns `$python` via `Diagnostics.ProcessStartInfo` with fixed short arguments (`-E -s -B -c "import ast,sys;ast.parse(sys.stdin.buffer.read().decode('utf-8'))"`), writes UTF-8 bytes of `$parentWaitText` directly to `StandardInput.BaseStream`, flushes/closes stdin, reads stdout/stderr asynchronously, and requires `ExitCode -eq 0` with empty stdout and stderr within `10000` ms (`RECOVERY_PARENT_SYNTAX`), terminating/disposing the child in `finally` on timeout.
2. **Streaming SHA-256 and Git blob SHA-1**: Replaces `Get-FileHash` and whole-file `[IO.File]::ReadAllBytes` in `Hash` and `Blob` with streaming 64 KiB `.NET` `FileStream` hashing.
3. **Stage-1 wrapper resource accounting (`WRAPPER_RESOURCE` & `wrapperGate`)**: After staging and `[GC]::Collect()`, checks `$wrapperBefore <= 150000000` (`WRAPPER_RESOURCE`), records `wrapperPrivateBytesBeforeTarget` in `recovery.receipt.json`, and attaches `wrapperGate = {beforeBytes, afterBytes}` to the emitted terminal JSON.

## Resource-accounting equivalence

- **Structural parity with ADR-072 / ADR-073**: Stage 1 (`run.ps1`) performs staging/recovery verification and waits for Stage 2's JSON; Stage 2 (`parent_wait.py`) performs 100% of `launch.ps1`'s preflight, ACL/PE/hash verification, claim creation, Explorer `ShellExecute`, helper wait, and receipt reconciliation (zero work shifted out of Stage 2).
- **`ShellExecute` one-shot command bound**: `build_shellexecute_script` encodes only `exe`, `arg`, and `work_dir` (UTF-16LE `-EncodedCommand` `< 4,096` chars, `<< 32,767`) and `powershell.exe` exits completely (`returncode == 0`) before `parent.ready` is written (zero processes / zero bytes during `JOB_SETUP`/`HOST_CREATE`/`HOST_ASSIGN`/`HOST_OBSERVE`).
- **Measured Windows read-only memory footprints**:
  - `parent_wait.py` real read-only preflight against `.academiq-local/p4-ane-0470/.academiq-local/p4-ane-0434/` (ACL, 10 receipts, 5 binaries, PE32+ check, 125 target sources): `PrivateUsage = 12,861,440` bytes (`12.27 MiB`) before and after `gc.collect()`.
  - Waiting Stage-1 PowerShell 5.1 wrapper using streaming `.NET` SHA-256/SHA-1 after full preflight + `[GC]::Collect()`: `PrivateMemorySize64 = 74,776,576` before GC / `74,784,768` bytes (`71.32 MiB`) after GC.
  - `OuterJob.cs` aggregate accounting (`jobPeakBytes + externalPeakBytes <= 350,000,000`): `parent_wait.py` (`~12.86 MB`) + `AcademIQ.Observer.exe` (`~20–25 MB`) keeps `externalPeakBytes` ~`33–38 MB` (vs EV-0472's `159,961,088` bytes). Even conservatively adding the waiting Stage-1 wrapper (`~74.78 MB`) on top of EV-0469's `226,455,552` `jobPeakBytes` + `~38 MB` gives `~339.2 MB < 350,000,000`. All original thresholds (`350 MB` aggregate, `500 MB` reserve, `150 MB` parent, `50 MB` helper, `1.5 GB` start headroom, `8` active / `9` total, `95s`/`115s` deadlines) are preserved unchanged.

## Actual Windows & affected verification evidence (no target issued)

- `python -B -m unittest -v research/probes/p4_ane_0475/test_parent_wait.py` (blob `9fc50d61b7faee7c76956ad6a517cc85ce53624e`): **13/13 passed**, including real Windows PowerShell 5.1 tests of extracted `TestPythonSyntax` on the 44,709-byte `parent_wait.py` (`pass`) and a `>45 KB` invalid-syntax payload (`RECOVERY_PARENT_SYNTAX`), extracted streaming `Hash`/`Blob` parity against `parent_wait.py`, actual non-Administrator Windows PowerShell 5.1 invocation of `run.ps1` failing closed at `ADMIN_REQUIRED` (`targetBoundaryReached=false`, `recompiled=false`, `noReplay=true`, `.academiq-local/p4-ane-0475` absent), and `ShellExecute` command-line bound + read-only accounting check.
- `node --test research/probes/p4_ane_full_platform/attribution_report.test.cjs research/probes/p4_ane_full_platform/outer_receipt.test.cjs`: **10/10 passed** (11 attribution projection checks + 9 outer receipt tests).
- Static & custody invariance: `parent_wait.py` blob `3ad5c6670d1938979d2d6be11b71dff441d688d5` unchanged; 125/125 target sources and 75/75 `src/native` entries match `c0a858e78390e21a9661e95404de30546ceb8d79`; `.academiq-local/p4-ane-0470` hashes unchanged; `.academiq-local/p4-ane-0475` does not exist.

## Indispensable owner execution approval requested

Target routes remain parked (`ADR-073` consumed, no replay). Requested next action: authorize one EV-0476 protected no-build staging and full ordinary-user Windows acceptance run in fresh `.academiq-local/p4-ane-0475/` via `research/probes/p4_ane_0475/run.ps1` (blob `31bbe559ede9990f0a7fe347e4e2ba0cbe3c1bc4`) and `research/probes/p4_ane_0475/parent_wait.py` (blob `3ad5c6670d1938979d2d6be11b71dff441d688d5`), reusing all 5 verified binaries and 125 unchanged EV-0467 sources (`c0a858e78390e21a9661e95404de30546ceb8d79`) with `>= 1,500,000,000` bytes starting headroom and all original limits/acceptance gates preserved; no recompilation, regression replay, automatic retry or settings changes.

No new product acceptance credit: ANE 8/9 (88.9%), formal P4 2/5 (40%) and 1/3 checks, overall 13/33 (39.4%) and 4/11 closed packages.
