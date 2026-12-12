"""EV-0216: bounded P2 Windows compile/test batch. No desktop launch."""
import argparse
import ctypes
import hashlib
import json
import os
import platform
import re
import shutil
import sqlite3
import subprocess
import sys
import tarfile
import time
import tomllib
import zipfile
import winreg
from pathlib import Path, PurePosixPath

SOURCE = "0e2c80fbdd3ddc37c9db9adb1b8ebd1466dbeeed"
TARGET = "x86_64-pc-windows-msvc"
TOOLCHAIN = "1.99.1-" + TARGET
REGISTRY = "registry+https://github.com/rust-lang/crates.io-index"
PINS = {
    "Cargo.lock": "bd2c6b20e417ab30d4ebe76a8e4488816e28af6d84118696a4eb21ab1a6b4911",
    "store/Cargo.lock": "697ad05da12c7125a862e3839a858865cff412f520b8071df8e5a7992d154730",
    "integrated/Cargo.lock": "75fb975359b0f580fb1df43394862c16adcb0b945cb4319c5ffc09151252a4b0",
    "audit.json": "1a3acaf091e9e103ccefbe4bc0a7720ee5dcb856cd1bcd799328472dae75c157",
    "store/store-dependency-review.zip": "34309709eb118c9c9d7720af8cc2b144fd904ef39ba41d75c891642104f0b4d0",
    "packages/p0-candidate-001/academiq-p0-local.zip": "2810a75465cdd0cd64326adcbe30ac156a5edfca8e81c091adbe1bef382f17f3",
    "target/x86_64-pc-windows-msvc/debug/academiq-p0-m09.exe": "e7678b712bded7858138da232a4ea50c9593c97fc08b8d3648ccd8c7cb8c77ec",
}
PACKAGE_MANIFEST = "38219af54c4d85a0105401529c04de00e703f33e37c6e8aff408c5dd11b629e5"
INPUTS = {
    "research/probes/p0_native/icons/icon.ico": "f50993a247c7b9d84b0a108eaa5e8b7d968df2fc",
    "src/native/p0_store/Cargo.toml": "a0087efbc8e3339af519ceadb7f6a23dbdaa1f43",
    "src/native/p0_store/migrations/001.sql": "e7e47feb340fdacca7f58aed07a0b38f8df92999",
    "src/native/p0_store/migrations/002.sql": "b251abbf16037c05c639e1cd852fbfba5188c588",
    "src/native/p0_store/src/file_custody.rs": "02b30d5139f0492adaeb2d96c50bae59318483ad",
    "src/native/p0_store/src/lib.rs": "aa1e32ce4aaad20636e1fc6aac5af6e3fc7b6795",
    "src/native/p0_store/src/native_worker.rs": "21719d833b7c54831f8df3cac6a58f4a0847ec0d",
    "src/native/p0_store/src/private_backup.rs": "92eddbb3bab604328ade91310fc83de43c3b6db4",
    "src/native/p0_store/src/private_path.rs": "ef3985c4ac0444ed272f50c80dd242630cbc8a12",
    "src/native/p0_store/src/private_store.rs": "a9050d4a3067464f0244196432d54135bbe4a8c8",
    "src/native/p0_store/src/restore_activation.rs": "695f39d582fa7c9a119dfe934eae53e9768b00f0",
    "src/native/p0_store/src/restore_selection.rs": "719099fb12debbe33efd870229786ce66ba6082a",
    "src/native/p0_store/src/restore_staging.rs": "6398c7e935de08b87796dfeb701cf9845dbdaad1",
    "src/native/p0_store/src/transaction.rs": "b36f64470031e008375f0f962558ab0ac95b2efd",
    "src/native/p0_store/src/upgrade.rs": "c8cc6719650b2ea67828040952a49d37e4eaf9bc",
    "src/native/p1_target/migrations/003.sql": "75aac7955d8772c33dccb1f078a9167b96a6be3a",
    "src/native/p1_target/migrations/004.sql": "fecdc8993978b0b3c25eb42a10638319f7c34b32",
    "src/native/p1_target/migrations/005.sql": "581d6e5088319740dfe505c61420a0a742f86253",
    "src/native/p1_target/migrations/006.sql": "2e27cd6c323aec2f2073f9b1645efe4ce2e56958",
    "src/native/p1_target/migrations/007.sql": "4a6c4dcf6abe3d05d869d913d6198475d8b8c0b0",
    "src/native/p2_target/desktop/Cargo.toml": "8a7259274f0c7a54f9117ec1781ebb50c4754522",
    "src/native/p2_target/desktop/build.rs": "f38b840f6b393769c3a05edc1f0fc40ea293b8f8",
    "src/native/p2_target/desktop/capabilities/fx09-main.json": "53e72aa82aa30790d61f50d8e0383c1c9ecf5fb9",
    "src/native/p2_target/desktop/frontend/index.html": "8c831ea7f92f37e77e39d5657b130b80c1c1bf5e",
    "src/native/p2_target/desktop/frontend/workspace.css": "1c0d8ea11d6c3d1cc1815d602992335de6e8b6fe",
    "src/native/p2_target/desktop/frontend/workspace.js": "da1217fcf967cc651bc78a047e53494663e68196",
    "src/native/p2_target/desktop/src/main.rs": "8b7016d68ae60743d0c401cb747a23e6c774ab60",
    "src/native/p2_target/desktop/tauri.conf.json": "51112755f7452e54762411abb9976ce8c0dd56a4",
    "src/native/p2_target/fixture.sql": "c64af0f9b40e87fb1d151ce17b037f49a41b0a3c",
    "src/native/p2_target/fx09_fixture.rs": "089fa655d8b94f48f62ada509f0644d7d1685ea3",
    "src/native/p2_target/fx09_overview.rs": "b1742e50f0b3638fc14586e2cd934d96d2ce00f2",
    "src/native/p2_target/fx09_private.rs": "b6026d70cf4d3c60fd002da18510ff359436a2e2",
    "src/native/p2_target/fx09_schema.rs": "9ea65dc770167a69e73936e53f1bab9bd5f10449",
    "src/native/p2_target/migrations/008.sql": "1603b6720903adab13b3c428b1498cbf0e949136",
    "src/native/p2_target/migrations/009.sql": "53635968515137fa23460463ff3a950036f97a61",
    "src/native/p2_target/migrations/010.sql": "9c476a08722e5f1cf4ade597e9d40ee2e63b3367",
    "src/native/p2_target/migrations/011.sql": "547c25a36437bb9109b043f3faa7b0be5380c926",
    "src/native/p2_target/migrations/012.sql": "0b3e2ef61d20213c49cb4271330b150546664b3d",
    "src/native/p2_target/overview.sql": "73ffa99b9e6aefafa457ac004c93f80da2b0b289"
}
REPORT = {}
LOGDIR = None

