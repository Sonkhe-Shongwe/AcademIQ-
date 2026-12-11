"""ADR-028: one-time private Ubuntu-24.04 P1 verification setup.
No sudo, system packages, global pip/npm, policy overrides, or real documents.
Run from the owner primary clone using the exact tracked Git archive.
"""
import hashlib, json, os, pathlib, platform, shutil, stat, subprocess, sys, tarfile, urllib.parse, urllib.request, zipfile

PIN = "22.16.0"
NODE_FILE = "node-v22.16.0-linux-x64.tar.xz"
NODE_HASH = "f4cb75bb036f0d0eddf6b79d9596df1aaab9ddccd6a20bf489be5abe9467e84e"
WHEELS = [
    ("pip", "25.3", "pip-25.3-py3-none-any.whl", "9655943313a94722b7774661c21049070f6bbb0a1516bf02f7c8d5d9201514cd"),
    ("playwright", "1.57.0", "playwright-1.57.0-py3-none-manylinux1_x86_64.whl", "284ed5a706b7c389a06caa431b2f0ba9ac4130113c3a779767dda758c2497bb1"),
    ("greenlet", "3.2.4", "greenlet-3.2.4-cp312-cp312-manylinux_2_24_x86_64.manylinux_2_28_x86_64.whl", "3b3812d8d0c9579967815af437d96623f45c0f2ae5f04e366de62a12d83a8fb0"),
    ("pyee", "13.0.0", "pyee-13.0.0-py3-none-any.whl", "48195a3cddb3b1515ce0695ed76036b5ccc2ef3a9f963ff9f77aec0139845498"),
    ("typing-extensions", "4.15.0", "typing_extensions-4.15.0-py3-none-any.whl", "f0fa19c6845758ab08074a0cfa8b7aecb71c999ca73d62883bc25cc018c4e548"),
]
PINS = {
    "src/portable/core/academic_records.cjs": "7951d0d260a9b95b2ccd2dcb4704eca740a60ac1",
    "src/portable/core/workspace_reads.cjs": "f57c603076fdf94b62a8c88a4a11c5fd769c999f",
    "src/portable/workspace/server.cjs": "ac2976eceea140f1c7ca219208e3a1e834c33299",
    "src/portable/workspace/views.cjs": "04a881008b8abe132c7bef060251860b87550a28",
    "tests/portable/workspace_browser.py": "aaa43286fa99b3784d3302efc1af7917e848dcc3",
    "tests/portable/workspace_http.py": "a82d54770684ea0be18259ab798b358bf2158ab9",
    "tests/portable/workspace_fixture.cjs": "173353133be1919800ae073bb658e3bf7b0aa553",
    "docs/implementation/A5_REQUEST_SCHEMAS.json": "174369efb65a1a9f9f7856ca37ed7d25c44272aa",
}

def need(condition, message):
    if not condition:
        raise RuntimeError(message)

def sha(p):
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def gitblob(p):
    b = p.read_bytes()
    return hashlib.sha1(b"blob " + str(len(b)).encode() + b"\0" + b).hexdigest()

def get(url, host):
    need(urllib.parse.urlsplit(url).scheme == "https" and urllib.parse.urlsplit(url).hostname == host, "Unexpected download origin")
    r = urllib.request.urlopen(url, timeout=90)
    need(urllib.parse.urlsplit(r.url).scheme == "https" and urllib.parse.urlsplit(r.url).hostname == host, "Unexpected redirect")
    return r

def download(url, host, dest, expected):
    print("Downloading", dest.name, flush=True)
    with get(url, host) as r, dest.open("xb") as f:
        shutil.copyfileobj(r, f)
    need(sha(dest) == expected, "Publisher SHA256 mismatch: " + dest.name)
    print("HASH_OK", dest.name, expected, flush=True)

def run(args, env, cwd):
    print("RUN", " ".join(map(str, args)), flush=True)
    subprocess.run(list(map(str, args)), env=env, cwd=cwd, check=True)

