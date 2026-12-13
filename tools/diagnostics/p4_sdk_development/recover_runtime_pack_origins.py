"""EV-0361 / ADR-049. Read existing output/pack manifests only. No build or executable launch."""
import ctypes, hashlib, json, os, re, shutil, stat, struct, sys, time
import xml.etree.ElementTree as ET
from pathlib import Path
START=time.monotonic()
INV="453B37B654AF3702C556E4FFC49DD215EAB1784E8A9FEB6CCBDDD46C1031789A"
ORIGINS="8F9F960143220DEFE2E987FEC47B39C4E03EAD26156996147009DD37141F9207"
BASE="EDA4FAC372A1F351F49D5BB85318F1B9C58B996241419D602D0FCEE8E9BD3A12"
ASSETS="076BD26E260B640DFCCA71B62423C0D755147C68247B356BDACC31C310BC4DE8"
DEPS="1EEE163D4B78697DDD2A29D06E12E88D0227C2E0280670DF9924678597780B3C"
MANAGED="0EC7433CD22761027A7DA3329FC87446441E82E3605C77EFB4FB540F00117C5B"
HOST="1BB1D6BB243F107466D404120311A1B5AFF198838C4947D2C94682E05C5BC11E"
TEMPLATE="3D231148F2D1453F35B746C000D875C0938118A94482A19ABD2E9CCB88B881C1"
NAMES={"Microsoft.Windows.SDK.NET.dll","WinRT.Runtime.dll"}
GENERATED={"AcademIQ.P4.SdkProbe.dll","AcademIQ.P4.SdkProbe.pdb","AcademIQ.P4.SdkProbe.exe",
           "AcademIQ.P4.SdkProbe.deps.json","AcademIQ.P4.SdkProbe.runtimeconfig.json"}
def require(ok,code):
    if not ok:raise ValueError(code)
def safe(p):
    require(time.monotonic()-START<180,"TIME_BUDGET")
    for q in (p,*p.parents):
        require(not(q.lstat().st_file_attributes&stat.FILE_ATTRIBUTE_REPARSE_POINT),"REPARSE_POINT")
def read(p,limit=8*1024*1024):
    safe(p)
    require(p.is_file() and p.stat().st_size<=limit,"FILE_SCOPE")
    return p.read_bytes()
def hashfile(p):
    safe(p)
    require(p.is_file() and p.stat().st_size<=512*1024*1024,"FILE_SCOPE")
    h=hashlib.sha256()
    with p.open("rb") as f:
        while True:
            require(time.monotonic()-START<180,"TIME_BUDGET")
            b=f.read(1024*1024)
            if not b:break
            h.update(b)
    return h.hexdigest().upper()
def pinned(p,h,limit=8*1024*1024):
    b=read(p,limit)
    require(hashlib.sha256(b).hexdigest().upper()==h,"PIN_CHANGED")
    return b
def parse(b):
    def unique(pairs):
        x={}
        for k,v in pairs:
            require(k not in x,"DUPLICATE_JSON_KEY")
            x[k]=v
        return x
    return json.loads(b,object_pairs_hook=unique)
def rel(n):
    return isinstance(n,str) and len(n)<=240 and re.fullmatch(r"[A-Za-z0-9_.-]+(?:/[A-Za-z0-9_.-]+)*",n) and all(x not in (".","..") and not x.endswith(".") for x in n.split("/"))