def need(ok, code):
    if not ok:
        raise RuntimeError(code)

def plain(p):
    for q in (p, *p.parents):
        st = q.lstat()
        need(not q.is_symlink() and not getattr(st, "st_file_attributes", 0) & 0x400,
             "REPARSE_POINT_REFUSED")

def digest(p):
    plain(p)
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def sha(b):
    return hashlib.sha256(b).hexdigest()

def blob(b):
    return hashlib.sha1(b"blob " + str(len(b)).encode() + b"\0" + b).hexdigest()

def write(p, b):
    p.parent.mkdir(parents=True, exist_ok=True)
    plain(p.parent)
    with p.open("xb") as f:
        f.write(b)
        f.flush()
        os.fsync(f.fileno())

def git(repo, *args):
    p = subprocess.run(["git", *args], cwd=repo, capture_output=True, timeout=60)
    need(p.returncode == 0, "GIT_QUERY_FAILED")
    return p.stdout

def phase(name):
    REPORT["stage"] = name
    print("P2_STAGE", name, flush=True)

def checkpoint(probe):
    for name, wanted in PINS.items():
        need(digest(probe / name) == wanted, "P0_INPUT_CHANGED: " + name)

def lock_records(p, locals_expected):
    records, locals_seen = {}, set()
    for item in tomllib.loads(p.read_text(encoding="utf-8"))["package"]:
        k = (item["name"], item["version"])
        need(k not in records and k not in locals_seen, "DUPLICATE_LOCK")
        if item.get("source") is None and k in locals_expected:
            locals_seen.add(k)
        else:
            need(item.get("source") == REGISTRY and re.fullmatch("[a-f0-9]{64}", item.get("checksum", "")), "LOCK_ORIGIN")
            records[k] = item["checksum"]
    need(locals_seen == locals_expected, "LOCAL_LOCK_PACKAGES")
    return records

