# EV-0477 | Kernel-verified absence of staging wrapper during target execution

EV-0477 resolves the remaining resource-accounting concern from EV-0476 (`82e897cc8f1ca53c6139c5135f3ac27f998061a9`) by eliminating the waiting Stage-1 PowerShell wrapper process entirely before target preflight and execution, verified by Windows kernel handle synchronization. All 5 verified binaries, 125 unchanged EV-0467 target sources (`c0a858e78390e21a9661e95404de30546ceb8d79`), 75 `src/native` entries, and all original resource (`350000000` aggregate, `500000000` reserve, `150000000` parent, `50000000` helper, `1500000000` starting headroom, `8` active / `9` total) and acceptance bounds remain unchanged.

## Kernel-verified wrapper-absence handshake

1. **Detached launch with quoted args ([run.ps1](../../research/probes/p4_ane_0475/run.ps1), blob `33d0dab0e7f83611ef9d05f9c417c75e6d6f8666`)**: After staging and writing `recovery.receipt.json` (`wrapperAbsenceHandoff=true`), `run.ps1` spawns `parent_wait.py` (`python.exe -E -s -B`) in an independent console via `Start-Process` using `QuoteArg`, passing `--wrapper-pid`, `--wrapper-born` (`StartTime.ToUniversalTime().ToFileTimeUtc()`), `--copy-clipboard`, and `--pause-after-result`.
2. **Kernel binding and exit wait ([parent_wait.py](../../research/probes/p4_ane_0475/parent_wait.py), blob `dfde05eed05e71e23595d0971b228b0aa5a092ab`)**: Immediately after `ADMIN` and `ATTEMPT_CUSTODY` (plain paths + protected ACL), `verify_wrapper_absence` opens a `SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION` kernel handle (`OpenProcess(0x00101000)`) to `--wrapper-pid`, verifies `GetProcessTimes == --wrapper-born` (`WRAPPER_IDENTITY`, preventing PID reuse), writes `<work_dir>\parent.attached` (`"{wrapper_pid} {wrapper_born}"`, `O_EXCL`), and blocks on `WaitForSingleObject(handle, 15000)`.
3. **Immediate wrapper exit**: `run.ps1` polls for `<work_dir>\parent.attached` matching `"{PID} {wrapperBorn}"` (or fails `PARENT_HANDOFF_FAILED` if `parent_wait.py` exits early), disposes its child handle, and terminates immediately via `[Environment]::Exit(0)`.
4. **Fail-closed absence gate**: `parent_wait.py` requires `WaitForSingleObject == WAIT_OBJECT_0` (`WRAPPER_STILL_ALIVE` otherwise) and `GetExitCodeProcess == 0` (`WRAPPER_EXIT_NONZERO` otherwise) and records `wrapperAbsence = {"verified": true, "exitCode": 0, "handleSignaled": true}` before running preflight, `PARENT_RESOURCE <= 150000000`, `START_HEADROOM >= 1500000000`, `outer.claim`, one-shot `ShellExecute` (which itself exits before `parent.ready`), and target supervision.
5. **Post-settlement output without PowerShell**: `parent_wait.py` persists `terminal.receipt.json` (`O_EXCL`), copies the allowlisted JSON via Win32 `ctypes` (`OpenClipboard`/`SetClipboardData(CF_UNICODETEXT)`), prints stdout, and pauses only after all target processes and receipts have settled.

## Continuous accounting proof during target execution

During `JOB_SETUP`, `HOST_CREATE`, `HOST_ASSIGN`, and `HOST_OBSERVE`:
- Zero Stage-1 PowerShell wrapper processes exist (kernel-verified exited with code `0`).
- Zero `ShellExecute` PowerShell helpers exist (`ShellExecute` helper exits `0` before `parent.ready`).
- 100% of living AcademIQ processes are continuously measured by `OuterJob.cs`: `parent_wait.py` (`~12.86 MB` real preflight `PrivateUsage`) + `AcademIQ.Observer.exe` (`~20–25 MB`) inside `External(parent, self)`, plus the `<= 6` concurrent / `9` cumulative job processes inside `JobPeakBytes`. No unaccounted wrapper process remains.

## Actual Windows & affected verification evidence (no target issued)

- `python -B -m unittest -v research/probes/p4_ane_0475/test_parent_wait.py` (blob `130a424ec2661c1b7359ff879d16575590877ea2`): **15/15 passed**, including:
  - `test_real_win32_wrapper_absence_handshake`: real Windows PowerShell 5.1 child writing `PID + FileTimeUtc`, polling `parent.attached`, and calling `[Environment]::Exit(0)`, verified via real `Win32Runtime` `verify_wrapper_absence` (`{"verified": true, "exitCode": 0, "handleSignaled": True}`, child exit `0`).
  - `test_wrapper_absence_fails_closed_on_alive_or_mismatched_wrapper`: real sleeping Windows process triggers `WRAPPER_STILL_ALIVE`, plus mocked `WRAPPER_IDENTITY`, `WRAPPER_STILL_ALIVE`, and `WRAPPER_EXIT_NONZERO` all fail closed before `outer.claim` or `ShellExecute`.
  - Real Windows PowerShell 5.1 `TestPythonSyntax` on 45+ KB `parent_wait.py`, streaming `Hash`/`Blob` parity, non-admin `run.ps1` fail-closed `ADMIN_REQUIRED` stop (`targetBoundaryReached=false`, `noReplay=true`, `.academiq-local/p4-ane-0475` absent), and `ShellExecute` command-line bound.
- `node --test research/probes/p4_ane_full_platform/attribution_report.test.cjs research/probes/p4_ane_full_platform/outer_receipt.test.cjs`: **10/10 passed**.
- Static & custody invariance: `125/125` target sources and `75/75` `src/native` entries match `c0a858e78390e21a9661e95404de30546ceb8d79`; `.academiq-local/p4-ane-0470` hashes unchanged; `.academiq-local/p4-ane-0475` absent.

## Indispensable owner execution approval requested

Target routes remain parked (`ADR-073` consumed, no replay). Authorize **one EV-0477 protected no-build staging and full ordinary-user Windows acceptance run** in fresh `.academiq-local/p4-ane-0475/` via `research/probes/p4_ane_0475/run.ps1` (blob `33d0dab0e7f83611ef9d05f9c417c75e6d6f8666`) and `research/probes/p4_ane_0475/parent_wait.py` (blob `dfde05eed05e71e23595d0971b228b0aa5a092ab`), reusing all 5 verified binaries and 125 unchanged EV-0467 sources (`c0a858e78390e21a9661e95404de30546ceb8d79`) with `>= 1,500,000,000` bytes starting headroom and all original limits/acceptance gates preserved; no recompilation, regression replay, automatic retry, or settings changes.

No new product acceptance credit: ANE 8/9 (88.9%), formal P4 2/5 (40%) and 1/3 checks, overall 13/33 (39.4%) and 4/11 closed packages.