def main(r):
    require(os.name=="nt" and sys.version_info[:2]==(3,12) and struct.calcsize("P")==8 and ctypes.windll.shell32.IsUserAnAdmin(),"ADMIN_WINDOWS_PY312_REQUIRED")
    here=Path(__file__).absolute().parent;root=here.parent;old=root/"build-0360"
    require(here.name=="origins-0361" and root.name=="p4-sdk-0335" and root.parent.name==".academiq-local","WORKSPACE_SCOPE")
    safe(here);safe(old)
    r["stage"]="OUTPUT_READBACK"
    inv=parse(pinned(old/"output.inventory.json",INV))
    baseline=parse(pinned(root/"build-0358"/"output.inventory.json",BASE))
    origins=parse(pinned(old/"output.origins.json",ORIGINS))
    require(len(inv)==47 and set(inv)==set(baseline) and len({n.casefold() for n in inv})==47,"INVENTORY_SHAPE")
    require(all(rel(n) and re.fullmatch(r"[0-9A-F]{64}",h) for n,h in inv.items()),"INVENTORY_ENTRY")
    binary={n for n in inv if n not in GENERATED and n.lower().endswith((".dll",".exe",".winmd"))}
    require(len(binary)==40 and set(binary)-set(origins)==NAMES and len(origins)==38,"ORIGIN_SCOPE")
    require(all(isinstance(v,str) and v.startswith(("verified-nupkg:","existing-windows-sdk-ref:")) for v in origins.values()),"PRIOR_ORIGIN_LABEL")
    require(all(inv[n]==baseline[n] for n in inv if n not in GENERATED),"BASELINE_CHANGED")
    require(inv["AcademIQ.P4.SdkProbe.dll"]==MANAGED and inv["AcademIQ.P4.SdkProbe.exe"]==HOST and inv["AcademIQ.P4.SdkProbe.deps.json"]==DEPS,"CANDIDATE_PIN")
    binroot=old/"bin";safe(binroot);candidates=[];count=0
    for current,dirs,files in os.walk(binroot,followlinks=False,onerror=lambda e:(_ for _ in ()).throw(e)):
        safe(Path(current))
        for n in dirs:safe(Path(current)/n)
        for n in files:
            p=Path(current)/n;safe(p);count+=1;require(count<=4096,"OUTPUT_LIMIT")
            if n=="AcademIQ.P4.SdkProbe.dll":candidates.append(p)
    require(len(candidates)==1,"MANAGED_OUTPUT_NOT_UNIQUE")
    out=candidates[0].parent
    seen=set()
    for current,dirs,files in os.walk(out,followlinks=False,onerror=lambda e:(_ for _ in ()).throw(e)):
        safe(Path(current))
        for n in dirs:safe(Path(current)/n)
        for n in files:
            p=Path(current)/n;name=p.relative_to(out).as_posix()
            require(name in inv and hashfile(p)==inv[name],"OUTPUT_CHANGED")
            seen.add(name)
    require(seen==set(inv),"OUTPUT_MISSING")
    r["outputFilesMatched"]=len(seen);r["priorOriginsRetained"]=len(origins)
    r["stage"]="PACK_IDENTITY"
    deps=parse(pinned(out/"AcademIQ.P4.SdkProbe.deps.json",DEPS))
    assets=parse(pinned(root/"source"/"obj"/"project.assets.json",ASSETS))
    versions=set()
    for key in deps.get("libraries",{}):
        m=re.fullmatch(r"runtimepack\.Microsoft\.Windows\.SDK\.NET\.Ref/(\d+\.\d+\.\d+(?:\.\d+)?)",key,re.I)
        if m:versions.add(m.group(1))
    require(len(versions)==1,"EXACT_RUNTIME_PACK_VERSION_UNAVAILABLE")
    version=next(iter(versions));r["runtimePackVersion"]=version
    keys=[k for k in deps["libraries"] if k.casefold()==("runtimepack.Microsoft.Windows.SDK.NET.Ref/"+version).casefold()]
    require(len(keys)==1,"DEPS_PACK_IDENTITY")
    key=keys[0];listed=set()
    for target in deps.get("targets",{}).values():
        for n in target.get(key,{}).get("runtime",{}):
            name=n.replace("\\","/").split("/")[-1]
            if name in NAMES:listed.add(name)
    require(listed==NAMES,"DEPS_RUNTIME_ASSETS_UNAVAILABLE")
    # Resolve exactly the version recorded by the successful build, not the
    # version from an earlier library-only restore or an arbitrary installed version.
    exe=shutil.which("dotnet.exe");require(exe is not None,"SDK_MISSING")
    sdkroot=Path(exe).parent;safe(sdkroot)
    require(hashfile(sdkroot/"packs"/"Microsoft.NETCore.App.Host.win-x64"/"10.0.15"/"runtimes"/"win-x64"/"native"/"apphost.exe")==TEMPLATE,"SDK_HOST_PIN")
    roots=[(sdkroot/"packs"/"Microsoft.Windows.SDK.NET.Ref"/version,"installed-sdk-pack")]
    folders=assets.get("packageFolders",{})
    require(isinstance(folders,dict) and 1<=len(folders)<=8,"PACKAGE_FOLDER_SCOPE")
    for folder in folders:
        p=Path(folder)
        require(p.is_absolute(),"PACKAGE_FOLDER_NOT_ABSOLUTE")
        roots.append((p/"microsoft.windows.sdk.net.ref"/version,"pinned-assets-package-folder"))
    r["stage"]="MANIFEST_BYTE_MATCH"
    found=[];visited=set()
    for pack,label in roots:
        if not pack.is_dir():continue
        safe(pack)
        if str(pack).casefold() in visited:continue
        visited.add(str(pack).casefold())
        manifest=pack/"data"/"RuntimeList.xml"
        if not manifest.is_file():continue
        raw=read(manifest,2*1024*1024)
        require(not re.search(rb"<!\s*(?:DOCTYPE|ENTITY)",raw,re.I),"UNSAFE_XML")
        xml=ET.fromstring(raw)
        require(xml.tag=="FileList" and xml.attrib.get("FrameworkName")=="Microsoft.Windows.SDK.NET.Ref","PACK_MANIFEST_IDENTITY")
        matches={}
        for item in xml.findall("File"):
            n=item.attrib.get("Path","").replace("\\","/")
            name=n.split("/")[-1]
            if name not in NAMES:continue
            require(rel(n) and item.attrib.get("Type","").casefold()=="managed","PACK_ASSET_SCOPE")
            p=pack.joinpath(*n.split("/"))
            if p.is_file() and hashfile(p)==inv[name]:
                matches.setdefault(name,[]).append(n)
        if set(matches)==NAMES:
            found.append((label,hashlib.sha256(raw).hexdigest().upper(),matches))
    r["manifestRootsChecked"]=len(visited);r["matchingPackRoots"]=len(found)
    require(bool(found),"RUNTIME_PACK_BYTE_MATCH_NOT_FOUND")
    # Multiple local copies are acceptable only as byte-identical manifest
    # records for both selected assets. No path or user identity leaves the machine.
    require(len({(x[1],tuple((n,tuple(sorted(x[2][n]))) for n in sorted(NAMES))) for x in found})==1,"PACK_ORIGIN_AMBIGUOUS")
    label,mhash,matches=found[0]
    for n in NAMES:origins[n]="existing-windows-sdk-ref:"+version
    require(set(origins)==binary,"FINAL_ORIGIN_SCOPE")
    report=json.dumps(origins,sort_keys=True,separators=(",",":")).encode("ascii")
    with (here/"output.origins.json").open("xb") as ff:ff.write(report)
    r["outputOriginsSha256"]=hashlib.sha256(report).hexdigest().upper()
    r["runtimePackManifestSha256"]=mhash;r["runtimePackLocationClass"]=label
    r["matchedRuntimeAssets"]={n:{"paths":sorted(matches[n]),"sha256":inv[n]} for n in sorted(NAMES)}
    r["dependencyOriginsMatched"]=40;r["originAdmissionReady"]=True
    r["status"]="ORIGINS_READY";r["stage"]="AWAIT_REVIEW";r["reason"]="NONE"
r={"evidence":"EV-0361","status":"STOP","stage":"PREFLIGHT","reason":"UNKNOWN","compileReplayed":False,"selftestReplayed":False,"apphostExecuted":False,"bootstrapExecuted":False,"registrationExecuted":False,"displayExecuted":False,"originAdmissionReady":False}
try:main(r)
except Exception as e:
    code=str(e);r["reason"]=code if isinstance(e,ValueError) and re.fullmatch(r"[A-Z][A-Z0-9_]{2,79}",code) else type(e).__name__
print(json.dumps(r,ensure_ascii=True))
sys.exit(0 if r["status"]=="ORIGINS_READY" else 1)