def reviewed(items, count):
    a = {(p["name"], p["version"]): p["checksum"] for p in items}
    need(len(a) == len(items) == count, "REVIEW_COUNT")
    return a

def replace_once(b, old, new):
    need(b.count(old) == 1, "SOURCE_ANCHOR")
    return b.replace(old, new)

def stage(repo, root, probe):
    staged = {}
    for path, expected in INPUTS.items():
        data = git(repo, "show", SOURCE + ":" + path)
        need(blob(data) == expected, "SOURCE_BLOB_CHANGED: " + path)
        if path.startswith("src/native/p0_store/"):
            dst = "store/" + path.removeprefix("src/native/p0_store/")
        elif path.startswith("src/native/p2_target/desktop/"):
            dst = "integrated/" + path.removeprefix("src/native/p2_target/desktop/")
        elif "/migrations/" in path:
            dst = "store/migrations/" + path.rsplit("/", 1)[1]
        elif path.endswith("/fixture.sql"):
            dst = "store/src/fx09_fixture.sql"
        elif path.endswith("/overview.sql"):
            dst = "store/src/fx09_overview.sql"
        elif path.endswith(".rs"):
            dst = "store/src/" + path.rsplit("/", 1)[1]
        else:
            need(path.endswith("/icon.ico"), "SOURCE_SCOPE")
            dst = "integrated/icons/icon.ico"
        need(dst not in staged, "STAGE_COLLISION")
        staged[dst] = data
    for name, suffix in (
        ("store/src/lib.rs", b"\nmod fx09_schema;\nmod fx09_fixture;\nmod fx09_overview;\n"),
        ("store/src/private_store.rs", b'\n#[path = "fx09_private.rs"]\npub mod fx09_private;\n'),
    ):
        staged[name] += suffix
    staged["integrated/Cargo.toml"] = replace_once(staged["integrated/Cargo.toml"], b'path = "../p0_store"', b'path = "../store"')
    for name in ("store/Cargo.lock", "integrated/Cargo.lock"):
        staged[name] = (probe / name).read_bytes()
        need(sha(staged[name]) == PINS[name], "LOCK_STAGE")
    for name, b in staged.items():
        write(root / name, b)
    return {n: sha(b) for n, b in staged.items()}

def verify_stage(root, pins):
    for n, v in pins.items():
        need(digest(root / n) == v, "STAGED_INPUT_CHANGED: " + n)

def cargo_run(cwd, env, log, *args, timeout=3600):
    with log.open("xb") as f:
        p = subprocess.run(["rustup", "run", TOOLCHAIN, "cargo", *args], cwd=cwd, env=env,
                           stdout=f, stderr=subprocess.STDOUT, timeout=timeout)
    need(p.returncode == 0, "CARGO_FAILED: " + log.name)

def metadata(cwd, env, log):
    with log.open("xb") as f, log.with_suffix(".stderr.log").open("xb") as err:
        p = subprocess.run(["rustup", "run", TOOLCHAIN, "cargo", "metadata", "--offline", "--locked",
                            "--filter-platform", TARGET, "--format-version", "1"], cwd=cwd, env=env,
                           stdout=f, stderr=err, timeout=120)
    need(p.returncode == 0, "METADATA_FAILED: " + log.name)
    return json.loads(log.read_bytes())

