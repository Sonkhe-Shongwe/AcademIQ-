"""Zero-OS-effect unit and static verification tests for EV-0475 thin parent recovery."""
from __future__ import annotations

import base64
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import re
import struct
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import parent_wait as pw  # noqa: E402


REPO_ROOT = Path(__file__).resolve().parents[3]


def _make_pe_bytes(subsystem: int = 2, machine: int = 0x8664, magic: int = 0x020B, size: int = 512) -> bytes:
    buf = bytearray(size)
    buf[0:2] = b"MZ"
    pe_off = 0x80
    struct.pack_into("<i", buf, 60, pe_off)
    struct.pack_into("<IH", buf, pe_off, 0x00004550, machine)
    struct.pack_into("<H", buf, pe_off + 20, 0xF0)
    struct.pack_into("<H", buf, pe_off + 24, magic)
    struct.pack_into("<H", buf, pe_off + 92, subsystem)
    return bytes(buf)


def _sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _blob_bytes(data: bytes) -> str:
    return hashlib.sha1(f"blob {len(data)}\0".encode("ascii") + data).hexdigest()


class FakeWrapper:
    def __init__(self, born: int = 134400000000000000, wait_ok: bool = True, exit_code: int = 0) -> None:
        self._born = born
        self._wait_ok = wait_ok
        self._exit_code = exit_code
        self.closed = False

    def born_filetime(self) -> int:
        return self._born

    def wait(self, timeout_ms: int) -> bool:
        return self._wait_ok

    def exit_code(self) -> int:
        return self._exit_code

    def close(self) -> None:
        self.closed = True


class FakeHelper:
    def __init__(self, pid: int, session: int, born: int, image: str, exit_code: int = 0, wait_polls: int = 1, on_exit=None) -> None:
        self._pid = pid
        self._session = session
        self._born = born
        self._image = image
        self._exit_code = exit_code
        self._wait_polls = wait_polls
        self._on_exit = on_exit
        self._exited = False
        self.killed = False
        self.closed = False

    @property
    def pid(self) -> int:
        return self._pid

    def session_id(self) -> int:
        return self._session

    def born_filetime(self) -> int:
        return self._born

    def image_path(self) -> str:
        return self._image

    def wait(self, timeout_ms: int) -> bool:
        if self.killed or self._exited:
            return True
        if timeout_ms == 0:
            return False
        if self._wait_polls > 0:
            self._wait_polls -= 1
            return False
        self._exited = True
        if self._on_exit:
            self._on_exit()
        return True

    def exit_code(self) -> int:
        return self._exit_code

    def kill(self) -> None:
        self.killed = True

    def close(self) -> None:
        self.closed = True


class FakeRuntime:
    def __init__(
        self,
        repo_root: Path,
        work_dir: Path,
        source_blobs: dict[str, str],
        launch_blob: str,
        ev_pins: dict[str, str],
        avail_bytes: int = 2_000_000_000,
        priv_bytes: int = 9_000_000,
    ) -> None:
        self.repo_root = str(repo_root)
        self.work_dir = work_dir
        self.attempt_dir = work_dir / "windows-attempt"
        self.source_blobs = source_blobs
        self.launch_blob = launch_blob
        self.ev_pins = ev_pins
        self.avail_bytes = avail_bytes
        self.priv_bytes = priv_bytes
        self.priv_seq: list[int] = []
        self.clock = 0.0
        self.wrapper = FakeWrapper()
        self.helper: FakeHelper | None = None
        self.shell_called = False
        self.node_calls: list[list[str]] = []
        self.on_shell_execute = None
        self.receipt_result: dict = {"status": "COMPLETE", "shows": 2}
        self.attribution_result: dict | None = None

    @property
    def platform(self) -> str:
        return "win32"

    @property
    def is_64bit(self) -> bool:
        return True

    def is_admin(self) -> bool:
        return True

    def is_interactive(self) -> bool:
        return True

    def current_pid(self) -> int:
        return 4242

    def current_session_id(self) -> int:
        return 2

    def current_born_filetime(self) -> int:
        return 134400000000000000

    def current_user_sid(self) -> str:
        return "S-1-5-21-1-2-3-1001"

    def current_utc_filetime(self) -> int:
        return 134400000100000000

    def current_private_bytes(self) -> int:
        if self.priv_seq:
            return self.priv_seq.pop(0)
        return self.priv_bytes

    def available_physical_bytes(self) -> int:
        return self.avail_bytes

    def is_path_plain(self, path: str) -> bool:
        return os.path.isabs(path)

    def is_acl_protected(self, path: str) -> bool:
        return True

    def run_git(self, repo_root: str | None, args: list[str]) -> tuple[int, str]:
        if args == ["rev-parse", "--show-toplevel"]:
            return 0, self.repo_root + "\n"
        if args == ["remote", "get-url", "origin"]:
            return 0, "https://github.com/Sonkhe-Shongwe/AcademIQ-.git\n"
        if args[:2] == ["merge-base", "--is-ancestor"]:
            return 0, ""
        if args[0] == "rev-parse" and len(args) == 2:
            spec = args[1]
            _, rel = spec.split(":", 1)
            if rel == "research/probes/p4_ane_0467/launch.ps1":
                return 0, self.launch_blob + "\n"
            if rel in self.ev_pins:
                return 0, self.ev_pins[rel] + "\n"
        if args[:3] == ["ls-tree", "-r", pw.EXPECTED_CANDIDATE_REVISION]:
            lines = [f"100644 blob {h}\t{rel}" for rel, h in sorted(self.source_blobs.items())]
            return 0, "\n".join(lines) + "\n"
        return 1, ""

    def shell_execute_observer(self, exe: str, arg: str, work_dir: str) -> None:
        self.shell_called = True
        nonce = arg.split()[1]
        if self.on_shell_execute:
            self.on_shell_execute(nonce, exe, work_dir)
        else:
            (self.attempt_dir / "outer.entry").write_text(f"{nonce} 9001", encoding="utf-8")

    def open_wrapper(self, pid: int) -> FakeWrapper:
        return self.wrapper

    def open_helper(self, pid: int) -> FakeHelper:
        assert self.helper is not None and self.helper.pid == pid
        return self.helper

    def run_node_json(self, node_exe: str, args: list[str], cwd: str, timeout_s: float = 10.0, max_stdout: int = 8192) -> dict:
        self.node_calls.append(args)
        if "receipt_cli.cjs" in args[0]:
            return self.receipt_result
        assert self.attribution_result is not None
        return self.attribution_result

    def monotonic(self) -> float:
        self.clock += 0.01
        return self.clock

    def sleep(self, seconds: float) -> None:
        self.clock += seconds


