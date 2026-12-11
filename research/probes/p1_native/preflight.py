"""Read-only Windows target preflight for ADR-031. No Cargo build or fetch."""
import ctypes
import hashlib
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import tomllib
import winreg
import zipfile
from pathlib import Path

TOOLCHAIN = "1.99.1-x86_64-pc-windows-msvc"
REGISTRY = "registry+https://github.com/rust-lang/crates.io-index"
PINS = {
    "Cargo.lock": "bd2c6b20e417ab30d4ebe76a8e4488816e28af6d84118696a4eb21ab1a6b4911",
    "store/Cargo.lock": "697ad05da12c7125a862e3839a858865cff412f520b8071df8e5a7992d154730",
    "integrated/Cargo.lock": "75fb975359b0f580fb1df43394862c16adcb0b945cb4319c5ffc09151252a4b0",
    "audit.json": "1a3acaf091e9e103ccefbe4bc0a7720ee5dcb856cd1bcd799328472dae75c157",
    "license-texts.zip": "d86292b080c8eb7f4241c06da366f5b8936cf0cb7115d21884f9efaeeb476b0e",
    "build-review.zip": "4d1ac9ca85ccb7aa3a6693a40435796f7aadd969a0d9dd2b482389deec4c3e1c",
    "store/store-dependency-review.zip": "34309709eb118c9c9d7720af8cc2b144fd904ef39ba41d75c891642104f0b4d0",
    "packages/p0-candidate-001/academiq-p0-local.zip": "2810a75465cdd0cd64326adcbe30ac156a5edfca8e81c091adbe1bef382f17f3",
    "target/x86_64-pc-windows-msvc/debug/academiq-p0-m09.exe": "e7678b712bded7858138da232a4ea50c9593c97fc08b8d3648ccd8c7cb8c77ec",
}
MANIFEST = "38219af54c4d85a0105401529c04de00e703f33e37c6e8aff408c5dd11b629e5"

def need(ok, label):
    if not ok:
        raise RuntimeError(label)

def plain(p):
    for a in (p, *p.parents):
        st = a.lstat()
        need(not a.is_symlink() and not getattr(st, "st_file_attributes", 0) & 0x400,
             "REPARSE_POINT_REFUSED")

def digest(p):
    plain(p)
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def lock_records(p, allowed):
    records = {}
    locals_seen = set()
    for item in tomllib.loads(p.read_text(encoding="utf-8"))["package"]:
        k = (item["name"], item["version"])
        need(k not in records and k not in locals_seen, "DUPLICATE_LOCK_RECORD")
        if item.get("source") is None and k in allowed:
            locals_seen.add(k)
        else:
            need(item.get("source") == REGISTRY and re.fullmatch("[a-f0-9]{64}", item.get("checksum", "")),
                 "UNEXPECTED_LOCK_ORIGIN")
            records[k] = item["checksum"]
    need(locals_seen == allowed, "LOCAL_PACKAGE_MISMATCH")
    return records

def reviewed(report, expected):
    items = report["packages"]
    result = {(p["name"], p["version"]): p["checksum"] for p in items}
    need(len(result) == len(items) == expected, "REVIEW_COUNT_MISMATCH")
    return result

def merge(a, b):
    need(all(k not in a or a[k] == v for k, v in b.items()), "CHECKSUM_DISAGREEMENT")
    return {**a, **b}

def command(args, cwd):
    # Never disclose stderr or machine-specific absolute paths to the clipboard.
    p = subprocess.run(args, cwd=cwd, capture_output=True, text=True, timeout=30)
    need(p.returncode == 0, "TOOL_QUERY_FAILED: " + Path(args[0]).name)
    return p.stdout.strip()

def webviews():
    rows = set()
    for hive, scope in ((winreg.HKEY_LOCAL_MACHINE,"machine"), (winreg.HKEY_CURRENT_USER,"user")):
        for view in (winreg.KEY_WOW64_32KEY, winreg.KEY_WOW64_64KEY):
            try:
                with winreg.OpenKey(hive, r"SOFTWARE\Microsoft\EdgeUpdate\Clients", 0, winreg.KEY_READ | view) as root:
                    for i in range(winreg.QueryInfoKey(root)[0]):
                        try:
                            with winreg.OpenKey(root,winreg.EnumKey(root,i)) as key:
                                if "webview2" in str(winreg.QueryValueEx(key,"name")[0]).lower():
                                    v = str(winreg.QueryValueEx(key,"pv")[0])
                                    if re.fullmatch(r"\d+\.\d+\.\d+\.\d+",v) and v != "0.0.0.0":
                                        rows.add((scope,v))
                        except FileNotFoundError:
                            continue
            except FileNotFoundError:
                continue
    return sorted(rows)