def graph(m, local_paths, root_key):
    pkgs = {p["id"]: p for p in m["packages"]}
    nodes = m["resolve"]["nodes"]
    need(m["resolve"]["root"] in pkgs, "METADATA_ROOT")
    p = pkgs[m["resolve"]["root"]]
    need((p["name"], p["version"]) == root_key, "METADATA_ROOT")
    seen, selected = set(), {}
    for n in nodes:
        p = pkgs[n["id"]]
        k = (p["name"], p["version"])
        if p["source"] is None and k in local_paths:
            need(k not in seen and Path(p["manifest_path"]).resolve() == local_paths[k].resolve(), "LOCAL_METADATA_PATH")
            seen.add(k)
        else:
            need(p["source"] == REGISTRY and k not in selected, "METADATA_ORIGIN")
            selected[k] = (sorted(n["features"]), Path(p["manifest_path"]).parent)
    need(seen == set(local_paths), "LOCAL_METADATA_SET")
    return selected

def verify_unpacked(archive, source, slug):
    # Compare every archive file with the actual selected source bytes, not
    # Cargo's self-reported extraction marker. No extraction or repair here.
    plain(source)
    need(source.is_dir() and source.name == slug, "UNPACKED_SOURCE_PATH")
    expected = {}
    with tarfile.open(archive, "r:gz") as tar:
        for m in tar:
            q = PurePosixPath(m.name)
            need(not q.is_absolute() and q.parts and q.parts[0] == slug and ".." not in q.parts and "\\" not in m.name,
                 "ARCHIVE_PATH")
            if m.isdir():
                continue
            need(m.isfile() and len(q.parts) > 1, "ARCHIVE_MEMBER_TYPE")
            rel = PurePosixPath(*q.parts[1:]).as_posix()
            need(rel not in expected and rel != ".cargo-ok", "ARCHIVE_DUPLICATE")
            expected[rel] = hashlib.file_digest(tar.extractfile(m), "sha256").hexdigest()
    actual = {}
    def walk_error(e):
        raise e
    for d, dirs, files in os.walk(source, followlinks=False, onerror=walk_error):
        for n in dirs + files:
            plain(Path(d) / n)
        for n in files:
            p = Path(d) / n
            rel = p.relative_to(source).as_posix()
            if rel == ".cargo-ok":
                continue  # Cargo-owned extraction marker only; not source.
            actual[rel] = digest(p)
    if actual != expected:
        # EV-0145: the pinned archive has two case-only README names.
        # Accept a Windows alias only when both names expose the exact same
        # reviewed bytes, and the entire remaining inventory is exact.
        a, b = "README.md", "Readme.md"
        need(sys.platform == "win32" and slug == "static_vcruntime-3.0.0" and
             digest(archive) == "ff7589a1859b09232522bb9edf076ca7fcf14ded96685d3fa629db73023ffbb7" and
             len(expected) == 12 and len(actual) == 11 and
             set(expected)-set(actual) == {a} and b in actual and
             not (set(actual)-set(expected)) and
             all(expected[k] == v for k,v in actual.items()),
             "UNPACKED_SOURCE_MISMATCH: " + slug)
        plain(source/a)
        plain(source/b)
        proof = {"package":slug,"missingSpelling":a,"enumeratedSpelling":b,
                 "archiveReadmeUpperSha256":expected[a],"archiveReadmeMixedSha256":expected[b],
                 "actualSha256":digest(source/a),"sameFile":os.path.samefile(source/a,source/b)}
        print("P2_README_ALIAS_PROOF",json.dumps(proof,sort_keys=True),flush=True)
        need(proof["sameFile"] and expected[a] == expected[b] == proof["actualSha256"] == digest(source/b),
             "README_ALIAS_BYTES_OR_IDENTITY_DIFFER")
        # All 12 archive members have verified accessible bytes; physical
        # Windows inventory has 11 files. Record both denominators.
        REPORT.setdefault("windowsReadmeAliases",[]).append(proof)
    return len(expected)