def _stage_synthetic_workspace(root: Path) -> tuple[Path, Path, FakeRuntime]:
    repo = root / "repo"
    work = root / "work"
    att = work / "windows-attempt"
    src = att / "source"
    (att / "tmp").mkdir(parents=True)
    repo.mkdir()

    launch_bytes = b"# synthetic launch\n"
    launch_blob = _blob_bytes(launch_bytes)
    (work / "launch.ps1").write_bytes(launch_bytes)

    presenter_bytes = _make_pe_bytes(subsystem=2)
    observer_bytes = b"OBSERVER_BIN"
    host_bytes = b"HOST_BIN"
    custody_bytes = b"CUSTODY_BIN"
    journal_bytes = b"JOURNAL_BIN"

    binaries = {
        "node.exe": (host_bytes, pw.HOST_HASH),
        "AcademIQ.Observer.exe": (observer_bytes, _sha256_bytes(observer_bytes)),
        "v16_custody_worker.exe": (custody_bytes, pw.CUSTODY_HASH),
        "ane_journal_worker.exe": (journal_bytes, pw.JOURNAL_HASH),
        "AcademIQ.ANE.exe": (presenter_bytes, _sha256_bytes(presenter_bytes)),
    }
    for fn, (data, _) in binaries.items():
        (att / fn).write_bytes(data)
    hashes = {
        "host": _sha256_bytes(host_bytes),
        "observer": _sha256_bytes(observer_bytes),
        "custody": _sha256_bytes(custody_bytes),
        "journal": _sha256_bytes(journal_bytes),
        "presenter": _sha256_bytes(presenter_bytes),
    }

    # Build 125 synthetic source files, ensuring required C# & attribution files exist.
    required_sources = [
        "research/probes/p4_ane_full_platform/OuterJob.cs",
        "research/probes/p4_ane_full_platform/ProcessObserver.cs",
        "research/probes/p4_ane_full_platform/attribution_cli.cjs",
        "research/probes/p4_ane_full_platform/attribution_report.cjs",
        "research/probes/p4_ane_full_platform/receipt_cli.cjs",
        *pw.PRESENTER_SOURCES,
    ]
    source_blobs: dict[str, str] = {}
    for rel in required_sources:
        p = src / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        if rel.endswith("attribution_cli.cjs"):
            data = b"// cli\n"
            p.write_bytes(data)
            source_blobs[rel] = pw.ATTRIBUTION_CLI_BLOB
        elif rel.endswith("attribution_report.cjs"):
            data = b"// report\n"
            p.write_bytes(data)
            source_blobs[rel] = pw.ATTRIBUTION_REPORT_BLOB
        else:
            data = f"// {rel}\n".encode("utf-8")
            p.write_bytes(data)
            source_blobs[rel] = _blob_bytes(data)

    idx = 0
    while len(source_blobs) < 125:
        rel = f"src/portable/core/mod_{idx:03d}.cjs"
        idx += 1
        p = src / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        data = f"module.exports={idx};\n".encode("utf-8")
        p.write_bytes(data)
        source_blobs[rel] = _blob_bytes(data)

    # Override git_blob_sha1 check in FakeRuntime? Actually for attribution_cli/report we wrote synthetic text
    # so only patch those two blobs during attribution test if needed; let's keep real blobs in source_blobs
    # and patch ATTRIBUTION_* constants only in that test.
    source_blobs["research/probes/p4_ane_full_platform/attribution_cli.cjs"] = _blob_bytes(
        (src / "research/probes/p4_ane_full_platform/attribution_cli.cjs").read_bytes()
    )
    source_blobs["research/probes/p4_ane_full_platform/attribution_report.cjs"] = _blob_bytes(
        (src / "research/probes/p4_ane_full_platform/attribution_report.cjs").read_bytes()
    )

    ev_pins = {f"docs/ev_{i:02d}.md": f"{i:040x}" for i in range(35)}

    receipt_hashes: dict[str, str] = {}
    for name in pw.RECEIPT_NAMES:
        if name in ("affected-source.json", "attribution-observer-build.json", "presenter-build.json"):
            continue
        p = work / name
        p.parent.mkdir(parents=True, exist_ok=True)
        content = b"{}"
        p.write_bytes(content)
        receipt_hashes[name] = _sha256_bytes(content)

    aff = {
        "revision": pw.EXPECTED_CANDIDATE_REVISION,
        "status": "SYNTHETIC_SCOPE_VERIFIED",
        "nativeAcceptance": False,
        "historicalRegressionChecks": 68,
        "newSyntheticChecks": 34,
        "attributionProjectionChecks": 11,
        "presenterPeChecks": 11,
        "spawnOptionChecks": 10,
        "targetSourcePins": 125,
        "sourcePinsSha256": receipt_hashes["source.pins.json"],
        "pins": ev_pins,
    }
    (work / "affected-source.json").write_text(json.dumps(aff), encoding="utf-8")
    receipt_hashes["affected-source.json"] = _sha256_bytes((work / "affected-source.json").read_bytes())

    def write_log_pair(prefix: str) -> tuple[str, str]:
        log_b = b"ok\n"
        job_b = b"{}"
        (work / f"{prefix}.log").write_bytes(log_b)
        (work / f"{prefix}.log.job.json").write_bytes(job_b)
        return _sha256_bytes(log_b), _sha256_bytes(job_b)

    obs_log, obs_job = write_log_pair("attribution-observer")
    obs_build = {
        "revision": pw.EXPECTED_CANDIDATE_REVISION,
        "binarySha256": hashes["observer"],
        "job": {
            "exitCode": 0,
            "activeProcesses": 0,
            "assignedBeforeResume": True,
            "minimumReserveBytes": 600_000_000,
            "requestedJobBytes": 1_000_000_000,
            "effectiveJobBytes": 999_997_440,
            "peakJobBytes": 10_000_000,
        },
        "logSha256": obs_log,
        "jobReceiptSha256": obs_job,
        "sourcePins": {
            "research/probes/p4_ane_full_platform/OuterJob.cs": source_blobs["research/probes/p4_ane_full_platform/OuterJob.cs"],
            "research/probes/p4_ane_full_platform/ProcessObserver.cs": source_blobs["research/probes/p4_ane_full_platform/ProcessObserver.cs"],
        },
    }
    (work / "attribution-observer-build.json").write_text(json.dumps(obs_build), encoding="utf-8")
    receipt_hashes["attribution-observer-build.json"] = _sha256_bytes((work / "attribution-observer-build.json").read_bytes())

    pres_log, pres_job = write_log_pair("presenter")
    binding_obj = {"sha256": hashes["presenter"], "subsystem": 2, "bytes": len(presenter_bytes)}
    (att / "presenter.binding.json").write_text(json.dumps(binding_obj), encoding="utf-8")
    binding_sha = _sha256_bytes((att / "presenter.binding.json").read_bytes())
    pres_build = {
        "revision": pw.EXPECTED_CANDIDATE_REVISION,
        "binarySha256": hashes["presenter"],
        "job": obs_build["job"],
        "logSha256": pres_log,
        "jobReceiptSha256": pres_job,
        "bindingSha256": binding_sha,
        "binding": binding_obj,
        "sourcePins": {k: source_blobs[k] for k in pw.PRESENTER_SOURCES},
    }
    (work / "presenter-build.json").write_text(json.dumps(pres_build), encoding="utf-8")
    receipt_hashes["presenter-build.json"] = _sha256_bytes((work / "presenter-build.json").read_bytes())

    prep = {
        "status": "PREPARED",
        "revision": pw.EXPECTED_CANDIDATE_REVISION,
        "launchBlob": launch_blob,
        "offlineBuildVerified": True,
        "historicalRegressionPassed": True,
        "rightsAndCacheVerified": True,
        "receiptHashes": receipt_hashes,
        "hashes": hashes,
    }
    (work / "prepared.json").write_text(json.dumps(prep), encoding="utf-8")
    rt = FakeRuntime(repo, work, source_blobs, launch_blob, ev_pins)
    rt.helper = FakeHelper(9001, 2, 134400000100000000, str(att / "AcademIQ.Observer.exe"), exit_code=0, wait_polls=2)
    return repo, work, rt