def main():
    os.umask(0o077)
    need(len(sys.argv) == 2, "Supply the exact Git archive path")
    need(sys.version_info[:2] == (3, 12) and platform.machine() == "x86_64", "Expected x86-64 Python 3.12")
    need("microsoft" in platform.release().lower() and os.getuid() != 0, "Expected existing WSL non-root Linux user (Administrator PowerShell host)")
    distro = pathlib.Path("/etc/os-release").read_text()
    need('ID=ubuntu' in distro and 'VERSION_ID="24.04"' in distro, "Expected Ubuntu 24.04")
    home = pathlib.Path.home().resolve()
    need(subprocess.check_output(["stat", "-f", "-c", "%T", str(home)], text=True).strip() == "ext2/ext3", "Linux ext4-family private home required; do not use /mnt/c storage")
    need(shutil.disk_usage(home).free >= 2 * 1024**3, "At least 2 GiB Linux free space required")
    root = home / ".academiq-p1-verification"
    root.mkdir(mode=0o700)  # Deliberately fail on existing or interrupted setup; preserve it.
    dirs = {k:root/k for k in ("downloads","snapshot","packages","notices","browsers","qa","tmp","profile","cache","config")}
    for p in dirs.values():
        p.mkdir(mode=0o700)
    print("PRIVATE_ROOT", root, "uid", os.getuid(), "mode", oct(stat.S_IMODE(root.stat().st_mode)), flush=True)
    archive = pathlib.Path(sys.argv[1]).resolve(strict=True)
    print("SOURCE_ARCHIVE_SHA256", sha(archive), flush=True)
    with tarfile.open(archive, "r:") as tar:
        for member in tar.getmembers():
            need(member.isdir() or member.isfile(), "Unexpected source archive member")
        tar.extractall(dirs["snapshot"], filter="data")
    snapshot = dirs["snapshot"]
    for name, expected in PINS.items():
        need(gitblob(snapshot/name) == expected, "Source identity mismatch: "+name)
        print("SOURCE_PIN_OK", name, expected, flush=True)
    # Retain all original downloaded packages and notices, never republish them.
    for name, version, filename, expected in WHEELS:
        with get("https://pypi.org/pypi/"+name+"/"+version+"/json", "pypi.org") as r:
            meta = json.load(r)
        matches = [x for x in meta["urls"] if x["filename"] == filename and x["digests"]["sha256"] == expected and not x.get("yanked")]
        need(len(matches)==1, "Pinned wheel metadata mismatch: "+filename)
        dest = dirs["downloads"]/filename
        download(matches[0]["url"], "files.pythonhosted.org", dest, expected)
        with zipfile.ZipFile(dest) as z:
            notices = [n for n in z.namelist() if ".dist-info/" in n and ("license" in n.lower() or "notice" in n.lower()) and not n.endswith("/")]
            need(bool(notices), "Missing wheel license/notice: "+filename)
            p = dirs["notices"]/name
            p.mkdir(mode=0o700)
            for i, n in enumerate(notices):
                (p/("%03d-"%i+pathlib.PurePosixPath(n).name)).write_bytes(z.read(n))
            metadata = [n for n in z.namelist() if n.endswith(".dist-info/METADATA")]
            need(len(metadata)==1, "Missing exact wheel metadata")
            (p/"METADATA").write_bytes(z.read(metadata[0]))
            print("NOTICES_RETAINED", name, len(notices), flush=True)
    node_archive = dirs["downloads"]/NODE_FILE
    download("https://nodejs.org/dist/v"+PIN+"/"+NODE_FILE, "nodejs.org", node_archive, NODE_HASH)
    with tarfile.open(node_archive, "r:xz") as tar:
        tar.extractall(root, filter="data")
    node = root/("node-v"+PIN+"-linux-x64")
    need((node/"LICENSE").is_file(), "Node license missing")
    shutil.copyfile(node/"LICENSE", dirs["notices"]/"node-LICENSE")
    env = {k:v for k,v in os.environ.items() if not k.startswith(("PIP_","PLAYWRIGHT_","PYTHON")) and k not in ("NODE_OPTIONS","NODE_PATH","LD_PRELOAD","LD_LIBRARY_PATH")}
    env.update(PATH=str(node/"bin")+":/usr/bin:/bin", HOME=str(dirs["profile"]), TMPDIR=str(dirs["tmp"]),
               XDG_CACHE_HOME=str(dirs["cache"]), XDG_CONFIG_HOME=str(dirs["config"]),
               PYTHONNOUSERSITE="1", PIP_CONFIG_FILE="/dev/null", PLAYWRIGHT_BROWSERS_PATH=str(dirs["browsers"]),
               PLAYWRIGHT_SKIP_BROWSER_GC="1")
    py = sys.executable
    # Bootstrap pip from the verified wheel itself; do not install pip or require python3-venv system package.
    env["PYTHONPATH"] = str(dirs["downloads"]/WHEELS[0][2])
    run([py,"-S","-m","pip","--isolated","--disable-pip-version-check","install","--no-index","--no-deps","--no-cache-dir","--target",dirs["packages"],*[dirs["downloads"]/x[2] for x in WHEELS[1:]]],env,root)
    env["PYTHONPATH"] = str(dirs["packages"])
    run([node/"bin/node","--version"],env,root)
    run([node/"bin/node","-e","const {DatabaseSync}=require('node:sqlite');console.log(new DatabaseSync(':memory:').prepare('select sqlite_version() v').get())"],env,root)
    run([py,"-S","-c","import importlib.metadata as m; import playwright.sync_api,greenlet,pyee,typing_extensions; print({k:m.version(k) for k in ('playwright','greenlet','pyee','typing-extensions')})"],env,root)
    manifest = dirs["packages"]/"playwright/driver/package/browsers.json"
    manifest_data=json.loads(manifest.read_text())
    chrome=next(x for x in manifest_data["browsers"] if x["name"]=="chromium")
    need(chrome["revision"]=="1200" and chrome["browserVersion"]=="143.0.7499.4","Unexpected browser manifest")
    shutil.copyfile(manifest, dirs["notices"]/"playwright-browsers.json")
    # Official Playwright downloader, private cache, no install-deps, no system package manager.
    run([py,"-S","-m","playwright","install","--dry-run","--no-shell","chromium"],env,root)
    run([py,"-S","-m","playwright","install","--no-shell","chromium"],env,root)
    chrome_path=dirs["browsers"]/"chromium-1200/chrome-linux64/chrome"
    need(chrome_path.is_file(), "Unexpected Chrome for Testing executable path")
    notices=[p for p in chrome_path.parent.iterdir() if p.is_file() and ("license" in p.name.lower() or "notice" in p.name.lower())]
    need(bool(notices), "Browser distribution notices missing; stop for rights review")
    for p in notices:
        shutil.copyfile(p, dirs["notices"]/("browser-"+p.name))
    print("BROWSER_LOCAL_SHA256",sha(chrome_path),flush=True)
    # No system dependencies are installed; stop on a missing library.
    ldd = subprocess.run(["ldd",str(chrome_path)],env=env,text=True,capture_output=True)
    print(ldd.stdout,ldd.stderr,flush=True)
    need(ldd.returncode==0 and "not found" not in ldd.stdout+ldd.stderr,"Missing browser system libraries: separate approval required; do not install")
    run([chrome_path,"--version"],env,root)
    env["ACADEMIQ_CHROMIUM"]=str(chrome_path)
    env["ACADEMIQ_QA_ROOT"]=str(dirs["qa"])
    print("SETUP_READY: exact source pins checked; proceeding to permitted synthetic browser test",flush=True)
    # No change to managed policy or sandbox settings. Browser test is exact EV-0119.
    run([py,"-S",snapshot/"tests/portable/workspace_browser.py"],env,snapshot)
    print("ADR028_BROWSER_BATCH_PASSED",flush=True)

if __name__=="__main__":
    try:
        main()
    except Exception as e:
        print("ADR028_STOP:",type(e).__name__,str(e),file=sys.stderr,flush=True)
        sys.exit(1)