def validate_graphs(root, probe, env):
    sk = ("academiq-p0-store", "0.1.0")
    dk = ("academiq-p0-integrated", "0.1.0")
    a = json.loads((probe / "audit.json").read_bytes())
    with zipfile.ZipFile(probe / "store/store-dependency-review.zip") as z:
        b = json.loads(z.read("review-index.json"))
    need(a["lockSha256"] == PINS["Cargo.lock"] and b["lockSha256"] == PINS["store/Cargo.lock"], "REVIEW_LOCK")
    reviewed_a, reviewed_b = reviewed(a["packages"], 246), reviewed(b["packages"], 20)
    need(all(reviewed_a.get(k, v) == v for k, v in reviewed_b.items()), "REVIEW_CONFLICT")
    approved = reviewed_a | reviewed_b
    with zipfile.ZipFile(probe / "packages/p0-candidate-001/academiq-p0-local.zip") as z:
        raw = z.read("manifest.json")
    need(sha(raw) == PACKAGE_MANIFEST, "REVIEWED_MANIFEST")
    manifest = json.loads(raw)
    need(manifest["lockSha256"] == PINS["integrated/Cargo.lock"], "INTEGRATED_MANIFEST_LOCK")
    reference = {(p["name"], p["version"]): (p["checksum"], sorted(p["features"])) for p in manifest["selectedDependencies"]}
    need(len(reference) == len(manifest["selectedDependencies"]) == 252, "REFERENCE_GRAPH")
    store, desk = root / "store", root / "integrated"
    sl = lock_records(store / "Cargo.lock", {sk})
    dl = lock_records(desk / "Cargo.lock", {sk, dk})
    # A lock also contains inactive, other-platform records. Compare those
    # to the exact prior lock union; rights review applies to selected nodes.
    prior_base = lock_records(probe / "Cargo.lock", {("academiq-p0-native-probe", "0.1.0")})
    prior_store = lock_records(probe / "store/Cargo.lock", {sk})
    need(all(prior_base.get(k, v) == v for k, v in prior_store.items()), "PRIOR_LOCK_CONFLICT")
    known = prior_base | prior_store
    need(sl == prior_store and all(known.get(k) == v for k, v in dl.items()), "LOCK_PROVENANCE_MISMATCH")
    dg = graph(metadata(desk, env, LOGDIR / "desktop-metadata.json"), {dk: desk / "Cargo.toml", sk: store / "Cargo.toml"}, dk)
    sg = graph(metadata(store, env, LOGDIR / "store-metadata.json"), {sk: store / "Cargo.toml"}, sk)
    need({k: (dl.get(k), f) for k, (f, _) in dg.items()} == reference and all(approved.get(k) == dl[k] for k in dg), "DESKTOP_GRAPH_FEATURE_MISMATCH")
    need(set(sg) == set(reviewed_b) and all(sl.get(k) == reviewed_b[k] and k in reference and set(f) <= set(reference[k][1]) for k, (f, _) in sg.items()), "STORE_GRAPH_FEATURE_MISMATCH")
    cache = probe / ".cargo-home/registry"
    checked, file_count = {}, 0
    for selected, lock in ((dg, dl), (sg, sl)):
        for k, (features, source) in sorted(selected.items()):
            slug = "-".join(k)
            plain(source)
            need(source.resolve().parent.parent == (cache / "src").resolve(), "REGISTRY_SOURCE_LOCATION")
            archives = list((cache / "cache").glob("*/" + slug + ".crate"))
            need(len(archives) == 1 and digest(archives[0]) == lock[k], "ARCHIVE_CHANGED: " + slug)
            if source not in checked:
                checked[source] = lock[k]
                file_count += verify_unpacked(archives[0], source, slug)
            else:
                need(checked[source] == lock[k], "SOURCE_IDENTITY")
    REPORT.update(desktopRegistryPackages=len(dg), storeRegistryPackages=len(sg),
                  unpackedPackages=len(checked), unpackedFiles=file_count,
                  desktopGraphFeatures="exact", storeGraphFeatures="reviewed subset; exact standalone lock")
    print("P2_GRAPH_AND_UNPACKED_OK", len(dg), len(sg), file_count, flush=True)

