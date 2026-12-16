"""Live Win32 kernel process-tree working-set, private-bytes, and system headroom sampler (zero third-party deps).
Polls CreateToolhelp32Snapshot + GetProcessMemoryInfo + GlobalMemoryStatusEx at a fixed interval
while a watched child PID executes, emits live JSONL samples if --stream is set, and prints summary JSON on exit.
"""
from __future__ import annotations

import argparse
import ctypes
from ctypes import wintypes
import json
import sys
import time

TH32CS_SNAPPROCESS = 0x00000002
PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
PROCESS_VM_READ = 0x0010


class PROCESSENTRY32W(ctypes.Structure):
    _fields_ = [
        ("dwSize", wintypes.DWORD),
        ("cntUsage", wintypes.DWORD),
        ("th32ProcessID", wintypes.DWORD),
        ("th32DefaultHeapID", ctypes.c_size_t),
        ("th32ModuleID", wintypes.DWORD),
        ("cntThreads", wintypes.DWORD),
        ("th32ParentProcessID", wintypes.DWORD),
        ("pcPriClassBase", wintypes.LONG),
        ("dwFlags", wintypes.DWORD),
        ("szExeFile", ctypes.c_wchar * 260),
    ]


class PROCESS_MEMORY_COUNTERS_EX(ctypes.Structure):
    _fields_ = [
        ("cb", ctypes.c_uint32),
        ("PageFaultCount", ctypes.c_uint32),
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


class MEMORYSTATUSEX(ctypes.Structure):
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


kernel32 = ctypes.windll.kernel32
psapi = ctypes.windll.psapi
INVALID_HANDLE_VALUE = wintypes.HANDLE(-1).value
kernel32.CreateToolhelp32Snapshot.argtypes = [wintypes.DWORD, wintypes.DWORD]
kernel32.CreateToolhelp32Snapshot.restype = wintypes.HANDLE
kernel32.Process32FirstW.argtypes = [wintypes.HANDLE, ctypes.c_void_p]
kernel32.Process32FirstW.restype = wintypes.BOOL
kernel32.Process32NextW.argtypes = [wintypes.HANDLE, ctypes.c_void_p]
kernel32.Process32NextW.restype = wintypes.BOOL
kernel32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
kernel32.OpenProcess.restype = wintypes.HANDLE
kernel32.CloseHandle.argtypes = [wintypes.HANDLE]
kernel32.CloseHandle.restype = wintypes.BOOL
kernel32.GlobalMemoryStatusEx.argtypes = [ctypes.c_void_p]
kernel32.GlobalMemoryStatusEx.restype = wintypes.BOOL
psapi.GetProcessMemoryInfo.argtypes = [wintypes.HANDLE, ctypes.c_void_p, wintypes.DWORD]
psapi.GetProcessMemoryInfo.restype = wintypes.BOOL


def read_avail_phys() -> int:
    ms = MEMORYSTATUSEX()
    ms.dwLength = ctypes.sizeof(MEMORYSTATUSEX)
    if kernel32.GlobalMemoryStatusEx(ctypes.byref(ms)):
        return int(ms.ullAvailPhys)
    return 0


def read_proc_mem(pid: int) -> tuple[int, int, int] | None:
    h = kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_VM_READ, False, pid)
    if not h:
        return None
    try:
        pmc = PROCESS_MEMORY_COUNTERS_EX()
        pmc.cb = ctypes.sizeof(PROCESS_MEMORY_COUNTERS_EX)
        if psapi.GetProcessMemoryInfo(h, ctypes.byref(pmc), pmc.cb):
            return int(pmc.WorkingSetSize), int(pmc.PeakWorkingSetSize), int(pmc.PrivateUsage)
        return None
    finally:
        kernel32.CloseHandle(h)


def collect_tree(root_pid: int) -> list[int]:
    snap = kernel32.CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0)
    if snap == INVALID_HANDLE_VALUE:
        return []
    children_map: dict[int, list[int]] = {}
    all_pids: set[int] = set()
    try:
        pe = PROCESSENTRY32W()
        pe.dwSize = ctypes.sizeof(PROCESSENTRY32W)
        ok = kernel32.Process32FirstW(snap, ctypes.byref(pe))
        while ok:
            pid = int(pe.th32ProcessID)
            ppid = int(pe.th32ParentProcessID)
            all_pids.add(pid)
            children_map.setdefault(ppid, []).append(pid)
            ok = kernel32.Process32NextW(snap, ctypes.byref(pe))
    finally:
        kernel32.CloseHandle(snap)

    if root_pid not in all_pids:
        return []
    tree = []
    stack = [root_pid]
    seen = set()
    while stack:
        cur = stack.pop()
        if cur in seen or cur not in all_pids:
            continue
        seen.add(cur)
        tree.append(cur)
        stack.extend(children_map.get(cur, []))
    return tree


def sample_once(root_pid: int, parent_pid: int | None) -> dict | None:
    pids = collect_tree(root_pid)
    avail = read_avail_phys()
    parent_ws = 0
    parent_priv = 0
    if parent_pid:
        pm = read_proc_mem(parent_pid)
        if pm:
            parent_ws, _, parent_priv = pm
    if not pids:
        return None
    ws_sum = 0
    peak_ws_sum = 0
    priv_sum = 0
    for pid in pids:
        mem = read_proc_mem(pid)
        if mem:
            ws_sum += mem[0]
            peak_ws_sum += mem[1]
            priv_sum += mem[2]
    return {
        "processCount": len(pids),
        "treeWorkingSetBytes": ws_sum,
        "treePeakWorkingSetBytes": max(ws_sum, peak_ws_sum),
        "treePrivateBytes": priv_sum,
        "parentWorkingSetBytes": parent_ws,
        "parentPrivateBytes": parent_priv,
        "aggregateWorkingSetBytes": ws_sum + parent_ws,
        "availPhysBytes": avail,
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", type=int, required=True)
    ap.add_argument("--parent", type=int, default=0)
    ap.add_argument("--interval-ms", type=int, default=20)
    ap.add_argument("--stream", action="store_true")
    args = ap.parse_args()

    parent_pid = args.parent if args.parent > 0 else None
    interval_s = max(0.01, args.interval_ms / 1000.0)
    samples = 0
    max_tree_ws = 0
    max_tree_priv = 0
    max_agg_ws = 0
    max_procs = 0
    min_avail = None

    while True:
        snap = sample_once(args.root, parent_pid)
        if snap is None:
            break
        samples += 1
        max_tree_ws = max(max_tree_ws, snap["treePeakWorkingSetBytes"])
        max_tree_priv = max(max_tree_priv, snap["treePrivateBytes"])
        max_agg_ws = max(max_agg_ws, snap["aggregateWorkingSetBytes"])
        max_procs = max(max_procs, snap["processCount"])
        min_avail = snap["availPhysBytes"] if min_avail is None else min(min_avail, snap["availPhysBytes"])
        if args.stream:
            sys.stdout.write(json.dumps({"kind": "sample", **snap}) + "\n")
            sys.stdout.flush()
        time.sleep(interval_s)

    post_avail = read_avail_phys()
    summary = {
        "kind": "summary",
        "samples": samples,
        "maxProcessCount": max_procs,
        "peakTreeWorkingSetBytes": max_tree_ws,
        "peakTreePrivateBytes": max_tree_priv,
        "peakAggregateWorkingSetBytes": max_agg_ws,
        "minAvailPhysBytes": min_avail if min_avail is not None else post_avail,
        "postReapAvailPhysBytes": post_avail,
    }
    sys.stdout.write(json.dumps(summary) + "\n")
    sys.stdout.flush()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
