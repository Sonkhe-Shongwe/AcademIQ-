"""ADR-030: reconcile P1-WSL-002 and refresh signed APT metadata.
Root only for approved Ubuntu libraries; non-root for synthetic browser tests.
"""
import hashlib, json, os, pathlib, platform, re, runpy, shutil, stat, subprocess, sys, tarfile

APPROVED = {"libnspr4", "libnss3", "libasound2t64", "libasound2-data"}
DIRECT = ["libnspr4", "libnss3", "libasound2t64"]
def need(ok, msg):
    if not ok: raise RuntimeError(msg)
def capture(args, env=None):
    p = subprocess.run(args, env=env, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    print(p.stdout, end="", flush=True)
    need(p.returncode == 0, "Command failed: " + str(args[0]))
    return p.stdout
def save(path, data):
    with path.open("xb") as f: f.write(data)
def digest(p):
    with p.open("rb") as f: return hashlib.file_digest(f,"sha256").hexdigest()
def distro():
    need("microsoft" in platform.release().lower() and platform.machine()=="x86_64", "Expected x86-64 WSL")
    data=pathlib.Path("/etc/os-release").read_text()
    need("ID=ubuntu" in data and 'VERSION_ID="24.04"' in data, "Expected Ubuntu 24.04")

def libraries():
    need(os.getuid()==0,"Root required for approved libraries only")
    env=dict(os.environ,LC_ALL="C",LANG="C")
    need(not capture(["dpkg","--audit"],env).strip(),"Pending package changes: stop")
    # Approved index refresh only; no upgrade, repository configuration or toolchain changes.
    security=["-o","APT::Get::AllowUnauthenticated=false","-o","Acquire::AllowInsecureRepositories=false","-o","Acquire::AllowDowngradeToInsecureRepositories=false","-o","Acquire::Check-Valid-Until=true"]
    def installed():
        return dict(line.split("\t",1) for line in subprocess.check_output(["dpkg-query","-W","-f=${binary:Package}\\t${db:Status-Abbrev} ${Version}\\n"],text=True).splitlines())
    before=installed()
    capture(["apt-get",*security,"--error-on=any","update"],env)
    need(installed()==before,"Package state changed during index refresh")
    print("ADR030_INDEX_READY",flush=True)
    capture(["apt-cache","policy",*sorted(APPROVED)],env)
    opts=["apt-get",*security,"--no-install-recommends","--no-upgrade","--no-remove"]
    def plan(packages):
        output=capture(opts+["-s","install"]+packages,env)
        need(not re.search(r"^(Remv|Purg)\s",output,re.M),"Removal proposed")
        pins=[]
        for line in output.splitlines():
            if line.startswith("Inst "):
                match=re.fullmatch(r"Inst (\S+) \((\S+) (.+)\)",line)
                need(match is not None,"Upgrade or unrecognized package plan: "+line)
                name,version,origin=match.groups()
                need(name in APPROVED and re.search(r"Ubuntu:24\.04/noble(?:-updates|-security)?(?:\s|\[|$)",origin),"Unapproved package/origin: "+line)
                pins.append(name+"="+version)
            if line.startswith("Conf "):
                need(line.split()[1] in APPROVED,"Unapproved configuration: "+line)
        summary=re.search(r"^(\d+) upgraded, (\d+) newly installed, (\d+) to remove and \d+ not upgraded\.",output,re.M)
        need(summary is not None and tuple(map(int,summary.groups()))==(0,len(pins),0),"Unexpected APT transaction counts")
        need(len(pins)==len(set(pins)),"Duplicate proposed package")
        return sorted(pins)
    pins=plan(DIRECT)
    if pins:
        need(plan(pins+DIRECT)==pins,"Package plan changed")
        print("APPROVED_INSTALL_PLAN",pins,flush=True)
        # Resolve all archives before permitting dpkg to change installed packages.
        subprocess.run(opts+["-y","--download-only","install"]+pins+DIRECT,env=env,check=True)
        need(installed()==before,"Package state changed during archive acquisition")
        need(plan(pins+DIRECT)==pins,"Package plan changed after downloads")
        print("ADR030_ARCHIVES_READY",flush=True)
        subprocess.run(opts+["-y","--no-download","install"]+pins+DIRECT,env=env,check=True)
    else: print("NO_NEW_PACKAGES_NEEDED",flush=True)
    need(not capture(["dpkg","--audit"],env).strip(),"Incomplete package configuration")
    after=installed()
    changed={k for k in before.keys()|after.keys() if before.get(k)!=after.get(k)}
    need(all(k.split(":")[0] in APPROVED for k in changed),"Unexpected package state change: "+str(changed))
    for package in sorted(APPROVED):
        result=capture(["dpkg-query","-W","-f=${db:Status-Abbrev} ${Version}\\n",package],env)
        need(result.startswith("ii "),"Package not installed: "+package)
    print("ADR030_LIBRARIES_READY",flush=True)

def browser(archive, tests=False):
    need(os.getuid()!=0 and sys.version_info[:2]==(3,12),"Expected non-root Python 3.12")
    os.umask(0o077)
    root=pathlib.Path.home()/".academiq-p1-verification"
    need(root.resolve()==root and root.is_dir() and root.stat().st_uid==os.getuid() and stat.S_IMODE(root.stat().st_mode)==0o700,"Private root identity/mode mismatch")
    need(subprocess.check_output(["stat","-f","-c","%T",str(root)],text=True).strip()=="ext2/ext3","Private Linux filesystem required")
    need(digest(pathlib.Path(archive))=="07cfdbe2d2ffc71ecb571635fbb2c9d379685d16615413ef56b5a59a533d0d75","Original archive differs from diagnostic")
    snap=root/"snapshot"
    with tarfile.open(archive,"r:") as tf:
        count=0
        for member in tf.getmembers():
            if member.isdir(): continue
            need(member.isfile(),"Unexpected archived member")
            p=snap/member.name
            need(p.resolve().is_relative_to(snap.resolve()) and p.is_file() and not p.is_symlink(),"Snapshot path mismatch")
            with tf.extractfile(member) as f: expected=hashlib.file_digest(f,"sha256").hexdigest()
            need(digest(p)==expected,"Snapshot file changed: "+member.name)
            count+=1
    print("SOURCE_ARCHIVE_SHA256",digest(pathlib.Path(archive)),"FILES_MATCHED",count,flush=True)
    original=runpy.run_path(str(snap/"research/probes/p1_wsl/prepare.py"))
    for path,h in original["PINS"].items(): need(original["gitblob"](snap/path)==h,"Source pin mismatch: "+path)
    for _,_,filename,h in original["WHEELS"]: need(digest(root/"downloads"/filename)==h,"Retained wheel mismatch")
    need(digest(root/"downloads"/original["NODE_FILE"])==original["NODE_HASH"],"Node archive mismatch")
    recovered=root/"recovery-003"
    if not tests: recovered.mkdir(mode=0o700)
    else: need(recovered.is_dir(),"Readiness evidence missing")
    chrome=root/"browsers/chromium-1200/chrome-linux64/chrome"
    node=root/"node-v22.16.0-linux-x64/bin"
    env={k:v for k,v in os.environ.items() if not k.startswith(("PIP_","PLAYWRIGHT_","PYTHON")) and k not in ("NODE_OPTIONS","NODE_PATH","LD_PRELOAD","LD_LIBRARY_PATH")}
    env.update(PATH=str(node)+":/usr/bin:/bin",HOME=str(root/"profile"),TMPDIR=str(root/"tmp"),XDG_CACHE_HOME=str(root/"cache"),XDG_CONFIG_HOME=str(root/"config"),PYTHONNOUSERSITE="1",PYTHONPATH=str(root/"packages"),PLAYWRIGHT_BROWSERS_PATH=str(root/"browsers"),PLAYWRIGHT_SKIP_BROWSER_GC="1",ACADEMIQ_CHROMIUM=str(chrome),ACADEMIQ_QA_ROOT=str(root/"qa"))
    capture([str(node/"node"),"--version"],env)
    capture([str(node/"node"),"-e","console.log(require('node:sqlite').DatabaseSync ? new (require('node:sqlite').DatabaseSync)(':memory:').prepare('select sqlite_version() v').get() : 'missing')"],env)
    manifest=json.loads((root/"packages/playwright/driver/package/browsers.json").read_text())
    need(any(x["name"]=="chromium" and x["revision"]=="1200" and x["browserVersion"]=="143.0.7499.4" for x in manifest["browsers"]),"Browser manifest changed")
    libs=capture(["ldd",str(chrome)],env)
    if not tests: save(recovered/"ldd.txt",libs.encode())
    need("not found" not in libs,"Unresolved system libraries")
    ver=capture([str(chrome),"--version"],env)
    need("143.0.7499.4" in ver,"Unexpected browser version")
    browser_hash=digest(chrome)
    need(browser_hash=="2e61bc3fd990bd4d7b419ef6b6303c67aaed683e5b83b3b25e416f015f343209","Browser changed since diagnostic")
    print("BROWSER_LOCAL_SHA256",browser_hash,flush=True)
    if tests:
        marker=json.loads((recovered/"ready.json").read_text())
        need(marker=={"browser":browser_hash,"archive":digest(pathlib.Path(archive)),"credits":digest(recovered/"chrome-credits.html")},"Readiness marker mismatch")
        print("ADR030_TEST_START",flush=True)
        subprocess.run([sys.executable,"-S",str(snap/"tests/portable/workspace_browser.py")],env=env,cwd=snap,check=True)
        print("ADR030_BROWSER_BATCH_PASSED",flush=True)
        return
    for package in sorted(APPROVED):
        p=pathlib.Path("/usr/share/doc")/package/"copyright"
        need(p.is_file(),"Missing package copyright: "+package)
        save(recovered/(package+"-copyright"),p.read_bytes())
    for rel,label in [("ABOUT","browser-ABOUT"),("WidevineCdm/LICENSE","widevine-LICENSE")]:
        p=chrome.parent/rel
        need(p.is_file(),"Missing retained distribution file: "+rel)
        save(recovered/label,p.read_bytes())
    # Chromium's credits are generated into the executable's packaged resources.
    # Capture that exact build's attribution page before using it for product tests.
    # No browser download, policy override, added launch flags, or sandbox modification.
    code="""import os,pathlib,hashlib
from playwright.sync_api import sync_playwright
out=pathlib.Path(os.environ['ACADEMIQ_RECOVERY'])
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ['ACADEMIQ_CHROMIUM'])
    try:
        page=browser.new_page()
        page.goto('chrome://credits/',wait_until='load',timeout=30000)
        assert page.url.startswith('chrome://credits/'),page.url
        html=page.content().encode('utf-8')
        assert len(html)>50000 and b'copyright' in html.lower() and b'license' in html.lower(),'Credits capture incomplete'
        with (out/'chrome-credits.html').open('xb') as f:f.write(html)
        print('BROWSER_CREDITS_CAPTURED',len(html),hashlib.sha256(html).hexdigest(),flush=True)
    finally:browser.close()
"""
    env["ACADEMIQ_RECOVERY"]=str(recovered)
    subprocess.run([sys.executable,"-S","-c",code],env=env,check=True)
    save(recovered/"ready.json",json.dumps({"browser":browser_hash,"archive":digest(pathlib.Path(archive)),"credits":digest(recovered/"chrome-credits.html")}).encode())
    print("ADR030_SETUP_READY",flush=True)

if __name__=="__main__":
    try:
        distro()
        if sys.argv[1:]==["libraries"]: libraries()
        elif len(sys.argv)==3 and sys.argv[1] in ("readiness","tests"): browser(sys.argv[2],tests=sys.argv[1]=="tests")
        else: raise RuntimeError("Expected libraries, readiness <archive> or tests <archive>")
    except Exception as e:
        print("ADR030_STOP:",type(e).__name__,str(e),file=sys.stderr,flush=True)
        sys.exit(1)