def execute_tests(root, env):
    store = root / "store"
    fixture = root / "native-tests"
    fixture.mkdir()
    test_env = env | {"ACADEMIQ_FIXTURE_ROOT": str(fixture)}
    # Use Cargo JSON artifact output to identify the exact generated test binary.
    log = LOGDIR / "test-build.jsonl"
    with log.open("xb") as f, (LOGDIR / "test-build.stderr.log").open("xb") as err:
        p = subprocess.run(["rustup", "run", TOOLCHAIN, "cargo", "test", "--lib", "--no-run", "--locked", "--offline",
                            "--target", TARGET, "--jobs", "2", "--message-format=json"], cwd=store, env=test_env,
                           stdout=f, stderr=err, timeout=3600)
    need(p.returncode == 0, "NATIVE_TEST_COMPILE_FAILED")
    artifacts = []
    for line in log.read_bytes().splitlines():
        item = json.loads(line)
        if item.get("reason") == "compiler-artifact" and item.get("profile", {}).get("test") and item.get("executable") and item["target"]["name"] == "academiq_p0_store":
            artifacts.append(Path(item["executable"]))
    need(len(artifacts) == 1, "TEST_EXECUTABLE_ID")
    exe = artifacts[0]
    need(exe.resolve().parent == (root / "target" / TARGET / "debug/deps").resolve(), "TEST_EXECUTABLE_PATH")
    REPORT["testExecutableSha256"] = digest(exe)
    listing = subprocess.check_output([str(exe), "--list"], cwd=store, env=test_env, timeout=60).decode("utf-8")
    write(LOGDIR / "test-inventory.txt", listing.encode())
    names = [line.removesuffix(": test") for line in listing.splitlines() if line.endswith(": test") and any(part.startswith("fx09_") for part in line.split("::"))]
    need(len(names) == len(set(names)) == 12, "P2_TEST_INVENTORY")
    with (LOGDIR / "native-tests.log").open("xb") as f:
        p = subprocess.run([str(exe), "fx09_", "--nocapture", "--test-threads=1"], cwd=store, env=test_env,
                           stdout=f, stderr=subprocess.STDOUT, timeout=900)
    output = (LOGDIR / "native-tests.log").read_text(encoding="utf-8", errors="replace")
    passed = set(re.findall(r"^test (\S+) \.\.\. ok\s*$", output, re.M))
    # --nocapture can interleave diagnostics with harness lines. The exact
    # inventory and authoritative summary are required; individual lines are
    # retained for review, not treated as a separate invented denominator.
    need(p.returncode == 0 and re.search(r"test result: ok\. 12 passed; 0 failed; 0 ignored;", output), "P2_NATIVE_TEST_FAILURE")
    need(digest(exe) == REPORT["testExecutableSha256"], "TEST_EXE_CHANGED")
    REPORT.update(nativeTests=12, nativeTestLogSha256=digest(LOGDIR / "native-tests.log"), nativeTestNamedOk=len(passed & set(names)))
    print("P2_NATIVE_TESTS_PASSED 12/12", flush=True)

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


