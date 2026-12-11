# P1 native target | consolidated owner handoff

**EV-0149 current action:** EV-0148 archive passed, restart rejected incorrectly owned SQLite WAL/SHM sidecars. Run pinned `research/probes/p1_native/finish_restart_immutable.py` from new handoff-0149 directory with no active application. Existing executable only, fresh fx06-004, immutable closed-database readback with sidecars absent and exact unchanged DB hash. Keep prior fixtures untouched. Two windows as before; X to close, keyboard module actions. No build/test replay. Earlier commands superseded.

**EV-0148 current action:** Run pinned `research/probes/p1_native/finish_restart.py` from a new handoff-0148 directory. Two windows only: archive and close; reopen, restore and review, close. Keyboard navigation/actions, X for window close permitted; one truthful owner confirmation. No rebuild. Prior instructions superseded.

**EV-0147 current action:** Diagnostic confirms extra successful actions advanced reminder generation from expected 4 to 8. Reuse the exact verified existing executable and 36/36 tests. Run only pinned `research/probes/p1_native/finish_keyboard.py` from verified EV-0147 containing commit in a fresh `.academiq-local/p1-native/handoff-0147/` directory, Administrator PowerShell primary clone, no running application. Three windows: archive only (cancel first), restore only, review only. Close after each. Confirm keyboard/focus/cancel truthfully. Preserve prior fixture/logs; no rebuild. [Evidence](../evidence/2026-12-11-EV-0147-p1-guided-keyboard-continuation.md). Earlier commands historical.

**EV-0146 current action:** Attempt 002 passed 252/252 selected dependencies, 36/36 native tests and desktop build, then stopped at Window 1 DESKTOP_REMINDER. Do not repeat compilation or tests. Run only pinned `research/probes/p1_native/diagnose_desktop_stop.py` in Administrator PowerShell and reconcile readback before further desktop actions. [Evidence](../evidence/2026-12-11-EV-0146-p1-native-tests-pass-desktop-stop.md). Earlier commands historical.

**EV-0145 current action (supersedes all earlier recovery commands):** EV-0144 stopped on regular-file/EXISTING_README_DIFFERS before attempt 002. Upstream static_vcruntime 3.0.0 contains README.md and Readme.md. Do not modify cache. Use corrected pinned `research/probes/p1_native/run_target.py --attempt 2` from verified EV-0145 containing commit in new handoff-0145 directory, Administrator PowerShell, no active Cargo/AcademIQ process. Exact archive/physical inventory and samefile + identical-byte proof required for this specific Windows alias. Any distinct bytes or unexpected inventory stops; preserve all artifacts. [Evidence](../evidence/2026-12-11-EV-0145-p1-windows-readme-alias.md).

**EV-0144 current action (supersedes earlier commands):** EV-0143 stopped at DESTINATION_EXISTS before recovery or attempt 002. Run only pinned `research/probes/p1_native/reconcile_readme_occupant_and_run.py` from the verified EV-0144 containing commit in new `.academiq-local/p1-native/handoff-0144/`. It classifies the destination, preserves only an ordinary empty directory by non-replacing same-volume rename if present, accepts an already exact file or restores a missing reviewed member exclusively, and starts unchanged attempt 002 only on exact verification. Stop on any other occupant or failure. No active Cargo/AcademIQ process during recovery. [Evidence](../evidence/2026-12-11-EV-0144-p1-readme-destination-stop.md).

**EV-0143 current action:** Attempt 001 diagnostic isolated one missing README.md in static_vcruntime-3.0.0. Use the pinned recovery wrapper `research/probes/p1_native/recover_readme_and_run.py` in a new `.academiq-local/p1-native/handoff-0143/` directory from the verified EV-0143 containing commit. It restores exactly the missing reviewed file and launches unchanged runner attempt 002 only after verification. The original commands below are historical. No retry if any new failure. [Evidence](../evidence/2026-12-11-EV-0143-p1-readme-recovery.md).

**STOP EV-0142:** Attempt 001 stopped before compile on unpacked static_vcruntime-3.0.0. The original commands below are historical; do not repeat them. Run only the pinned read-only diagnostic in [EV-0142](../evidence/2026-12-11-EV-0142-p1-target-attempt001-stop.md), return the mismatch/error/summary lines, and reconcile before any new attempt.

ADR-031, EV-0140 with EV-0141 pre-execution correction. This batch is bounded synthetic FX-06 and applicable TG05 only. It is not a release, installation or A7 grant. Prior EV-0133 preflight and portable suites are not replayed. Use only the existing primary clone, Administrator PowerShell and already installed tools. No reset, merge, cleanup, downloads of dependencies, or P0 executable rebuild. Fetch Git source only. Run once; retain any partial result and reconcile before another attempt.

## Start

The continuation response supplies the verified containing commit for the runner. In the primary-clone root, with no active AcademIQ/Cargo operation, use Administrator PowerShell:

```powershell
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'Fetch failed' }
$rev = '<verified EV-0141 containing commit>'
$dir = '.academiq-local/p1-native/handoff-0141'
if (Test-Path -LiteralPath $dir) { throw 'Existing handoff; reconcile first' }
New-Item -ItemType Directory -Path $dir -ErrorAction Stop | Out-Null
$runner = Join-Path $dir 'run_target.py'
git show "${rev}:research/probes/p1_native/run_target.py" | Set-Content -LiteralPath $runner -Encoding UTF8
if ($LASTEXITCODE -ne 0) { throw 'Runner retrieval failed' }
python $runner --attempt 1
```

The script independently pins the exact EV-0139 source commit f44affe30cbd2af0fa727bf125cebdd5f8064fb8, verifies 34 Git blob identities, stages separate store and integrated crates, copies exact existing locks and tracked icon, and records SHA256 for every staged input. The reviewed desktop graph/features must match all 252 selected packages. Inactive lock records are checked against the exact previously reviewed lock union; only selected nodes require selected rights-review records. Standalone store graph must match the 20 reviewed packages, exact store lock, and features must be a subset of the approved integrated graph. Full unpacked file inventory and hashes are compared against exact reviewed crate archives (only Cargo extraction marker excluded). Any discrepancy stops before build; no repair or fetch. Metadata can use the existing Cargo cache; no new dependency acquisition. P0 input pins rechecked before/after build. Separate P1 target directory; no P0 test replay. Two jobs, offline locked, exact pre-existing Rust toolchain.

The 36 P1 tests are selected from the compiled library test executable by academic module prefix, with exact discovered inventory and harness summary; all original P0 tests are filtered out. Raw artifact and test logs preserved. Desktop build uses the same reviewed dependency graph, four allowed commands and inactive bundle. The runner launches two actual Windows desktop processes; follow its printed keyboard-only directions, including cancel, archive, close, restart, restore, explicit reminder review. Type YES only if the relevant visual/focus/accessibility and keyboard checks really passed. Otherwise type NO. Native markers, read-only schema/integrity/FK, module and custody checks remain independent of the owner observations. Reported elevation is not ordinary-user proof.

## Evidence and stop

Return the terminal `P1_TARGET_BATCH_OBSERVED` summary and exit result, or `P1_TARGET_STOP` stage/code. Raw logs, source pins, fixture database and failure receipt stay in ignored `.academiq-local/p1-native/target-001/`. No deletion, blind retry, or public raw data. If a desktop process times out, close only that candidate normally, then report. P1-C03 remains unearned until independent adjudication; a partial pass does not close it. This runner has been authored and structurally reviewed, not executed on Windows.