@contextmanager
def _patched_pins(work: Path):
    prep = json.loads((work / "prepared.json").read_text(encoding="utf-8"))
    att = work / "windows-attempt"
    with patch.multiple(
        pw,
        EXPECTED_PREPARED_SHA256=_sha256_bytes((work / "prepared.json").read_bytes()),
        HOST_HASH=prep["hashes"]["host"],
        CUSTODY_HASH=prep["hashes"]["custody"],
        JOURNAL_HASH=prep["hashes"]["journal"],
        ATTRIBUTION_CLI_BLOB=_blob_bytes((att / "source/research/probes/p4_ane_full_platform/attribution_cli.cjs").read_bytes()),
        ATTRIBUTION_REPORT_BLOB=_blob_bytes((att / "source/research/probes/p4_ane_full_platform/attribution_report.cjs").read_bytes()),
    ):
        yield pw.EXPECTED_PREPARED_SHA256


class ParentWaitTests(unittest.TestCase):
    def test_streaming_digests_and_exclusive_save(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "sample.bin"
            payload = os.urandom(200_000)
            p.write_bytes(payload)
            self.assertEqual(pw.sha256_file(p), _sha256_bytes(payload))
            self.assertEqual(pw.git_blob_sha1(p), _blob_bytes(payload))

            out = Path(td) / "once.txt"
            pw.save_exclusive(out, "alpha")
            self.assertEqual(out.read_text(encoding="utf-8"), "alpha")
            with self.assertRaises(FileExistsError):
                pw.save_exclusive(out, "beta")

    def test_presenter_pe_validation(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            gui = Path(td) / "gui.exe"
            gui_bytes = _make_pe_bytes(subsystem=2)
            gui.write_bytes(gui_bytes)
            pw.verify_presenter_pe(gui, len(gui_bytes))

            cui = Path(td) / "cui.exe"
            cui_bytes = _make_pe_bytes(subsystem=3)
            cui.write_bytes(cui_bytes)
            with self.assertRaises(pw.GateError):
                pw.verify_presenter_pe(cui, len(cui_bytes))

            with self.assertRaises(pw.GateError):
                pw.verify_presenter_pe(gui, len(gui_bytes) + 1)

    def test_shellexecute_script_ast_valid_in_ps51(self) -> None:
        script = pw.build_shellexecute_script(
            r"C:\Temp Path\O'Brien\AcademIQ.Observer.exe",
            "--outer abcd 2 100 200 S-1-5-21-1-2-3-1001",
            r"C:\Temp Path\O'Brien",
        )
        ps_check = (
            "$s=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('"
            + base64.b64encode(script.encode("utf-8")).decode("ascii")
            + "'));$t=$null;$e=$null;[void][System.Management.Automation.Language.Parser]::ParseInput($s,[ref]$t,[ref]$e);if(@($e).Count -ne 0){exit 1}"
        )
        proc = subprocess.run(["powershell.exe", "-NoLogo", "-NoProfile", "-Command", ps_check], capture_output=True, text=True)
        self.assertEqual(proc.returncode, 0, proc.stderr)

    def test_real_win32_readonly_self_inspection(self) -> None:
        rt = pw.Win32Runtime()
        priv = rt.current_private_bytes()
        avail = rt.available_physical_bytes()
        born = rt.current_born_filetime()
        sid = rt.current_user_sid()
        sess = rt.current_session_id()
        self.assertGreater(priv, 0)
        self.assertLess(priv, 30_000_000)
        self.assertGreater(avail, 0)
        self.assertGreater(born, 0)
        self.assertGreaterEqual(sess, 0)
        self.assertRegex(sid, r"^S-1-5-21-(?:[0-9]+-){3}[0-9]+$")
        with tempfile.TemporaryDirectory() as td:
            self.assertTrue(rt.is_path_plain(td))

    def test_mocked_complete_lifecycle(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            repo, work, rt = _stage_synthetic_workspace(Path(td))
            with _patched_pins(work) as prep_sha:
                res = pw.run_parent(pw.EXPECTED_CANDIDATE_REVISION, prep_sha, str(work), str(repo), 1111, 134400000000000000, rt=rt)
            self.assertEqual(res["status"], "COMPLETE")
            self.assertTrue(res["issued"])
            self.assertTrue(res["noReplay"])
            self.assertEqual(res["wrapperAbsence"], {"verified": True, "exitCode": 0, "handleSignaled": True})
            self.assertEqual(res["parentGate"]["privateBytes"], 9_000_000)
            self.assertTrue(res["parentGate"]["shellExecuteExitedBeforeReady"])
            self.assertTrue((work / "public.receipt.json").is_file())
            self.assertTrue((work / "terminal.receipt.json").is_file())
            self.assertTrue(rt.wrapper.closed)
            self.assertTrue(rt.helper.closed)

    def test_mocked_replay_guard_and_headroom_stop_before_launch(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            repo, work, rt = _stage_synthetic_workspace(Path(td))
            with _patched_pins(work) as prep_sha:
                (work / "windows-attempt" / "outer.receipt.json").write_text("{}", encoding="utf-8")
                res1 = pw.run_parent(pw.EXPECTED_CANDIDATE_REVISION, prep_sha, str(work), str(repo), 1111, 134400000000000000, rt=rt)
                self.assertEqual(res1["status"], "STOP")
                self.assertEqual(res1["reason"], "ATTEMPT_EXISTS_NO_REPLAY")
                self.assertFalse(res1["issued"])
                self.assertFalse(rt.shell_called)

                (work / "windows-attempt" / "outer.receipt.json").unlink()
                (work / "parent.attached").unlink()
                (work / "terminal.receipt.json").unlink()
                rt.avail_bytes = 1_499_999_999
                res2 = pw.run_parent(pw.EXPECTED_CANDIDATE_REVISION, prep_sha, str(work), str(repo), 1111, 134400000000000000, rt=rt)
                self.assertEqual(res2["status"], "STOP")
                self.assertEqual(res2["reason"], "START_HEADROOM")
                self.assertFalse(res2["issued"])
                self.assertFalse(rt.shell_called)

    def test_mocked_outer_stop_projects_allowlisted_receipt_and_attribution(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            repo, work, rt = _stage_synthetic_workspace(Path(td))
            att = work / "windows-attempt"
            captured_nonce: list[str] = []

            def on_launch(nonce: str, exe: str, cwd: str) -> None:
                captured_nonce.append(nonce)
                (att / "outer.entry").write_text(f"{nonce} 9001", encoding="utf-8")

            def on_helper_exit() -> None:
                nonce = captured_nonce[0]
                (att / "outer.receipt.json").write_text(
                    json.dumps(
                        {
                            "status": "STOP",
                            "reason": "RESOURCE_OR_JOB",
                            "nonce": nonce,
                            "hostPid": 7777,
                            "hostExitObserved": True,
                            "hostExitCode": 1,
                            "forced": True,
                            "assignedBeforeResume": True,
                            "limitedToken": True,
                            "totalProcesses": 7,
                            "activeProcesses": 0,
                            "limitTerminations": 0,
                            "samples": 81,
                            "jobPeakBytes": 190074880,
                            "externalPeakBytes": 30000000,
                            "minimumReserveBytes": 2000000000,
                            "failureStage": "HOST_OBSERVE",
                            "errorType": "InvalidOperationException",
                            "hresult": -2146233079,
                            "nativeError": 0,
                        }
                    ),
                    encoding="utf-8",
                )
                (att / "outer.attribution.json").write_text("{}", encoding="utf-8")
                (att / "target.receipt.json").write_text(
                    json.dumps(
                        {
                            "status": "STOP",
                            "nonce": nonce,
                            "hostPid": 7777,
                            "reason": "OUTER_STOP",
                            "journeyFailure": {"stage": "SCENARIO", "completed": 7},
                            "outerFailure": "STOP_REQUEST",
                            "secretPath": r"C:\Users\private",
                        }
                    ),
                    encoding="utf-8",
                )

            rt.helper = FakeHelper(9001, 2, 134400000100000000, str(att / "AcademIQ.Observer.exe"), exit_code=1, wait_polls=1, on_exit=on_helper_exit)
            rt.on_shell_execute = on_launch
            rt.attribution_result = {
                "scope": "DIAGNOSTIC_ONLY",
                "finalTotal": 7,
                "verifiedOsHelpers": 0,
                "firstViolation": {"sample": 81, "failed": ["AGGREGATE"]},
            }
            with _patched_pins(work) as prep_sha:
                res = pw.run_parent(pw.EXPECTED_CANDIDATE_REVISION, prep_sha, str(work), str(repo), 1111, 134400000000000000, rt=rt)

            self.assertEqual(res["status"], "STOP")
            self.assertEqual(res["reason"], "OUTER_STOP")
            self.assertEqual(res["wrapperAbsence"], {"verified": True, "exitCode": 0, "handleSignaled": True})
            self.assertTrue((att / "stop.request").is_file())
            self.assertTrue((work / "terminal.receipt.json").is_file())
            self.assertNotIn("nonce", res["outer"])
            self.assertNotIn("hostPid", res["outer"])
            self.assertEqual(res["attribution"]["scope"], "DIAGNOSTIC_ONLY")
            self.assertEqual(res["targetFailure"]["journeyFailure"], {"stage": "SCENARIO", "completed": 7})
            self.assertNotIn("secretPath", res["targetFailure"])

    def test_mocked_parent_resource_and_helper_identity_gates(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            repo, work, rt = _stage_synthetic_workspace(Path(td))
            with _patched_pins(work) as prep_sha:
                # Exceed 150 MB during wait loop
                rt.priv_seq = [9_000_000, 150_000_001]
                res1 = pw.run_parent(pw.EXPECTED_CANDIDATE_REVISION, prep_sha, str(work), str(repo), 1111, 134400000000000000, rt=rt)
                self.assertEqual(res1["status"], "STOP")
                self.assertEqual(res1["reason"], "PARENT_RESOURCE")
                self.assertTrue(rt.helper.killed)

                # Reset directory markers and test session mismatch
                for m in ("outer.claim", "target.claim.json", "outer.entry", "parent.ready", "stop.request"):
                    p = work / "windows-attempt" / m
                    if p.exists():
                        p.unlink()
                for wm in ("parent.attached", "terminal.receipt.json"):
                    p = work / wm
                    if p.exists():
                        p.unlink()
                rt.priv_seq = []
                rt.helper = FakeHelper(9001, 99, 134400000100000000, str(work / "windows-attempt" / "AcademIQ.Observer.exe"))
                res2 = pw.run_parent(pw.EXPECTED_CANDIDATE_REVISION, prep_sha, str(work), str(repo), 1111, 134400000000000000, rt=rt)
                self.assertEqual(res2["status"], "STOP")
                self.assertEqual(res2["reason"], "HELPER_IDENTITY")

    def test_run_ps1_ast_pin_and_disclosure_hygiene(self) -> None:
        run_ps1 = Path(__file__).resolve().with_name("run.ps1")
        parent_py = Path(__file__).resolve().with_name("parent_wait.py")
        ps_text = run_ps1.read_text(encoding="utf-8")
        py_text = parent_py.read_text(encoding="utf-8")

        # 1. Exact parent_wait.py git blob pin in run.ps1
        expected_blob = pw.git_blob_sha1(parent_py)
        m = re.search(r"\$ParentWaitBlob='([0-9a-f]{40})'", ps_text)
        self.assertIsNotNone(m)
        self.assertEqual(m.group(1), expected_blob)

        # 2. PowerShell 5.1 AST parse check
        ps_cmd = (
            "$p='" + str(run_ps1).replace("'", "''") + "';"
            "$t=$null;$e=$null;[void][System.Management.Automation.Language.Parser]::ParseFile($p,[ref]$t,[ref]$e);"
            "if(@($e).Count -ne 0){exit 1}"
        )
        proc = subprocess.run(["powershell.exe", "-NoLogo", "-NoProfile", "-Command", ps_cmd], capture_output=True, text=True)
        self.assertEqual(proc.returncode, 0, proc.stderr)

        # 3. Detached wrapper-absence handoff tokens and disclosure hygiene
        for token in ("[Environment]::Exit(0)", "parent.attached", "--wrapper-pid", "--wrapper-born", "QuoteArg"):
            self.assertIn(token, ps_text)
        combined = ps_text + "\n" + py_text
        self.assertIsNone(re.search(r"S-1-5-21-[0-9]+-[0-9]+-[0-9]+-[0-9]+", combined))
        self.assertIsNone(re.search(r"C:\\Users\\", combined, re.IGNORECASE))

    def test_real_win32_wrapper_absence_handshake(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            attached = Path(td) / "parent.attached"
            ps_script = "\n".join(
                [
                    "$p=[Diagnostics.Process]::GetCurrentProcess()",
                    "$born=$p.StartTime.ToUniversalTime().ToFileTimeUtc()",
                    "[Console]::Out.WriteLine(\"$PID $born\")",
                    "[Console]::Out.Flush()",
                    f"$ap='{str(attached).replace(chr(39), chr(39)*2)}'",
                    "$expect=\"$PID $born\"",
                    "$w=[Diagnostics.Stopwatch]::StartNew()",
                    "while($w.ElapsedMilliseconds -lt 10000){",
                    " if(Test-Path -LiteralPath $ap){try{if([IO.File]::ReadAllText($ap,[Text.Encoding]::UTF8) -ceq $expect){[Environment]::Exit(0)}}catch{}}",
                    " Start-Sleep -Milliseconds 25",
                    "}",
                    "[Environment]::Exit(9)",
                ]
            )
            encoded = base64.b64encode(ps_script.encode("utf-16-le")).decode("ascii")
            proc = subprocess.Popen(
                ["powershell.exe", "-NoLogo", "-NoProfile", "-EncodedCommand", encoded],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                creationflags=pw.CREATE_NO_WINDOW,
            )
            try:
                line = proc.stdout.readline().strip()
                ps_pid_s, ps_born_s = line.split(" ")
                ps_pid, ps_born = int(ps_pid_s), int(ps_born_s)
                res = pw.verify_wrapper_absence(pw.Win32Runtime(), td, ps_pid, ps_born, timeout_ms=10000)
                self.assertEqual(res, {"verified": True, "exitCode": 0, "handleSignaled": True})
                self.assertEqual(attached.read_text(encoding="utf-8"), f"{ps_pid} {ps_born}")
                self.assertEqual(proc.wait(timeout=5), 0)
            finally:
                if proc.poll() is None:
                    proc.kill()
                    proc.wait(timeout=5)
                proc.stdout.close()
                proc.stderr.close()

    def test_wrapper_absence_fails_closed_on_alive_or_mismatched_wrapper(self) -> None:
        # 1. Real sleeping Windows process triggers WRAPPER_STILL_ALIVE fail-closed
        with tempfile.TemporaryDirectory() as td:
            proc = subprocess.Popen(
                ["powershell.exe", "-NoLogo", "-NoProfile", "-Command", "Start-Sleep -Seconds 5"],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=pw.CREATE_NO_WINDOW,
            )
            try:
                rt = pw.Win32Runtime()
                wh = rt.open_wrapper(proc.pid)
                try:
                    born = wh.born_filetime()
                finally:
                    wh.close()
                with self.assertRaises(pw.GateError) as ctx:
                    pw.verify_wrapper_absence(rt, td, proc.pid, born, timeout_ms=150)
                self.assertEqual(ctx.exception.code, "WRAPPER_STILL_ALIVE")
            finally:
                proc.kill()
                proc.wait(timeout=5)

        # 2. Mocked run_parent verifies WRAPPER_IDENTITY, WRAPPER_STILL_ALIVE, and WRAPPER_EXIT_NONZERO block launch
        for case_name, wrapper, expected_reason in (
            ("identity", FakeWrapper(born=999), "WRAPPER_IDENTITY"),
            ("alive", FakeWrapper(wait_ok=False), "WRAPPER_STILL_ALIVE"),
            ("nonzero", FakeWrapper(exit_code=7), "WRAPPER_EXIT_NONZERO"),
        ):
            with self.subTest(case=case_name), tempfile.TemporaryDirectory() as td:
                repo, work, rt = _stage_synthetic_workspace(Path(td))
                rt.wrapper = wrapper
                with _patched_pins(work) as prep_sha:
                    res = pw.run_parent(pw.EXPECTED_CANDIDATE_REVISION, prep_sha, str(work), str(repo), 1111, 134400000000000000, rt=rt)
                self.assertEqual(res["status"], "STOP")
                self.assertEqual(res["reason"], expected_reason)
                self.assertFalse(res["issued"])
                self.assertFalse(rt.shell_called)
                self.assertFalse((work / "windows-attempt" / "outer.claim").exists())
                self.assertTrue(wrapper.closed)

    def test_run_ps1_streamed_syntax_check_under_windows(self) -> None:
        run_ps1 = Path(__file__).resolve().with_name("run.ps1")
        parent_py = Path(__file__).resolve().with_name("parent_wait.py")
        ps_text = run_ps1.read_text(encoding="utf-8")
        py_text = parent_py.read_text(encoding="utf-8")

        self.assertGreater(len(base64.b64encode(py_text.encode("utf-8"))), 32767)
        self.assertNotIn("FromBase64String", ps_text)
        m_arg = re.search(r"\$si\.Arguments='([^']+)'", ps_text.replace("''", ""))
        self.assertIsNotNone(m_arg)
        self.assertLess(len(m_arg.group(1)), 256)

        m_need = re.search(r"^function Need\([^\n]+\r?$", ps_text, re.MULTILINE)
        m_fn = re.search(r"^function TestPythonSyntax[\s\S]*?^\}", ps_text, re.MULTILINE)
        self.assertIsNotNone(m_need)
        self.assertIsNotNone(m_fn)

        ps_body = "\n".join(
            [
                "$ErrorActionPreference='Stop'",
                "Set-StrictMode -Version Latest",
                m_need.group(0),
                m_fn.group(0),
                f"$py='{sys.executable.replace(chr(39), chr(39)*2)}'",
                f"$good=[IO.File]::ReadAllText('{str(parent_py).replace(chr(39), chr(39)*2)}')",
                "TestPythonSyntax $py $good",
                "$bad=(('x = 1' + [char]10) * 6000) + 'def broken(:'",
                "$failed=$false; try { TestPythonSyntax $py $bad } catch { if ($_.Exception.Message -ceq 'RECOVERY_PARENT_SYNTAX') { $failed=$true } else { throw } }",
                "if (-not $failed) { throw 'EXPECTED_SYNTAX_FAIL' }",
                "Write-Output 'STREAM_SYNTAX_OK'",
            ]
        )
        encoded = base64.b64encode(ps_body.encode("utf-16-le")).decode("ascii")
        proc = subprocess.run(["powershell.exe", "-NoLogo", "-NoProfile", "-EncodedCommand", encoded], capture_output=True, text=True)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertEqual(proc.stdout.strip(), "STREAM_SYNTAX_OK")

    def test_run_ps1_streaming_hash_and_blob_under_windows(self) -> None:
        run_ps1 = Path(__file__).resolve().with_name("run.ps1")
        parent_py = Path(__file__).resolve().with_name("parent_wait.py")
        ps_text = run_ps1.read_text(encoding="utf-8")

        m_hash = re.search(r"^function Hash\([^\n]+\r?$", ps_text, re.MULTILINE)
        m_blob = re.search(r"^function Blob\([^\n]+\r?$", ps_text, re.MULTILINE)
        self.assertIsNotNone(m_hash)
        self.assertIsNotNone(m_blob)

        ps_body = "\n".join(
            [
                "$ErrorActionPreference='Stop'",
                "Set-StrictMode -Version Latest",
                m_hash.group(0),
                m_blob.group(0),
                f"$p='{str(parent_py).replace(chr(39), chr(39)*2)}'",
                "Write-Output ((Hash $p) + ' ' + (Blob $p))",
            ]
        )
        encoded = base64.b64encode(ps_body.encode("utf-16-le")).decode("ascii")
        proc = subprocess.run(["powershell.exe", "-NoLogo", "-NoProfile", "-EncodedCommand", encoded], capture_output=True, text=True)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        got_hash, got_blob = proc.stdout.strip().split(" ")
        self.assertEqual(got_hash, pw.sha256_file(parent_py))
        self.assertEqual(got_blob, pw.git_blob_sha1(parent_py))

    def test_actual_run_ps1_fails_closed_without_issuing_target(self) -> None:
        if pw.Win32Runtime().is_admin():
            self.skipTest("non-admin shell required for ADMIN_REQUIRED fail-closed check")
        run_ps1 = Path(__file__).resolve().with_name("run.ps1")
        rev = subprocess.check_output(["git", "-C", str(REPO_ROOT), "rev-parse", "HEAD"], text=True).strip()
        proc = subprocess.run(
            ["powershell.exe", "-NoLogo", "-NoProfile", "-File", str(run_ps1), "-RecoveryRevision", rev],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        lines = [line for line in proc.stdout.splitlines() if line.strip()]
        self.assertEqual(len(lines), 1, proc.stdout)
        payload = json.loads(lines[0])
        self.assertEqual(payload["status"], "STOP")
        self.assertEqual(payload["reason"], "ADMIN_REQUIRED")
        self.assertFalse(payload["targetBoundaryReached"])
        self.assertFalse(payload["recompiled"])
        self.assertTrue(payload["noReplay"])
        self.assertFalse((REPO_ROOT / ".academiq-local" / "p4-ane-0475").exists())

    def test_shellexecute_cmdline_bound_and_readonly_accounting(self) -> None:
        script = pw.build_shellexecute_script(
            r"C:\AcademIQ\windows-attempt\AcademIQ.Observer.exe",
            "--outer " + ("0" * 32) + " 2 12345 134400000000000000 S-1-5-21-1-2-3-1001",
            r"C:\AcademIQ\windows-attempt",
        )
        encoded = base64.b64encode(script.encode("utf-16-le")).decode("ascii")
        self.assertLess(len(encoded), 4096)

        work = REPO_ROOT / ".academiq-local" / "p4-ane-0470" / ".academiq-local" / "p4-ane-0434"
        if work.is_dir():
            rt = pw.Win32Runtime()
            self.assertTrue(rt.is_acl_protected(str(work)))
            att = work / "windows-attempt"
            self.assertEqual(pw.sha256_file(work / "prepared.json"), pw.EXPECTED_PREPARED_SHA256)
            binding = pw.read_json_bounded(att / "presenter.binding.json")
            pw.verify_presenter_pe(att / "AcademIQ.ANE.exe", binding["bytes"])
            self.assertLess(rt.current_private_bytes(), 30_000_000)


if __name__ == "__main__":
    unittest.main()