def sql_probe(root):
    # Exercise exact staged SQL in an independent in-memory SQLite engine.
    # This is preflight only, never native acceptance.
    db=sqlite3.connect(":memory:")
    try:
        db.execute("PRAGMA foreign_keys=ON")
        for i in range(1,13):
            source=(root/"store/migrations"/f"{i:03}.sql").read_text(encoding="utf-8")
            db.executescript(source)
            db.execute("INSERT INTO schema_migration VALUES(?,?,?)",(i,sha(source.encode()),1801562400000))
            db.execute(f"PRAGMA user_version={i}")
            db.commit()
        db.executescript((root/"store/src/fx09_fixture.sql").read_text(encoding="utf-8"))
        need(db.execute("PRAGMA integrity_check").fetchall()==[("ok",)] and not db.execute("PRAGMA foreign_key_check").fetchall(),"SQL_PREFLIGHT_INTEGRITY")
        query=(root/"store/src/fx09_overview.sql").read_text(encoding="utf-8")
        rows=db.execute(query,("2027-02-02",)).fetchall()
        need([r[1] for r in rows]==["past","today","future","later","A1","unknown"],"SQL_PREFLIGHT_ORDER")
        need([r[10] for r in rows]==["OVERDUE","TODAY","UPCOMING","UPCOMING","FOLLOW_UP","FOLLOW_UP"],"SQL_PREFLIGHT_BUCKETS")
        need(rows[4][3:8]==("UNKNOWN",None,"DATE_ONLY","2027-02-01","PENDING"),"SQL_PREFLIGHT_ASSESSMENT")
        need(db.execute("SELECT count(*) FROM task_event").fetchone()==(7,),"SQL_PREFLIGHT_HISTORY")
        REPORT["sqlPreflight"]="passed"
        REPORT["pythonSQLite"]=sqlite3.sqlite_version
        print("P2_SQL_PREFLIGHT_OK",flush=True)
    finally:db.close()

