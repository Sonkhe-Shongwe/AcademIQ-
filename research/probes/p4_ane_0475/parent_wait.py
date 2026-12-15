# Source-only proposed thin elevated parent supervisor for no-build EV-0475 recovery.
# Run ONLY after fresh exact owner target admission.
from __future__ import annotations

import argparse
import base64
import ctypes
from ctypes import wintypes
import gc
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import struct
import subprocess
import sys
import time
from typing import Any, Protocol


EXPECTED_CANDIDATE_REVISION = "c0a858e78390e21a9661e95404de30546ceb8d79"
EXPECTED_PREPARED_SHA256 = "dae9512da83672102494a122d1d84dc63993c01f4ea493a0ca3b4976adfb5527"
HOST_HASH = "ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c"
CUSTODY_HASH = "314b8b222f0ca1bd2a09ee3bdc8d2a1fce4dbd8f4ac760e077f1a98b3d224575"
JOURNAL_HASH = "be5d3acae957153fb2a253d0059ba304c4bdd55dd6e10f2ecdea9811756592b3"
OLD_PRESENTER_HASH = "9178acd78ee8faff6044975fbcbc5791b07698a8d6a3acb6451321ddcc40b7e8"
OLD_OBSERVER_HASH = "1d3e30e1ff7de1a0af54debbb8765751861ac07999e29dc1e6955f46d08a840c"
ATTRIBUTION_CLI_BLOB = "bd6629b5869f3b2d509730d141cc201db49bcfe0"
ATTRIBUTION_REPORT_BLOB = "c6a0437bacec6dca9d3ad7d195a7d136a87ed941"

PARENT_CAP = 150_000_000
RESERVE_MIN = 500_000_000
START_HEADROOM = 1_500_000_000
OUTER_DEADLINE_S = 130.0
ENTRY_TIMEOUT_S = 5.0
CREATE_NO_WINDOW = 0x08000000

VALID_ORIGINS = {
    "https://github.com/Sonkhe-Shongwe/AcademIQ-.git",
    "https://github.com/Sonkhe-Shongwe/AcademIQ-",
    "git@github.com:Sonkhe-Shongwe/AcademIQ-.git",
}
RECEIPT_NAMES = (
    "source.pins.json",
    "graph.receipt.json",
    "regression.receipt.json",
    "observer-build.receipt.json",
    "rust-build.receipt.json",
    "post-review/graph.receipt.json",
    "retained.binding.json",
    "affected-source.json",
    "attribution-observer-build.json",
    "presenter-build.json",
)
SOURCE_SCOPE = (
    "src/portable/core",
    "src/portable/workspace",
    "docs/implementation/A5_REQUEST_SCHEMAS.json",
    "research/probes/p4_ane_full_platform",
    "research/probes/p4_ane_auto/driver.cjs",
    "research/probes/p4_ane_startup_recovery/readiness.cjs",
    "research/probes/p4_ane_tray_recovery/admission.cjs",
    "research/probes/p4_ane_auto_recovery/environment.cjs",
    "research/probes/p4_ane_console_recovery/Popup.cs",
    "research/probes/p4_ane_console_recovery/OwnedStdio.cs",
    "research/probes/p4_ane_auto/native/Supervisor.cs",
    "research/probes/p4_ane_auto/native/TraySurface.cs",
    "research/probes/p4_ane_auto/native/TrayMailbox.cs",
)
PRESENTER_SOURCES = (
    "research/probes/p4_ane_console_recovery/Popup.cs",
    "research/probes/p4_ane_console_recovery/OwnedStdio.cs",
    "research/probes/p4_ane_auto/native/Supervisor.cs",
    "research/probes/p4_ane_auto/native/TraySurface.cs",
    "research/probes/p4_ane_auto/native/TrayMailbox.cs",
)
RUNTIME_MARKERS = (
    "outer.claim",
    "outer.entry",
    "parent.ready",
    "outer.ready.json",
    "outer.receipt.json",
    "outer.attribution.json",
    "target.claim.json",
    "target.entry.json",
    "target.receipt.json",
    "stop.request",
    "v16-fixture",
)
JOURNEY_STEPS = (
    "OBSERVER_OPEN",
    "ADMISSION",
    "BOOTSTRAP",
    "PLATFORM_OPEN",
    "FIXTURE_PREPARE",
    "PRESENTER_OPEN",
    "APP_OPEN",
    "SCENARIO",
    "PLATFORM_SETTLE",
    "PRESENTER_SETTLE",
    "RESTART_OPEN",
    "RESTART_CHECK",
    "RESTART_SETTLE",
    "SCENARIO_VERIFY",
    "OBSERVER_FINISH",
    "COMPLETE",
)
OUTER_FAILURES = {
    "STOP_REQUEST",
    "STOP_READ",
    "HEARTBEAT_READ",
    "HEARTBEAT_ROTATION",
    "HEARTBEAT_FILE",
    "HEARTBEAT_CHANGED",
    "HEARTBEAT_JSON",
    "HEARTBEAT_CLOCK",
    "HEARTBEAT_IDENTITY",
    "HEARTBEAT_SCHEMA",
    "HEARTBEAT_AGE",
    "HEARTBEAT_RESOURCE",
    "HEARTBEAT_SEQUENCE",
}
CHANNEL_ROLES = {"generic", "observer", "custody", "journal"}
CHANNEL_STAGES = {"ADMISSION", "SPAWN", "CHILD_ADMISSION", "START", "EXCHANGE", "CLOSE"}
CHANNEL_REASONS = {
    "SPAWN",
    "PIPE",
    "STDERR",
    "PID",
    "CHILD_EXIT",
    "UNEXPECTED_REPLY",
    "FRAME_SIZE",
    "FRAME_LENGTH",
    "START_PROTOCOL",
    "REQUEST_PROTOCOL",
    "ABORTED",
    "WORKER_EXCEPTION",
    "FENCED",
    "TIMEOUT",
    "ADMISSION_EXCEPTION",
    "STATE_CHANGED",
    "SPAWN_STATE",
    "ADMISSION_DENIED",
    "START_STATE",
    "CLOSED",
    "REQUEST_INVALID",
    "REPLY_STATE",
    "REPLY_SIZE",
    "REPLY_INVALID",
    "EXIT_UNCLEAN",
}
OUTER_KEEP_KEYS = (
    "status",
    "reason",
    "failureStage",
    "errorType",
    "hresult",
    "nativeError",
    "hostExitObserved",
    "hostExitCode",
    "forced",
    "assignedBeforeResume",
    "limitedToken",
    "totalProcesses",
    "activeProcesses",
    "limitTerminations",
    "samples",
    "jobPeakBytes",
    "externalPeakBytes",
    "minimumReserveBytes",
)


