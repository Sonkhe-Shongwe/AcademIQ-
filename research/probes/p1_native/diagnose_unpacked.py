"""EV-0142: read-only inventory diagnosis of the stopped attempt 001.
No Cargo command, extraction, repair, downloads or retry. Existing files remain.
"""
import ctypes
import hashlib
import json
import os
import re
import subprocess
import sys
import tarfile
import zipfile
from pathlib import Path, PurePosixPath

SOURCE = "f44affe30cbd2af0fa727bf125cebdd5f8064fb8"
RUNNER = "b2ab4bf84ce6d16dd8ffde9e6e91b4cc0c6d02dc"
PACKAGE_SHA = "2810a75465cdd0cd64326adcbe30ac156a5edfca8e81c091adbe1bef382f17f3"
MANIFEST_SHA = "38219af54c4d85a0105401529c04de00e703f33e37c6e8aff408c5dd11b629e5"
REGISTRY = "registry+https://github.com/rust-lang/crates.io-index"

def need(ok, code):
    if not ok:
        raise RuntimeError(code)

def plain(p):
    for q in (p, *p.parents):
        st = q.lstat()
        need(not q.is_symlink() and not getattr(st, "st_file_attributes", 0) & 0x400, "REPARSE_POINT_REFUSED")

def digest(p):
    plain(p)
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def read_json(p):
    plain(p)
    return json.loads(p.read_bytes())

def git(repo, *args):
    return subprocess.check_output(["git", *args], cwd=repo, stderr=subprocess.DEVNULL, timeout=30).decode().strip()

def compare(archive, source, slug, checksum):
    need(digest(archive) == checksum, "ARCHIVE_CHANGED")
    plain(source)
    need(source.is_dir() and source.name == slug, "SOURCE_PATH")
    expected, actual = {}, {}
    with tarfile.open(archive, "r:gz") as tar:
        for m in tar:
            p = PurePosixPath(m.name)
            need(not p.is_absolute() and p.parts and p.parts[0] == slug and ".." not in p.parts and "\\" not in m.name, "ARCHIVE_PATH")
            if m.isdir():
                continue
            need(m.isfile() and len(p.parts)>1, "ARCHIVE_TYPE")
            rel = PurePosixPath(*p.parts[1:]).as_posix()
            need(rel not in expected and rel != ".cargo-ok", "ARCHIVE_DUPLICATE")
            expected[rel] = hashlib.file_digest(tar.extractfile(m), "sha256").hexdigest()
    for d, dirs, files in os.walk(source, followlinks=False):
        for n in dirs + files:
            plain(Path(d)/n)
        for n in files:
            p = Path(d)/n
            rel = p.relative_to(source).as_posix()
            if rel != ".cargo-ok":
                actual[rel] = digest(p)
    common = expected.keys() & actual.keys()
    changed = [{"file": n, "archiveSha256": expected[n], "sourceSha256": actual[n]} for n in sorted(common) if expected[n] != actual[n]]
    return {"package": slug, "archiveSha256": checksum, "expectedFiles": len(expected),
            "actualFiles": len(actual), "missing": sorted(expected.keys()-actual.keys()),
            "extra": [{"file":n,"sha256":actual[n]} for n in sorted(actual.keys()-expected.keys())],
            "changed": changed}

def main():
    need(sys.platform == "win32" and ctypes.windll.shell32.IsUserAnAdmin(), "ELEVATED_WINDOWS_REQUIRED")
    repo = Path.cwd().absolute()
    plain(repo)
    need(Path(git(repo,"rev-parse","--show-toplevel")).resolve() == repo.resolve(), "PRIMARY_REPO")
    origin = git(repo,"config","--get","remote.origin.url").rstrip("/").removesuffix(".git")
    need(origin in ("https://github.com/Sonkhe-Shongwe/AcademIQ-","git@github.com:Sonkhe-Shongwe/AcademIQ-","ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-"), "REPO_IDENTITY")
    logs = repo/".academiq-local/p1-native/target-001/logs"
    failure = read_json(logs/"failure.json")
    need(failure.get("sourceHead")==SOURCE and failure.get("attempt")==1 and failure.get("stage")=="locked-graph-and-unpacked-sources" and failure.get("failure")=="UNPACKED_SOURCE_MISMATCH: static_vcruntime-3.0.0","ATTEMPT_RECEIPT_MISMATCH")
    probe = repo/".academiq-local/p0-native"
    package = probe/"packages/p0-candidate-001/academiq-p0-local.zip"
    need(digest(package)==PACKAGE_SHA, "PACKAGE_CHANGED")
    with zipfile.ZipFile(package) as z:
        raw = z.read("manifest.json")
    need(hashlib.sha256(raw).hexdigest()==MANIFEST_SHA,"MANIFEST_CHANGED")
    ref = {(p["name"],p["version"]):p for p in json.loads(raw)["selectedDependencies"]}
    need(len(ref)==252,"REVIEW_GRAPH_COUNT")
    cache = probe/".cargo-home/registry"
    plain(cache)
    selected = {}
    for name in ("desktop-metadata.json","store-metadata.json"):
        m = read_json(logs/name)
        pkgs = {p["id"]:p for p in m["packages"]}
        seen = set()
        for n in m["resolve"]["nodes"]:
            p = pkgs[n["id"]]
            if p["source"] is None:
                continue
            k = (p["name"],p["version"])
            need(p["source"]==REGISTRY and k in ref and k not in seen,"METADATA_SCOPE")
            seen.add(k)
            features = sorted(n["features"])
            need(features==sorted(ref[k]["features"]) if name.startswith("desktop") else set(features)<=set(ref[k]["features"]),"METADATA_FEATURES")
            source = Path(p["manifest_path"]).parent
            plain(source)
            need(source.resolve().parent.parent==(cache/"src").resolve(),"REGISTRY_LOCATION")
            key = (k,source)
            selected[key] = ref[k]["checksum"]
        need(len(seen)==(252 if name.startswith("desktop") else 20),"METADATA_COUNT")
    result = []
    errors = []
    print("P1_DIAG_ATTEMPT_001_RECEIPT_OK", flush=True)
    for (k,source),checksum in sorted(selected.items(),key=lambda item:(item[0][0],str(item[0][1]))):
        slug = "-".join(k)
        try:
            archives = list((cache/"cache").glob("*/"+slug+".crate"))
            need(len(archives)==1,"ARCHIVE_COUNT")
            row = compare(archives[0],source,slug,checksum)
            if row["missing"] or row["extra"] or row["changed"]:
                result.append(row)
                print("P1_DIAG_MISMATCH",json.dumps(row,ensure_ascii=True,sort_keys=True),flush=True)
        except Exception as e:
            error = {"package":slug,"code":str(e) if isinstance(e,RuntimeError) else type(e).__name__}
            errors.append(error)
            print("P1_DIAG_ERROR",json.dumps(error,sort_keys=True),flush=True)
    summary = {"attempt":1,"sourceHead":SOURCE,"runnerHead":RUNNER,"scanned":len(selected),
               "matching":len(selected)-len(result)-len(errors),"mismatching":len(result),"errors":len(errors),
               "failureReceiptSha256":digest(logs/"failure.json")}
    print("P1_DIAG_SUMMARY",json.dumps(summary,sort_keys=True),flush=True)
    print("Diagnostic only; no source or cache changes, compilation or retry.",flush=True)
    # No writing to the stopped attempt, including no log overwrite.
    return 0 if not errors else 2

if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as e:
        print("P1_DIAG_STOP",str(e) if isinstance(e,RuntimeError) else type(e).__name__,flush=True)
        sys.exit(1)