def main():
    need(sys.platform == "win32" and ctypes.windll.shell32.IsUserAnAdmin(), "ELEVATED_WINDOWS_REQUIRED")
    need(sys.maxsize > 2**32, "X64_PYTHON_REQUIRED")
    repo = Path.cwd().absolute()
    plain(repo)
    need(Path(command(["git","rev-parse","--show-toplevel"], repo)).resolve() == repo.resolve(),
         "PRIMARY_REPO_REQUIRED")
    origin = command(["git","config","--get","remote.origin.url"],repo)
    need(origin.rstrip("/").removesuffix(".git") in (
        "https://github.com/Sonkhe-Shongwe/AcademIQ-",
        "git@github.com:Sonkhe-Shongwe/AcademIQ-",
        "ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-"),"REPOSITORY_IDENTITY")
    print("WINDOWS_VERSION", platform.version(), flush=True)
    print("ELEVATED", 1, flush=True)
    print("PYTHON", platform.python_version(), flush=True)
    print("LOCAL_HEAD",command(["git","rev-parse","HEAD"],repo),flush=True)
    print("TRACKED_DIRTY", int(bool(command(["git","--no-optional-locks","status","--porcelain","--untracked-files=no"],repo))),flush=True)
    print("UNTRACKED_PRESENT", int(bool(command(["git","ls-files","--others","--exclude-standard"],repo))),flush=True)
    probe = repo / ".academiq-local/p0-native"
    plain(probe)
    for name, expected in PINS.items():
        need(digest(probe/name) == expected, "ARTIFACT_HASH_MISMATCH: "+name)
        print("PRESERVED_PIN_OK",name,flush=True)
    a = json.loads((probe/"audit.json").read_bytes())
    with zipfile.ZipFile(probe/"store/store-dependency-review.zip") as z:
        b = json.loads(z.read("review-index.json"))
    need(a["lockSha256"]==PINS["Cargo.lock"] and b["lockSha256"]==PINS["store/Cargo.lock"],"REVIEW_LOCK_MISMATCH")
    prior = merge(lock_records(probe/"Cargo.lock",{("academiq-p0-native-probe","0.1.0")}),
                  lock_records(probe/"store/Cargo.lock",{("academiq-p0-store","0.1.0")}))
    approved = merge(reviewed(a,246),reviewed(b,20))
    current = lock_records(probe/"integrated/Cargo.lock",{("academiq-p0-integrated","0.1.0"),("academiq-p0-store","0.1.0")})
    need(all(prior.get(k)==v for k,v in current.items()),"COMBINED_LOCK_CHANGED")
    with zipfile.ZipFile(probe/"packages/p0-candidate-001/academiq-p0-local.zip") as z:
        raw = z.read("manifest.json")
        need(hashlib.sha256(raw).hexdigest()==MANIFEST,"MANIFEST_HASH")
        manifest = json.loads(raw)
    selected = manifest["selectedDependencies"]
    keys = {(p["name"],p["version"]) for p in selected}
    need(len(keys)==len(selected)==252 and manifest["lockSha256"]==PINS["integrated/Cargo.lock"],"SELECTED_GRAPH_IDENTITY")
    cache = probe/".cargo-home/registry/cache"
    plain(cache)
    for p in selected:
        k = (p["name"],p["version"])
        need(current.get(k)==approved.get(k)==p["checksum"],"UNREVIEWED_SELECTED_DEPENDENCY")
        archives = list(cache.glob("*/"+"-".join(k)+".crate"))
        need(len(archives)==1 and digest(archives[0])==p["checksum"],"CACHE_ARCHIVE_MISSING_OR_CHANGED: "+"-".join(k))
    print("REVIEWED_SELECTED_CACHE_ARCHIVES_OK",len(selected),flush=True)
    need(any(x.split()[0]==TOOLCHAIN for x in command(["rustup","toolchain","list"],repo).splitlines() if x.strip()),"PINNED_RUST_TOOLCHAIN_MISSING")
    # rustup run invokes only an already installed explicit toolchain.
    print("RUSTC",command(["rustup","run",TOOLCHAIN,"rustc","--version"],repo),flush=True)
    print("CARGO",command(["rustup","run",TOOLCHAIN,"cargo","--version"],repo),flush=True)
    targets = command(["rustup","target","list","--installed","--toolchain",TOOLCHAIN],repo)
    need("x86_64-pc-windows-msvc" in targets.splitlines(),"MSVC_TARGET_MISSING")
    print("RUST_TARGET_OK x86_64-pc-windows-msvc",flush=True)
    pf = os.environ.get("ProgramFiles(x86)")
    need(bool(pf),"PROGRAM_FILES_X86_MISSING")
    vswhere = Path(pf)/"Microsoft Visual Studio/Installer/vswhere.exe"
    plain(vswhere)
    roots = command([str(vswhere),"-latest","-products","*","-requires",
                     "Microsoft.VisualStudio.Component.VC.Tools.x86.x64","-property","installationPath"],repo).splitlines()
    need(len(roots)==1 and bool(roots[0]),"MSVC_DISCOVERY_FAILED")
    vc = Path(roots[0])/"VC/Tools/MSVC"
    pairs = [(x.name,x/"bin/Hostx64/x64") for x in vc.iterdir() if x.is_dir()]
    available = sorted(v for v,p in pairs if (p/"cl.exe").is_file() and (p/"link.exe").is_file())
    need(bool(available),"MSVC_X64_TOOLS_MISSING")
    print("MSVC_X64_VERSIONS",json.dumps(available),flush=True)
    kits = Path(pf)/"Windows Kits/10"
    versions = sorted(x.name for x in (kits/"Include").iterdir() if
                      (x/"um/Windows.h").is_file() and (x/"ucrt/stdio.h").is_file() and
                      (kits/"Lib"/x.name/"um/x64/kernel32.lib").is_file() and
                      (kits/"Lib"/x.name/"ucrt/x64/ucrt.lib").is_file())
    need(bool(versions),"WINDOWS_SDK_MISSING")
    print("WINDOWS_SDK_VERSIONS",json.dumps(versions),flush=True)
    wv = webviews()
    need(bool(wv),"WEBVIEW2_REGISTRATION_MISSING")
    print("WEBVIEW2_REGISTRATION",json.dumps(wv),flush=True)
    print("DISK_FREE_BYTES",shutil.disk_usage(repo).free,flush=True)
    print("P1_NATIVE_PREFLIGHT_PASSED",flush=True)
    print("No build, install, fetch, app launch or settings change.",flush=True)

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        # Unanticipated OS exceptions may contain private absolute paths.
        print("P1_NATIVE_PREFLIGHT_STOP",str(e) if isinstance(e,RuntimeError) else type(e).__name__,flush=True)
        sys.exit(1)