class GateError(Exception):
    """Coded fail-closed guard exception."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


def need(ok: bool, code: str) -> None:
    """Raise GateError(code) when predicate fails."""
    if not ok:
        raise GateError(code)


def sha256_file(path: str | Path) -> str:
    """Stream SHA-256 hex digest in fixed 64 KiB chunks."""
    digest = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def git_blob_sha1(path: str | Path) -> str:
    """Stream Git blob SHA-1 digest in fixed 64 KiB chunks."""
    size = os.path.getsize(path)
    digest = hashlib.sha1()
    digest.update(f"blob {size}\0".encode("ascii"))
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def save_exclusive(path: str | Path, text: str) -> None:
    """Atomically create a new UTF-8 file with O_EXCL and fsync."""
    data = text.encode("utf-8")
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL
    if hasattr(os, "O_BINARY"):
        flags |= os.O_BINARY
    fd = os.open(str(path), flags, 0o600)
    try:
        view = memoryview(data)
        written = 0
        while written < len(data):
            written += os.write(fd, view[written:])
        os.fsync(fd)
    finally:
        os.close(fd)


def read_json_bounded(path: str | Path, max_bytes: int = 1048576) -> Any:
    """Read a UTF-8 JSON file up to max_bytes."""
    need(os.path.isfile(path) and os.path.getsize(path) <= max_bytes, "JSON_SIZE")
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def verify_presenter_pe(path: str | Path, expected_bytes: int) -> None:
    """Validate x64 PE32+ Windows GUI subsystem (2) on presenter executable."""
    size = os.path.getsize(path)
    need(size == expected_bytes and size >= 128, "PRESENTER_PE")
    with open(path, "rb") as f:
        dos = f.read(64)
        need(len(dos) == 64 and dos[:2] == b"MZ", "PRESENTER_PE")
        pe_off = struct.unpack_from("<i", dos, 60)[0]
        need(64 <= pe_off <= size - 94, "PRESENTER_PE")
        f.seek(pe_off)
        pe_hdr = f.read(94)
        need(len(pe_hdr) == 94, "PRESENTER_PE")
    sig, machine = struct.unpack_from("<IH", pe_hdr, 0)
    opt_size = struct.unpack_from("<H", pe_hdr, 20)[0]
    # Offset 24 is start of OptionalHeader; Subsystem is OptionalHeader + 68 = PE + 92.
    magic_2 = struct.unpack_from("<H", pe_hdr, 24)[0]
    subsystem = struct.unpack_from("<H", pe_hdr, 92)[0]
    need(
        sig == 0x00004550
        and machine == 0x8664
        and opt_size >= 70
        and magic_2 == 0x020B
        and subsystem == 2,
        "PRESENTER_PE",
    )


def build_shellexecute_script(exe: str, arg: str, work_dir: str) -> str:
    """Build an injection-safe PowerShell snippet to invoke Explorer ShellExecute."""
    b_exe = base64.b64encode(exe.encode("utf-8")).decode("ascii")
    b_arg = base64.b64encode(arg.encode("utf-8")).decode("ascii")
    b_dir = base64.b64encode(work_dir.encode("utf-8")).decode("ascii")
    return (
        "$ErrorActionPreference='Stop';"
        f"$exe=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('{b_exe}'));"
        f"$arg=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('{b_arg}'));"
        f"$dir=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('{b_dir}'));"
        "$shell=New-Object -ComObject Shell.Application;"
        "$hwnd=0;$desktop=$shell.Windows().FindWindowSW(0,0,8,[ref]$hwnd,1);"
        "if($null -eq $desktop -or $hwnd -eq 0){throw 'DESKTOP_SHELL'};"
        "$app=$desktop.Document.Application;"
        "if($null -eq $app){throw 'DESKTOP_APPLICATION'};"
        "$app.ShellExecute($exe,$arg,$dir,'open',1)"
    )


def validate_target_failure(raw_obj: Any, nonce: str, host_pid: int) -> dict[str, Any] | None:
    """Project bounded, allowlisted inner failure fields from target.receipt.json."""
    if not isinstance(raw_obj, dict):
        return None
    status = raw_obj.get("status")
    t_nonce = raw_obj.get("nonce")
    t_pid = raw_obj.get("hostPid")
    reason = raw_obj.get("reason")
    if (
        status != "STOP"
        or t_nonce != nonce
        or type(t_pid) is not int
        or t_pid <= 0
        or t_pid != host_pid
        or not isinstance(reason, str)
        or not re.fullmatch(r"[A-Z_]{1,64}", reason)
    ):
        return None
    out: dict[str, Any] = {"status": "STOP", "reason": reason}
    jf = raw_obj.get("journeyFailure")
    if isinstance(jf, dict):
        stage = jf.get("stage")
        completed = jf.get("completed")
        if (
            isinstance(stage, str)
            and type(completed) is int
            and 0 <= completed < len(JOURNEY_STEPS)
            and stage == JOURNEY_STEPS[completed]
        ):
            out["journeyFailure"] = {"stage": stage, "completed": completed}
    of = raw_obj.get("outerFailure")
    if isinstance(of, str) and of in OUTER_FAILURES:
        out["outerFailure"] = of
    cf = raw_obj.get("channelFault")
    if isinstance(cf, dict):
        role = cf.get("role")
        c_stage = cf.get("stage")
        c_reason = cf.get("reason")
        if (
            isinstance(role, str)
            and isinstance(c_stage, str)
            and isinstance(c_reason, str)
            and role in CHANNEL_ROLES
            and c_stage in CHANNEL_STAGES
            and c_reason in CHANNEL_REASONS
        ):
            out["channelFault"] = {"role": role, "stage": c_stage, "reason": c_reason}
    return out


class WrapperHandle(Protocol):
    """Opened Stage-1 wrapper process abstraction for verified absence."""

    def born_filetime(self) -> int: ...

    def wait(self, timeout_ms: int) -> bool: ...

    def exit_code(self) -> int: ...

    def close(self) -> None: ...


class HelperHandle(Protocol):
    """Opened helper process abstraction for testability."""

    @property
    def pid(self) -> int: ...

    def session_id(self) -> int: ...

    def born_filetime(self) -> int: ...

    def image_path(self) -> str: ...

    def wait(self, timeout_ms: int) -> bool: ...

    def exit_code(self) -> int: ...

    def kill(self) -> None: ...

    def close(self) -> None: ...


class RuntimeBackend(Protocol):
    """OS/process dependency boundary for zero-effect unit testing."""

    @property
    def platform(self) -> str: ...

    @property
    def is_64bit(self) -> bool: ...

    def is_admin(self) -> bool: ...

    def is_interactive(self) -> bool: ...

    def current_pid(self) -> int: ...

    def current_session_id(self) -> int: ...

    def current_born_filetime(self) -> int: ...

    def current_user_sid(self) -> str: ...

    def current_utc_filetime(self) -> int: ...

    def current_private_bytes(self) -> int: ...

    def available_physical_bytes(self) -> int: ...

    def is_path_plain(self, path: str) -> bool: ...

    def is_acl_protected(self, path: str) -> bool: ...

    def run_git(self, repo_root: str | None, args: list[str]) -> tuple[int, str]: ...

    def shell_execute_observer(self, exe: str, arg: str, work_dir: str) -> None: ...

    def open_wrapper(self, pid: int) -> WrapperHandle: ...

    def open_helper(self, pid: int) -> HelperHandle: ...

    def run_node_json(
        self,
        node_exe: str,
        args: list[str],
        cwd: str,
        timeout_s: float = 10.0,
        max_stdout: int = 8192,
    ) -> dict[str, Any]: ...

    def monotonic(self) -> float: ...

    def sleep(self, seconds: float) -> None: ...


class _MEMORYSTATUSEX(ctypes.Structure):
    _fields_ = [
        ("dwLength", wintypes.DWORD),
        ("dwMemoryLoad", wintypes.DWORD),
        ("ullTotalPhys", ctypes.c_uint64),
        ("ullAvailPhys", ctypes.c_uint64),
        ("ullTotalPageFile", ctypes.c_uint64),
        ("ullAvailPageFile", ctypes.c_uint64),
        ("ullTotalVirtual", ctypes.c_uint64),
        ("ullAvailVirtual", ctypes.c_uint64),
        ("ullAvailExtendedVirtual", ctypes.c_uint64),
    ]


class _PROCESS_MEMORY_COUNTERS_EX(ctypes.Structure):
    _fields_ = [
        ("cb", wintypes.DWORD),
        ("PageFaultCount", wintypes.DWORD),
        ("PeakWorkingSetSize", ctypes.c_size_t),
        ("WorkingSetSize", ctypes.c_size_t),
        ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
        ("QuotaPagedPoolUsage", ctypes.c_size_t),
        ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
        ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
        ("PagefileUsage", ctypes.c_size_t),
        ("PeakPagefileUsage", ctypes.c_size_t),
        ("PrivateUsage", ctypes.c_size_t),
    ]


class _USEROBJECTFLAGS(ctypes.Structure):
    _fields_ = [
        ("fInherit", wintypes.BOOL),
        ("fReserved", wintypes.BOOL),
        ("dwFlags", wintypes.DWORD),
    ]


class _SID_AND_ATTRIBUTES(ctypes.Structure):
    _fields_ = [
        ("Sid", ctypes.c_void_p),
        ("Attributes", wintypes.DWORD),
    ]


class _TOKEN_USER(ctypes.Structure):
    _fields_ = [("User", _SID_AND_ATTRIBUTES)]


if sys.platform == "win32":
    _k32 = ctypes.WinDLL("kernel32", use_last_error=True)
    _adv = ctypes.WinDLL("advapi32", use_last_error=True)
    _u32 = ctypes.WinDLL("user32", use_last_error=True)
    _sh32 = ctypes.WinDLL("shell32", use_last_error=True)

    _k32.GetCurrentProcess.restype = wintypes.HANDLE
    _k32.GetCurrentProcessId.restype = wintypes.DWORD
    _k32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
    _k32.OpenProcess.restype = wintypes.HANDLE
    _k32.CloseHandle.argtypes = [wintypes.HANDLE]
    _k32.CloseHandle.restype = wintypes.BOOL
    _k32.LocalFree.argtypes = [ctypes.c_void_p]
    _k32.LocalFree.restype = ctypes.c_void_p
    _k32.GlobalAlloc.argtypes = [wintypes.UINT, ctypes.c_size_t]
    _k32.GlobalAlloc.restype = ctypes.c_void_p
    _k32.GlobalFree.argtypes = [ctypes.c_void_p]
    _k32.GlobalFree.restype = ctypes.c_void_p
    _k32.GlobalLock.argtypes = [ctypes.c_void_p]
    _k32.GlobalLock.restype = ctypes.c_void_p
    _k32.GlobalUnlock.argtypes = [ctypes.c_void_p]
    _k32.GlobalUnlock.restype = wintypes.BOOL
    _k32.GetFileAttributesW.argtypes = [wintypes.LPCWSTR]
    _k32.GetFileAttributesW.restype = wintypes.DWORD
    _k32.ProcessIdToSessionId.argtypes = [wintypes.DWORD, ctypes.POINTER(wintypes.DWORD)]
    _k32.ProcessIdToSessionId.restype = wintypes.BOOL
    _k32.GetProcessTimes.argtypes = [
        wintypes.HANDLE,
        ctypes.POINTER(wintypes.FILETIME),
        ctypes.POINTER(wintypes.FILETIME),
        ctypes.POINTER(wintypes.FILETIME),
        ctypes.POINTER(wintypes.FILETIME),
    ]
    _k32.GetProcessTimes.restype = wintypes.BOOL
    _k32.GetSystemTimeAsFileTime.argtypes = [ctypes.POINTER(wintypes.FILETIME)]
    _k32.GetSystemTimeAsFileTime.restype = None
    _k32.K32GetProcessMemoryInfo.argtypes = [wintypes.HANDLE, ctypes.c_void_p, wintypes.DWORD]
    _k32.K32GetProcessMemoryInfo.restype = wintypes.BOOL
    _k32.GlobalMemoryStatusEx.argtypes = [ctypes.POINTER(_MEMORYSTATUSEX)]
    _k32.GlobalMemoryStatusEx.restype = wintypes.BOOL
    _k32.QueryFullProcessImageNameW.argtypes = [
        wintypes.HANDLE,
        wintypes.DWORD,
        wintypes.LPWSTR,
        ctypes.POINTER(wintypes.DWORD),
    ]
    _k32.QueryFullProcessImageNameW.restype = wintypes.BOOL
    _k32.WaitForSingleObject.argtypes = [wintypes.HANDLE, wintypes.DWORD]
    _k32.WaitForSingleObject.restype = wintypes.DWORD
    _k32.GetExitCodeProcess.argtypes = [wintypes.HANDLE, ctypes.POINTER(wintypes.DWORD)]
    _k32.GetExitCodeProcess.restype = wintypes.BOOL
    _k32.TerminateProcess.argtypes = [wintypes.HANDLE, wintypes.UINT]
    _k32.TerminateProcess.restype = wintypes.BOOL

    _adv.OpenProcessToken.argtypes = [
        wintypes.HANDLE,
        wintypes.DWORD,
        ctypes.POINTER(wintypes.HANDLE),
    ]
    _adv.OpenProcessToken.restype = wintypes.BOOL
    _adv.GetTokenInformation.argtypes = [
        wintypes.HANDLE,
        ctypes.c_int,
        ctypes.c_void_p,
        wintypes.DWORD,
        ctypes.POINTER(wintypes.DWORD),
    ]
    _adv.GetTokenInformation.restype = wintypes.BOOL
    _adv.ConvertSidToStringSidW.argtypes = [ctypes.c_void_p, ctypes.POINTER(wintypes.LPWSTR)]
    _adv.ConvertSidToStringSidW.restype = wintypes.BOOL
    _adv.GetNamedSecurityInfoW.argtypes = [
        wintypes.LPCWSTR,
        ctypes.c_int,
        wintypes.DWORD,
        ctypes.c_void_p,
        ctypes.c_void_p,
        ctypes.c_void_p,
        ctypes.c_void_p,
        ctypes.POINTER(ctypes.c_void_p),
    ]
    _adv.GetNamedSecurityInfoW.restype = wintypes.DWORD
    _adv.GetSecurityDescriptorControl.argtypes = [
        ctypes.c_void_p,
        ctypes.POINTER(wintypes.WORD),
        ctypes.POINTER(wintypes.DWORD),
    ]
    _adv.GetSecurityDescriptorControl.restype = wintypes.BOOL

    _u32.GetProcessWindowStation.argtypes = []
    _u32.GetProcessWindowStation.restype = wintypes.HANDLE
    _u32.GetUserObjectInformationW.argtypes = [
        wintypes.HANDLE,
        ctypes.c_int,
        ctypes.c_void_p,
        wintypes.DWORD,
        ctypes.POINTER(wintypes.DWORD),
    ]
    _u32.GetUserObjectInformationW.restype = wintypes.BOOL
    _u32.OpenClipboard.argtypes = [wintypes.HWND]
    _u32.OpenClipboard.restype = wintypes.BOOL
    _u32.EmptyClipboard.argtypes = []
    _u32.EmptyClipboard.restype = wintypes.BOOL
    _u32.SetClipboardData.argtypes = [wintypes.UINT, ctypes.c_void_p]
    _u32.SetClipboardData.restype = ctypes.c_void_p
    _u32.CloseClipboard.argtypes = []
    _u32.CloseClipboard.restype = wintypes.BOOL

    _sh32.IsUserAnAdmin.argtypes = []
    _sh32.IsUserAnAdmin.restype = wintypes.BOOL


def _ft_to_int(ft: wintypes.FILETIME) -> int:
    return (int(ft.dwHighDateTime) << 32) | int(ft.dwLowDateTime)


def copy_to_clipboard_best_effort(text: str) -> None:
    """Best-effort UTF-16LE clipboard copy using Win32 APIs without spawning PowerShell."""
    if sys.platform != "win32":
        return
    try:
        data = text.encode("utf-16-le") + b"\x00\x00"
        hmem = _k32.GlobalAlloc(0x0002, len(data))
        if not hmem:
            return
        ptr = _k32.GlobalLock(hmem)
        if not ptr:
            _k32.GlobalFree(hmem)
            return
        try:
            ctypes.memmove(ptr, data, len(data))
        finally:
            _k32.GlobalUnlock(hmem)
        if not _u32.OpenClipboard(None):
            _k32.GlobalFree(hmem)
            return
        try:
            _u32.EmptyClipboard()
            if not _u32.SetClipboardData(13, hmem):
                _k32.GlobalFree(hmem)
        finally:
            _u32.CloseClipboard()
    except Exception:
        pass


class Win32WrapperHandle:
    """Query/synchronize handle for verifying Stage-1 wrapper exit."""

    def __init__(self, pid: int) -> None:
        self._pid = pid
        # SYNCHRONIZE (0x00100000) | PROCESS_QUERY_LIMITED_INFORMATION (0x1000)
        self._handle = _k32.OpenProcess(0x00101000, False, pid)
        need(bool(self._handle), "WRAPPER_IDENTITY")

    def born_filetime(self) -> int:
        c, e, k, u = (wintypes.FILETIME(), wintypes.FILETIME(), wintypes.FILETIME(), wintypes.FILETIME())
        need(bool(_k32.GetProcessTimes(self._handle, ctypes.byref(c), ctypes.byref(e), ctypes.byref(k), ctypes.byref(u))), "WRAPPER_IDENTITY")
        return _ft_to_int(c)

    def wait(self, timeout_ms: int) -> bool:
        res = _k32.WaitForSingleObject(self._handle, timeout_ms)
        if res == 0:
            return True
        if res == 258:
            return False
        raise GateError("WRAPPER_WAIT")

    def exit_code(self) -> int:
        code = wintypes.DWORD(0)
        need(bool(_k32.GetExitCodeProcess(self._handle, ctypes.byref(code))), "WRAPPER_EXIT_NONZERO")
        return int(code.value)

    def close(self) -> None:
        if self._handle:
            _k32.CloseHandle(self._handle)
            self._handle = None


class Win32HelperHandle:
    """Opened helper process handle with limited query/sync/terminate rights."""

    def __init__(self, pid: int) -> None:
        self._pid = pid
        # SYNCHRONIZE (0x00100000) | PROCESS_QUERY_LIMITED_INFORMATION (0x1000) | PROCESS_TERMINATE (0x0001)
        self._handle = _k32.OpenProcess(0x00101001, False, pid)
        need(bool(self._handle), "HELPER_IDENTITY")

    @property
    def pid(self) -> int:
        return self._pid

    def session_id(self) -> int:
        sid = wintypes.DWORD(0)
        need(bool(_k32.ProcessIdToSessionId(self._pid, ctypes.byref(sid))), "HELPER_IDENTITY")
        return int(sid.value)

    def born_filetime(self) -> int:
        c, e, k, u = (wintypes.FILETIME(), wintypes.FILETIME(), wintypes.FILETIME(), wintypes.FILETIME())
        need(bool(_k32.GetProcessTimes(self._handle, ctypes.byref(c), ctypes.byref(e), ctypes.byref(k), ctypes.byref(u))), "HELPER_IDENTITY")
        return _ft_to_int(c)

    def image_path(self) -> str:
        buf = ctypes.create_unicode_buffer(32768)
        size = wintypes.DWORD(len(buf))
        need(bool(_k32.QueryFullProcessImageNameW(self._handle, 0, buf, ctypes.byref(size))), "HELPER_IDENTITY")
        return buf.value

    def wait(self, timeout_ms: int) -> bool:
        res = _k32.WaitForSingleObject(self._handle, timeout_ms)
        if res == 0:
            return True
        if res == 258:
            return False
        raise GateError("HELPER_WAIT")

    def exit_code(self) -> int:
        code = wintypes.DWORD(0)
        need(bool(_k32.GetExitCodeProcess(self._handle, ctypes.byref(code))), "OUTER_STOP")
        return int(code.value)

    def kill(self) -> None:
        _k32.TerminateProcess(self._handle, 1)

    def close(self) -> None:
        if self._handle:
            _k32.CloseHandle(self._handle)
            self._handle = None


class Win32Runtime:
    """Default Windows 10/11 x64 stdlib + Win32 ctypes runtime."""

    @property
    def platform(self) -> str:
        return sys.platform

    @property
    def is_64bit(self) -> bool:
        return sys.maxsize > 2**32

    def is_admin(self) -> bool:
        return bool(_sh32.IsUserAnAdmin())

    def is_interactive(self) -> bool:
        hwinsta = _u32.GetProcessWindowStation()
        if not hwinsta:
            return False
        flags = _USEROBJECTFLAGS()
        needed = wintypes.DWORD(0)
        if not _u32.GetUserObjectInformationW(hwinsta, 1, ctypes.byref(flags), ctypes.sizeof(flags), ctypes.byref(needed)):
            return False
        return (flags.dwFlags & 0x0001) != 0

    def current_pid(self) -> int:
        return int(_k32.GetCurrentProcessId())

    def current_session_id(self) -> int:
        sid = wintypes.DWORD(0)
        need(bool(_k32.ProcessIdToSessionId(self.current_pid(), ctypes.byref(sid))), "PARENT_RESOURCE")
        return int(sid.value)

    def current_born_filetime(self) -> int:
        c, e, k, u = (wintypes.FILETIME(), wintypes.FILETIME(), wintypes.FILETIME(), wintypes.FILETIME())
        need(bool(_k32.GetProcessTimes(_k32.GetCurrentProcess(), ctypes.byref(c), ctypes.byref(e), ctypes.byref(k), ctypes.byref(u))), "PARENT_RESOURCE")
        return _ft_to_int(c)

    def current_user_sid(self) -> str:
        token = wintypes.HANDLE()
        need(bool(_adv.OpenProcessToken(_k32.GetCurrentProcess(), 0x0008, ctypes.byref(token))), "ADMIN_REQUIRED")
        try:
            needed = wintypes.DWORD(0)
            _adv.GetTokenInformation(token, 1, None, 0, ctypes.byref(needed))
            need(0 < needed.value <= 65536, "ADMIN_REQUIRED")
            buf = ctypes.create_string_buffer(needed.value)
            need(bool(_adv.GetTokenInformation(token, 1, buf, needed.value, ctypes.byref(needed))), "ADMIN_REQUIRED")
            user = ctypes.cast(buf, ctypes.POINTER(_TOKEN_USER)).contents
            str_ptr = wintypes.LPWSTR()
            need(bool(_adv.ConvertSidToStringSidW(user.User.Sid, ctypes.byref(str_ptr))), "ADMIN_REQUIRED")
            try:
                return ctypes.wstring_at(str_ptr)
            finally:
                _k32.LocalFree(str_ptr)
        finally:
            _k32.CloseHandle(token)

    def current_utc_filetime(self) -> int:
        ft = wintypes.FILETIME()
        _k32.GetSystemTimeAsFileTime(ctypes.byref(ft))
        return _ft_to_int(ft)

    def current_private_bytes(self) -> int:
        c = _PROCESS_MEMORY_COUNTERS_EX()
        c.cb = ctypes.sizeof(c)
        need(bool(_k32.K32GetProcessMemoryInfo(_k32.GetCurrentProcess(), ctypes.byref(c), c.cb)), "PARENT_RESOURCE")
        return int(c.PrivateUsage)

    def available_physical_bytes(self) -> int:
        m = _MEMORYSTATUSEX()
        m.dwLength = ctypes.sizeof(m)
        need(bool(_k32.GlobalMemoryStatusEx(ctypes.byref(m))), "PARENT_RESOURCE")
        return int(m.ullAvailPhys)

    def is_path_plain(self, path: str) -> bool:
        if not isinstance(path, str) or not path.strip() or not os.path.isabs(path):
            return False
        current = os.path.abspath(path)
        while True:
            attrs = _k32.GetFileAttributesW(current)
            if attrs == 0xFFFFFFFF or (attrs & 0x0400) != 0:
                return False
            parent = os.path.dirname(current)
            if not parent or parent == current:
                break
            current = parent
        return True

    def is_acl_protected(self, path: str) -> bool:
        psd = ctypes.c_void_p()
        rc = _adv.GetNamedSecurityInfoW(path, 1, 4, None, None, None, None, ctypes.byref(psd))
        if rc != 0 or not psd:
            return False
        try:
            control = wintypes.WORD(0)
            rev = wintypes.DWORD(0)
            if not _adv.GetSecurityDescriptorControl(psd, ctypes.byref(control), ctypes.byref(rev)):
                return False
            # SE_DACL_PROTECTED = 0x1000
            return (control.value & 0x1000) != 0
        finally:
            _k32.LocalFree(psd)

    def run_git(self, repo_root: str | None, args: list[str]) -> tuple[int, str]:
        cmd = ["git"] + (["-C", repo_root] if repo_root else []) + args
        proc = subprocess.run(cmd, capture_output=True, text=True, creationflags=CREATE_NO_WINDOW, check=False)
        return proc.returncode, proc.stdout

    def shell_execute_observer(self, exe: str, arg: str, work_dir: str) -> None:
        script = build_shellexecute_script(exe, arg, work_dir)
        encoded = base64.b64encode(script.encode("utf-16-le")).decode("ascii")
        ps = os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
        proc = subprocess.run(
            [ps, "-NoLogo", "-NoProfile", "-EncodedCommand", encoded],
            capture_output=True,
            text=True,
            timeout=15,
            creationflags=CREATE_NO_WINDOW,
            check=False,
        )
        need(proc.returncode == 0, "EXPLORER_OPEN")

    def open_wrapper(self, pid: int) -> WrapperHandle:
        return Win32WrapperHandle(pid)

    def open_helper(self, pid: int) -> HelperHandle:
        return Win32HelperHandle(pid)

    def run_node_json(
        self,
        node_exe: str,
        args: list[str],
        cwd: str,
        timeout_s: float = 10.0,
        max_stdout: int = 8192,
    ) -> dict[str, Any]:
        env = {"SystemRoot": os.environ.get("SystemRoot", r"C:\Windows")}
        proc = subprocess.run(
            [node_exe, *args],
            cwd=cwd,
            env=env,
            capture_output=True,
            text=True,
            timeout=timeout_s,
            creationflags=CREATE_NO_WINDOW,
            check=False,
        )
        need(proc.returncode == 0 and len(proc.stdout) <= max_stdout and len(proc.stderr) == 0, "NODE_TOOL_FAILED")
        return json.loads(proc.stdout)

    def monotonic(self) -> float:
        return time.monotonic()

    def sleep(self, seconds: float) -> None:
        time.sleep(seconds)


def _check_plain(rt: RuntimeBackend, path: str) -> None:
    need(bool(path) and os.path.isabs(path), "PATH_SCALAR")
    need(rt.is_path_plain(path), "REPARSE_PATH")


def _verify_job_receipt(job: Any) -> bool:
    return (
        isinstance(job, dict)
        and job.get("exitCode") == 0
        and job.get("activeProcesses") == 0
        and job.get("assignedBeforeResume") is True
        and isinstance(job.get("minimumReserveBytes"), int)
        and job["minimumReserveBytes"] >= RESERVE_MIN
        and job.get("requestedJobBytes") == 1_000_000_000
        and isinstance(job.get("effectiveJobBytes"), int)
        and isinstance(job.get("peakJobBytes"), int)
        and job["peakJobBytes"] <= job["effectiveJobBytes"] <= 1_000_000_000
    )


def verify_wrapper_absence(
    rt: RuntimeBackend,
    work_dir: str,
    wrapper_pid: int,
    wrapper_born: int,
    timeout_ms: int = 15000,
) -> dict[str, Any]:
    """Bind to Stage-1 wrapper PID/start-time, signal attachment, and wait for exit."""
    need(
        type(wrapper_pid) is int and wrapper_pid > 0 and type(wrapper_born) is int and wrapper_born > 0,
        "WRAPPER_ARGS",
    )
    attached_path = os.path.join(work_dir, "parent.attached")
    need(not os.path.exists(attached_path), "ATTEMPT_EXISTS_NO_REPLAY")
    wrapper = rt.open_wrapper(wrapper_pid)
    try:
        need(wrapper.born_filetime() == wrapper_born, "WRAPPER_IDENTITY")
        save_exclusive(attached_path, f"{wrapper_pid} {wrapper_born}")
        need(wrapper.wait(timeout_ms), "WRAPPER_STILL_ALIVE")
        need(wrapper.exit_code() == 0, "WRAPPER_EXIT_NONZERO")
        return {"verified": True, "exitCode": 0, "handleSignaled": True}
    finally:
        wrapper.close()


def run_parent(
    candidate_revision: str,
    prepared_sha256: str,
    work_dir: str,
    repo_root: str,
    wrapper_pid: int,
    wrapper_born: int,
    rt: RuntimeBackend | None = None,
    wrapper_timeout_ms: int = 15000,
) -> dict[str, Any]:
    """Execute wrapper-absence handshake, preflight, Explorer-launched wait, and reconciliation."""
    rt = rt or Win32Runtime()
    stage = "PREFLIGHT"
    step = "ADMIN"
    issued = False
    owned = False
    helper: HelperHandle | None = None
    work: str | None = None
    attempt_dir: str | None = None
    nonce: str | None = None
    wrapper_absence: dict[str, Any] | None = None
    parent_gate: dict[str, Any] | None = None
    hashes: dict[str, str] = {}
    source_dir: str | None = None

    try:
        need(rt.platform == "win32" and rt.is_64bit and rt.is_interactive() and rt.is_admin(), "ADMIN_REQUIRED")
        step = "REVISION"
        need(bool(re.fullmatch(r"[a-f0-9]{40}", candidate_revision)) and candidate_revision == EXPECTED_CANDIDATE_REVISION, "REVISION")
        step = "PRIMARY_CLONE"
        rc, top_out = rt.run_git(repo_root, ["rev-parse", "--show-toplevel"])
        top_lines = [x for x in top_out.splitlines() if x]
        need(rc == 0 and len(top_lines) == 1, "PRIMARY_CLONE")
        root = os.path.abspath(top_lines[0])
        need(os.path.normcase(root) == os.path.normcase(os.path.abspath(repo_root)), "PRIMARY_CLONE")
        step = "REPOSITORY"
        rc, origin_out = rt.run_git(root, ["remote", "get-url", "origin"])
        origin_lines = [x for x in origin_out.splitlines() if x]
        need(rc == 0 and len(origin_lines) == 1 and origin_lines[0] in VALID_ORIGINS, "REPOSITORY")
        rc, _ = rt.run_git(root, ["merge-base", "--is-ancestor", candidate_revision, "origin/main"])
        need(rc == 0, "REVISION_NOT_PUBLISHED")

        step = "ATTEMPT_CUSTODY"
        work = os.path.abspath(work_dir)
        attempt_dir = os.path.join(work, "windows-attempt")
        source_dir = os.path.join(attempt_dir, "source")
        _check_plain(rt, work)
        _check_plain(rt, attempt_dir)
        _check_plain(rt, source_dir)
        _check_plain(rt, os.path.join(attempt_dir, "tmp"))
        need(rt.is_acl_protected(work), "WORKSPACE_ACL")

        step = "WRAPPER_ABSENCE"
        wrapper_absence = verify_wrapper_absence(rt, work, wrapper_pid, wrapper_born, wrapper_timeout_ms)

        step = "PREPARED_RECEIPTS"
        prep_path = os.path.join(work, "prepared.json")
        _check_plain(rt, prep_path)
        need(
            bool(re.fullmatch(r"[a-f0-9]{64}", prepared_sha256))
            and prepared_sha256 == EXPECTED_PREPARED_SHA256
            and sha256_file(prep_path) == prepared_sha256,
            "PREPARED_PIN",
        )
        prep = read_json_bounded(prep_path)
        launch_path = os.path.join(work, "launch.ps1")
        _check_plain(rt, launch_path)
        rc, launch_pin_out = rt.run_git(root, ["rev-parse", f"{candidate_revision}:research/probes/p4_ane_0467/launch.ps1"])
        launch_pin = launch_pin_out.strip()
        need(rc == 0 and launch_pin == prep.get("launchBlob") and git_blob_sha1(launch_path) == launch_pin, "LAUNCH_PIN")
        need(
            prep.get("status") == "PREPARED"
            and prep.get("revision") == candidate_revision
            and prep.get("offlineBuildVerified") is True
            and prep.get("historicalRegressionPassed") is True
            and prep.get("rightsAndCacheVerified") is True,
            "BUILD_RECEIPT",
        )
        r_hashes = prep.get("receiptHashes")
        need(isinstance(r_hashes, dict) and len(r_hashes) == len(RECEIPT_NAMES), "BUILD_RECEIPT_INVENTORY")
        for name in RECEIPT_NAMES:
            p = os.path.join(work, name)
            _check_plain(rt, p)
            need(sha256_file(p) == r_hashes.get(name), "BUILD_RECEIPT_PIN")

        step = "AFFECTED_EVIDENCE"
        ev = read_json_bounded(os.path.join(work, "affected-source.json"))
        need(
            ev.get("revision") == candidate_revision
            and ev.get("status") == "SYNTHETIC_SCOPE_VERIFIED"
            and ev.get("nativeAcceptance") is False
            and ev.get("historicalRegressionChecks") == 68
            and ev.get("newSyntheticChecks") == 34
            and ev.get("attributionProjectionChecks") == 11
            and ev.get("presenterPeChecks") == 11
            and ev.get("spawnOptionChecks") == 10
            and ev.get("targetSourcePins") == 125
            and ev.get("sourcePinsSha256") == r_hashes["source.pins.json"],
            "AFFECTED_EVIDENCE",
        )
        ev_pins = ev.get("pins")
        need(isinstance(ev_pins, dict) and len(ev_pins) == 35, "AFFECTED_EVIDENCE_INVENTORY")
        for rel, expected_blob in ev_pins.items():
            rc, pin_out = rt.run_git(root, ["rev-parse", f"{candidate_revision}:{rel}"])
            need(rc == 0 and pin_out.strip() == expected_blob, "AFFECTED_EVIDENCE_PIN")

        step = "SOURCE_PINS"
        rc, tree_out = rt.run_git(root, ["ls-tree", "-r", candidate_revision, "--", *SOURCE_SCOPE])
        tree_lines = [x for x in tree_out.splitlines() if x]
        need(rc == 0 and len(tree_lines) == 125, "SOURCE_TREE")
        expected_sources: dict[str, str] = {}
        for line in tree_lines:
            m = re.fullmatch(r"100644 blob ([a-f0-9]{40})\t([A-Za-z0-9_./-]+)", line)
            need(m is not None, "SOURCE_ENTRY")
            blob_hash, rel = m.group(1), m.group(2)
            need(".." not in rel.split("/") and rel not in expected_sources, "SOURCE_SCOPE")
            expected_sources[rel] = blob_hash
            p = os.path.join(source_dir, rel)
            _check_plain(rt, p)
            need(git_blob_sha1(p) == blob_hash, "SOURCE_PIN")
        actual_count = 0
        for dirpath, _, filenames in os.walk(source_dir):
            for fn in filenames:
                full = os.path.join(dirpath, fn)
                _check_plain(rt, full)
                rel = os.path.relpath(full, source_dir).replace("\\", "/")
                need(rel in expected_sources, "SOURCE_INVENTORY")
                actual_count += 1
        need(actual_count == len(expected_sources), "SOURCE_INVENTORY")

        step = "BINARY_PINS"
        names = {
            "host": "node.exe",
            "observer": "AcademIQ.Observer.exe",
            "custody": "v16_custody_worker.exe",
            "journal": "ane_journal_worker.exe",
            "presenter": "AcademIQ.ANE.exe",
        }
        prep_hashes = prep.get("hashes", {})
        for k, fn in names.items():
            p = os.path.join(attempt_dir, fn)
            _check_plain(rt, p)
            h = sha256_file(p)
            need(h == prep_hashes.get(k), "BINARY_PIN")
            hashes[k] = h
        need(hashes["host"] == HOST_HASH and hashes["presenter"] != OLD_PRESENTER_HASH, "RETAINED_BINARY_PIN")
        need(hashes["custody"] == CUSTODY_HASH and hashes["journal"] == JOURNAL_HASH and hashes["observer"] != OLD_OBSERVER_HASH, "OBSERVER_BUILD_BINDING")

        build = read_json_bounded(os.path.join(work, "attribution-observer-build.json"))
        need(build.get("revision") == candidate_revision and build.get("binarySha256") == hashes["observer"] and _verify_job_receipt(build.get("job")), "OBSERVER_BUILD_BINDING")
        for key_name, hash_field in (("attribution-observer.log", "logSha256"), ("attribution-observer.log.job.json", "jobReceiptSha256")):
            p = os.path.join(work, key_name)
            _check_plain(rt, p)
            need(sha256_file(p) == build.get(hash_field), "OBSERVER_BUILD_LOG")
        for src_name in ("research/probes/p4_ane_full_platform/OuterJob.cs", "research/probes/p4_ane_full_platform/ProcessObserver.cs"):
            need(build.get("sourcePins", {}).get(src_name) == expected_sources[src_name], "OBSERVER_BUILD_SOURCE")

        step = "PRESENTER_BUILD_BINDING"
        pb = read_json_bounded(os.path.join(work, "presenter-build.json"))
        need(pb.get("revision") == candidate_revision and pb.get("binarySha256") == hashes["presenter"] and _verify_job_receipt(pb.get("job")), "PRESENTER_BUILD_BINDING")
        for key_name, hash_field in (("presenter.log", "logSha256"), ("presenter.log.job.json", "jobReceiptSha256")):
            p = os.path.join(work, key_name)
            _check_plain(rt, p)
            need(sha256_file(p) == pb.get(hash_field), "PRESENTER_BUILD_LOG")
        pb_pins = pb.get("sourcePins", {})
        need(isinstance(pb_pins, dict) and len(pb_pins) == len(PRESENTER_SOURCES), "PRESENTER_BUILD_SOURCE")
        for src_name in PRESENTER_SOURCES:
            need(pb_pins.get(src_name) == expected_sources[src_name], "PRESENTER_BUILD_SOURCE")
        binding_path = os.path.join(attempt_dir, "presenter.binding.json")
        _check_plain(rt, binding_path)
        need(sha256_file(binding_path) == pb.get("bindingSha256"), "PRESENTER_BINDING")
        binding = read_json_bounded(binding_path)
        pb_bind = pb.get("binding", {})
        need(
            isinstance(binding, dict)
            and len(binding) == 3
            and binding.get("sha256") == hashes["presenter"]
            and binding.get("sha256") == pb_bind.get("sha256")
            and binding.get("subsystem") == 2
            and pb_bind.get("subsystem") == 2
            and type(binding.get("bytes")) is int
            and binding["bytes"] == pb_bind.get("bytes")
            and 256 <= binding["bytes"] <= 1048576,
            "PRESENTER_BINDING",
        )
        verify_presenter_pe(os.path.join(attempt_dir, names["presenter"]), binding["bytes"])

        for marker in RUNTIME_MARKERS:
            need(not os.path.exists(os.path.join(attempt_dir, marker)), "ATTEMPT_EXISTS_NO_REPLAY")

        step = "PARENT_RESOURCE"
        del prep, ev, expected_sources, build, pb, binding
        gc.collect()
        session = rt.current_session_id()
        pid = rt.current_pid()
        born = rt.current_born_filetime()
        sid = rt.current_user_sid()
        priv = rt.current_private_bytes()
        avail = rt.available_physical_bytes()
        parent_gate = {"session": session, "privateBytes": priv, "availableBytes": avail}
        need(session > 0 and priv <= PARENT_CAP and avail >= RESERVE_MIN, "PARENT_RESOURCE")
        need(avail >= START_HEADROOM, "START_HEADROOM")

        step = "EXPLORER"
        nonce = secrets.token_hex(16)
        arg = f"{nonce} {session} {pid} {born} {sid}"
        save_exclusive(os.path.join(attempt_dir, "outer.claim"), arg)
        save_exclusive(
            os.path.join(attempt_dir, "target.claim.json"),
            json.dumps({"nonce": nonce, "session": session, "hashes": hashes}, separators=(",", ":")),
        )

        stage = "LAUNCH"
        step = "EXPLORER_OPEN"
        exe = os.path.join(attempt_dir, names["observer"])
        issued_ft = rt.current_utc_filetime()
        issued = True
        start_mono = rt.monotonic()
        rt.shell_execute_observer(exe, f"--outer {arg}", attempt_dir)
        parent_gate["shellExecuteExitedBeforeReady"] = True

        stage = "OBSERVE_ENTRY"
        step = "HELPER_IDENTITY"
        entry_path = os.path.join(attempt_dir, "outer.entry")
        entry_line: str | None = None
        while rt.monotonic() - start_mono < ENTRY_TIMEOUT_S and entry_line is None:
            if os.path.exists(entry_path):
                try:
                    with open(entry_path, "r", encoding="utf-8") as f:
                        entry_line = f.read()
                except OSError:
                    entry_line = None
            if entry_line is None:
                rt.sleep(0.05)
        m_entry = re.fullmatch(rf"{nonce} ([0-9]+)", entry_line or "")
        need(m_entry is not None, "ENTRY_UNKNOWN")
        helper_pid = int(m_entry.group(1))
        receipt_path = os.path.join(attempt_dir, "outer.receipt.json")
        need(not os.path.exists(receipt_path), "HELPER_EARLY_STOP")
        try:
            helper = rt.open_helper(helper_pid)
        except Exception:
            if os.path.exists(receipt_path):
                raise GateError("HELPER_EARLY_STOP")
            raise
        need(
            helper.session_id() == session
            and helper.born_filetime() >= issued_ft - 10_000_000
            and os.path.normcase(helper.image_path()) == os.path.normcase(exe)
            and sha256_file(exe) == hashes["observer"],
            "HELPER_IDENTITY",
        )
        owned = True
        save_exclusive(os.path.join(attempt_dir, "parent.ready"), f"{nonce} {helper.pid}")

        stage = "OBSERVE_EXIT"
        step = "HELPER_SETTLEMENT"
        while not helper.wait(100):
            need(rt.monotonic() - start_mono < OUTER_DEADLINE_S, "OUTER_DEADLINE")
            need(rt.current_private_bytes() <= PARENT_CAP, "PARENT_RESOURCE")
        exit_code = helper.exit_code()

        stage = "RECONCILE"
        step = "PAIRED_RECEIPTS"
        need(exit_code == 0, "OUTER_STOP")
        node_exe = os.path.join(attempt_dir, "node.exe")
        receipt_cli = os.path.join(source_dir, "research", "probes", "p4_ane_full_platform", "receipt_cli.cjs")
        try:
            result = rt.run_node_json(node_exe, [receipt_cli, attempt_dir, nonce, str(exit_code)], attempt_dir, 10.0, 8192)
        except GateError:
            raise GateError("RECEIPT_UNVERIFIED")
        need(isinstance(result, dict) and result.get("status") == "COMPLETE", "RECEIPT_UNVERIFIED")
        out = {
            "status": "COMPLETE",
            "revision": candidate_revision,
            "issued": True,
            "launcherExit": exit_code,
            "target": result,
            "wrapperAbsence": wrapper_absence,
            "parentGate": parent_gate,
            "noReplay": True,
        }
        payload = json.dumps(out, separators=(",", ":"))
        save_exclusive(os.path.join(work, "public.receipt.json"), payload)
        try:
            save_exclusive(os.path.join(work, "terminal.receipt.json"), payload)
        except OSError:
            pass
        return out
    except Exception as exc:
        if issued and attempt_dir is not None:
            stop_req = os.path.join(attempt_dir, "stop.request")
            try:
                if not os.path.exists(stop_req):
                    save_exclusive(stop_req, "STOP")
            except OSError:
                pass
            if owned and helper is not None:
                try:
                    if not helper.wait(6000):
                        helper.kill()
                        helper.wait(5000)
                except Exception:
                    pass
        reason = exc.code if isinstance(exc, GateError) else str(exc)
        if not re.fullmatch(r"[A-Z_]{1,64}", reason):
            reason = "WINDOWS_EXCEPTION"
        out_stop: dict[str, Any] = {
            "status": "STOP",
            "stage": stage,
            "step": step,
            "reason": reason,
            "errorType": type(exc).__name__,
            "issued": issued,
            "noReplay": True,
        }
        if issued and attempt_dir is not None and nonce is not None:
            try:
                r_path = os.path.join(attempt_dir, "outer.receipt.json")
                if os.path.isfile(r_path) and os.path.getsize(r_path) <= 8192:
                    raw_outer = read_json_bounded(r_path, 8192)
                    if isinstance(raw_outer, dict) and raw_outer.get("nonce") == nonce and raw_outer.get("status") == "STOP":
                        out_stop["outer"] = raw_outer
            except Exception:
                pass
        if issued and attempt_dir is not None and nonce is not None and "outer" in out_stop:
            try:
                tr_path = os.path.join(attempt_dir, "target.receipt.json")
                if os.path.isfile(tr_path) and os.path.getsize(tr_path) <= 8192:
                    _check_plain(rt, tr_path)
                    raw_t = read_json_bounded(tr_path, 8192)
                    proj_t = validate_target_failure(raw_t, nonce, out_stop["outer"].get("hostPid"))
                    if proj_t is not None:
                        out_stop["targetFailure"] = proj_t
            except Exception:
                pass
        if (
            issued
            and owned
            and helper is not None
            and helper.wait(0)
            and attempt_dir is not None
            and source_dir is not None
            and nonce is not None
            and "outer" in out_stop
            and out_stop["outer"].get("activeProcesses") == 0
        ):
            out_stop["attribution"] = {"scope": "DIAGNOSTIC_UNKNOWN"}
            try:
                need(rt.current_private_bytes() <= PARENT_CAP and rt.available_physical_bytes() >= RESERVE_MIN, "ATTRIBUTION_RESOURCE")
                node_exe = os.path.join(attempt_dir, "node.exe")
                cli_path = os.path.join(source_dir, "research", "probes", "p4_ane_full_platform", "attribution_cli.cjs")
                rep_path = os.path.join(source_dir, "research", "probes", "p4_ane_full_platform", "attribution_report.cjs")
                side_path = os.path.join(attempt_dir, "outer.attribution.json")
                for p in (node_exe, cli_path, rep_path, side_path):
                    _check_plain(rt, p)
                need(
                    sha256_file(node_exe) == hashes["host"]
                    and git_blob_sha1(cli_path) == ATTRIBUTION_CLI_BLOB
                    and git_blob_sha1(rep_path) == ATTRIBUTION_REPORT_BLOB,
                    "ATTRIBUTION_PIN",
                )
                projected = rt.run_node_json(node_exe, [cli_path, attempt_dir, nonce], attempt_dir, 10.0, 4096)
                need(
                    isinstance(projected, dict)
                    and projected.get("scope") == "DIAGNOSTIC_ONLY"
                    and projected.get("finalTotal") == out_stop["outer"].get("totalProcesses")
                    and projected.get("verifiedOsHelpers") == 0,
                    "ATTRIBUTION_UNKNOWN",
                )
                out_stop["attribution"] = projected
            except Exception:
                pass
        if wrapper_absence is not None:
            out_stop["wrapperAbsence"] = wrapper_absence
        if parent_gate is not None:
            out_stop["parentGate"] = parent_gate
        if "outer" in out_stop:
            outer_raw = out_stop["outer"]
            out_stop["outer"] = {k: outer_raw[k] for k in OUTER_KEEP_KEYS if k in outer_raw}
        if work is not None:
            try:
                save_exclusive(os.path.join(work, "terminal.receipt.json"), json.dumps(out_stop, separators=(",", ":")))
            except OSError:
                pass
        return out_stop
    finally:
        if helper is not None:
            try:
                helper.close()
            except Exception:
                pass


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--candidate-revision", required=True)
    parser.add_argument("--prepared-sha256", required=True)
    parser.add_argument("--work-dir", required=True)
    parser.add_argument("--repo-root", required=True)
    parser.add_argument("--wrapper-pid", required=True, type=int)
    parser.add_argument("--wrapper-born", required=True, type=int)
    parser.add_argument("--copy-clipboard", action="store_true")
    parser.add_argument("--pause-after-result", action="store_true")
    args = parser.parse_args(argv)
    result = run_parent(
        args.candidate_revision,
        args.prepared_sha256,
        args.work_dir,
        args.repo_root,
        args.wrapper_pid,
        args.wrapper_born,
    )
    payload = json.dumps(result, separators=(",", ":"))
    if args.copy_clipboard:
        copy_to_clipboard_best_effort(payload)
    print(payload, flush=True)
    if args.pause_after_result:
        try:
            sys.stderr.write("Press Enter to close...")
            sys.stderr.flush()
            sys.stdin.readline()
        except Exception:
            pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