def main(revision):
    global LOGDIR
    need(sys.platform=="win32" and ctypes.windll.shell32.IsUserAnAdmin() and sys.maxsize>2**32,"ELEVATED_X64_WINDOWS_REQUIRED")
    repo=Path.cwd().absolute()
    plain(repo)
    need(Path(git(repo,"rev-parse","--show-toplevel").decode().strip()).resolve()==repo.resolve(),"PRIMARY_REPO")
    origin=git(repo,"config","--get","remote.origin.url").decode().strip().rstrip("/").removesuffix(".git")
    need(origin in ("https://github.com/Sonkhe-Shongwe/AcademIQ-","git@github.com:Sonkhe-Shongwe/AcademIQ-","ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-"),"REPO_IDENTITY")
    need(re.fullmatch("[a-f0-9]{40}",revision) and git(repo,"rev-parse",revision+"^").decode().strip()==SOURCE,"HANDOFF_REVISION")
    self_path=Path(__file__).absolute()
    plain(self_path)
    need(self_path==repo/".academiq-local/diagnostics/p2_target_build.py","RUNNER_PATH")
    need(self_path.read_bytes()==git(repo,"show",revision+":research/probes/p2_native/build_target.py"),"RUNNER_IDENTITY")
    probe=repo/".academiq-local/p0-native";plain(probe)
    phase("preflight")
    checkpoint(probe)
    need(any(x.split()[0]==TOOLCHAIN for x in command(["rustup","toolchain","list"],repo).splitlines() if x.strip()),"PINNED_TOOLCHAIN_MISSING")
    rust=command(["rustup","run",TOOLCHAIN,"rustc","--version"],repo)
    cargo=command(["rustup","run",TOOLCHAIN,"cargo","--version"],repo)
    need(TARGET in command(["rustup","target","list","--installed","--toolchain",TOOLCHAIN],repo).splitlines(),"MSVC_TARGET_MISSING")
    views=webviews();need(bool(views),"WEBVIEW2_MISSING")
    local=repo/".academiq-local";plain(local)
    base=local/"p2-native";base.mkdir(exist_ok=True);plain(base)
    root=base/"target-001";root.mkdir()
    LOGDIR=root/"logs";LOGDIR.mkdir()
    REPORT.update(sourceHead=SOURCE,handoffRevision=revision,attempt=1,runnerBlob=blob(self_path.read_bytes()),elevated=True,windowsVersion=platform.version(),rust=rust,cargo=cargo,webviews=views,
        localHead=git(repo,"rev-parse","HEAD").decode().strip(),trackedDirty=bool(git(repo,"--no-optional-locks","status","--porcelain","--untracked-files=no").strip()),untrackedPresent=bool(git(repo,"ls-files","--others","--exclude-standard").strip()),diskFreeBefore=shutil.disk_usage(repo).free)
    phase("staging")
    pins=stage(repo,root,probe);REPORT["sourcePins"]=pins;REPORT["trackedSourcePins"]=len(INPUTS)
    verify_stage(root,pins)
    phase("sql-preflight");sql_probe(root)
    env=os.environ.copy()
    for k in list(env):
        if k.startswith(("CARGO_PROFILE_","CARGO_TARGET_","CARGO_BUILD_","CARGO_ENCODED_","CARGO_REGISTRIES_","SQLITE_","LIBSQLITE3_")) or k in ("RUSTFLAGS","RUSTDOCFLAGS","RUSTC","RUSTC_WRAPPER","RUSTC_WORKSPACE_WRAPPER","TAURI_CONFIG"):
            env.pop(k,None)
    env.update(CARGO_HOME=str(probe/".cargo-home"),CARGO_TARGET_DIR=str(root/"target"),CARGO_NET_OFFLINE="true",CARGO_REGISTRIES_CRATES_IO_PROTOCOL="sparse",LIBSQLITE3_SYS_USE_PKG_CONFIG="0")
    phase("locked-graph-and-unpacked-sources");validate_graphs(root,probe,env)
    phase("native-tests");execute_tests(root,env)
    verify_stage(root,pins);checkpoint(probe)
    phase("desktop-test")
    desk=root/"integrated"
    cargo_run(desk,env,LOGDIR/"desktop-test.log","test","--locked","--offline","--target",TARGET,"--jobs","2","--bin","academiq-p2-fx09","fx09_json_escapes_controls_and_quotes","--","--test-threads=1")
    log=(LOGDIR/"desktop-test.log").read_text(encoding="utf-8",errors="replace")
    need(re.search(r"test result: ok\. 1 passed; 0 failed; 0 ignored;",log),"DESKTOP_TEST_FAILURE")
    REPORT.update(desktopTests=1,desktopTestLogSha256=digest(LOGDIR/"desktop-test.log"))
    phase("desktop-build")
    cargo_run(desk,env,LOGDIR/"desktop-build.log","build","--locked","--offline","--target",TARGET,"--jobs","2","--color","never","--bin","academiq-p2-fx09")
    exe=root/"target"/TARGET/"debug/academiq-p2-fx09.exe"
    REPORT.update(desktopExecutableSha256=digest(exe),desktopBuildLogSha256=digest(LOGDIR/"desktop-build.log"))
    verify_stage(root,pins);checkpoint(probe)
    REPORT.update(diskFreeAfter=shutil.disk_usage(repo).free,stage="complete",status="COMPLETE",acceptanceAwarded=False)
    write(LOGDIR/"receipt.json",json.dumps(REPORT,indent=2).encode())
    print("P2_TARGET_BUILD_RESULT",json.dumps({k:v for k,v in REPORT.items() if k!="sourcePins"},sort_keys=True),flush=True)
    print("Return summary only; no desktop launch yet.",flush=True)

if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("--revision",required=True);args=parser.parse_args()
    try:main(args.revision)
    except Exception as e:
        REPORT["status"]="STOP"
        # No arbitrary exception text or absolute paths exported.
        failure=str(e) if isinstance(e,RuntimeError) and re.fullmatch(r"[A-Z0-9_ :./-]+",str(e)) else type(e).__name__
        REPORT["failure"]=failure
        if LOGDIR is not None:write(LOGDIR/"failure.json",json.dumps(REPORT,indent=2).encode())
        print("P2_TARGET_STOP",REPORT.get("stage","startup"),failure,flush=True)
        print("Preserve attempt. Do not rerun, repair, install or launch.",flush=True)
        sys.exit(1)
