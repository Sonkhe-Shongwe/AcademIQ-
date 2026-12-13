"""EV-0341: read-only generated input structural report; no evaluation/build."""
import ctypes, hashlib, json, os, re, stat, sys, time
from pathlib import Path
from xml.etree import ElementTree as ET
PINS={
"project.assets.json":"076BD26E260B640DFCCA71B62423C0D755147C68247B356BDACC31C310BC4DE8",
"AcademIQ.P4.SdkProbe.csproj.nuget.g.props":"8BD721AAE6AF7F06B3C7CA88BD7AE66B34DB7A58163A67810E6D8B8880AD8426",
"AcademIQ.P4.SdkProbe.csproj.nuget.g.targets":"207B7B67B24890B433DA6C7EDAD6F786DEAF99FED29C9540C3CE3CCC8D04DF8B",
"AcademIQ.P4.SdkProbe.csproj.nuget.dgspec.json":"3FF476F3C3E6854B202A455740E3496E2DEC6EA8482AB66D638DFBDD57098ADD",
"project.nuget.cache":"AC7B5764D3BEB7B58E7AE057EC476BA04A356CB930718B9ED47667F9609BA951"}
LOCK="A259AECA38C348758761C8D01DC379C0A12DD2FCB7CAC43641A1C2FBB68492ED"
START=time.monotonic()
def require(ok, code):
    if not ok: raise ValueError(code)
def safe(p):
    for q in (p,*p.parents):
        require(not(q.lstat().st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT),"REPARSE_POINT")
def read(p,limit=16000000):
    require(time.monotonic()-START<60,"TIME_BUDGET")
    safe(p); require(p.stat().st_size<=limit,"FILE_LIMIT")
    return p.read_bytes()
def sha(b): return hashlib.sha256(b).hexdigest().upper()
def normal(p): return os.path.normcase(os.path.normpath(str(p)))
def local_name(t): return t.rsplit("}",1)[-1]
def main(r):
    require(os.name=="nt" and sys.version_info[:2]==(3,12) and ctypes.windll.shell32.IsUserAnAdmin(),"ADMIN_WINDOWS_PY312_REQUIRED")
    here=Path(__file__).absolute().parent; root=here.parent; src=root/"source"; cache=root/"packages"
    require(here.name=="review-0341" and root.name=="p4-sdk-0335" and root.parent.name==".academiq-local","WORKSPACE_SCOPE")
    safe(here); safe(cache)
    lb=read(src/"packages.lock.json"); require(sha(lb)==LOCK,"LOCK_CHANGED")
    lock=json.loads(lb); expected={}
    for t in lock["dependencies"].values():
        for n,v in t.items():
            k=(n+"/"+v["resolved"]).lower()
            require(k not in expected or expected[k]==v["contentHash"],"LOCK_CONFLICT")
            expected[k]=v["contentHash"]
    require(len(expected)==16,"GRAPH_COUNT")
    obj=src/"obj"; data={n:read(obj/n) for n in PINS}
    require(all(sha(data[n])==h for n,h in PINS.items()),"GENERATED_INPUT_CHANGED")
    r["stage"]="ASSETS"
    a=json.loads(data["project.assets.json"]); libs={k.lower():v for k,v in a["libraries"].items()}
    require(set(libs)==set(expected),"ASSET_GRAPH_CHANGED")
    require(len(a["packageFolders"])==1 and normal(next(iter(a["packageFolders"])))==normal(cache),"PACKAGE_FOLDER_SCOPE")
    checked=0
    for k,v in libs.items():
        require(v["type"]=="package" and v["sha512"]==expected[k] and v["path"].lower()==k,"ASSET_PACKAGE_MISMATCH")
        for name in v["files"]:
            require(not name.startswith(("/","\\")) and ":" not in name and all(x not in ("",".","..") for x in name.replace("\\","/").split("/")),"ASSET_PATH_UNSAFE")
            # NuGet lists ZIP housekeeping entries even when not extracted.
            if name.lower() in ("[content_types].xml",".signature.p7s") or name.lower().startswith(("_rels/","package/services/metadata/")): continue
            p=cache/k/name
            safe(p);require(p.is_file(),"ASSET_FILE_MISSING")
            checked+=1
    r["assetLibraries"]=len(libs);r["listedFilesPresent"]=checked
    r["targetGraphs"]=[{"packages":len(v),"knownPackages":all(k.lower() in expected for k in v)} for v in a["targets"].values()]
    require(all(t["knownPackages"] for t in r["targetGraphs"]),"TARGET_GRAPH_UNKNOWN")
    restore=a["project"]["restore"]
    require(normal(restore["packagesPath"])==normal(cache),"RESTORE_CACHE_SCOPE")
    require(set(restore["sources"])=={"https://api.nuget.org/v3/index.json"},"RESTORE_SOURCE_SCOPE")
    d=json.loads(data["AcademIQ.P4.SdkProbe.csproj.nuget.dgspec.json"])
    r["dgspecProjectCount"]=len(d["projects"])
    require(len(d["projects"])==1 and normal(next(iter(d["projects"])))==normal(src/"AcademIQ.P4.SdkProbe.csproj"),"DGSPEC_PROJECT_SCOPE")
    c=json.loads(data["project.nuget.cache"]);require(c["success"] is True,"RESTORE_CACHE_NOT_SUCCESS")
    r["restoreSucceeded"]=True
    logs=[]
    for j in (a,c):
        for log in j.get("logs",[]):
            code=str(log.get("code",""))
            if re.fullmatch(r"NU\d{4}",code): logs.append(code)
            else: logs.append("UNCLASSIFIED")
    for name in ("restore.stdout.log","restore.stderr.log"):
        # Original logs stay private: only diagnostic codes are returned.
        logs+=re.findall(rb"\bNU\d{4}\b",read(root/name).upper())
    r["restoreDiagnosticCodes"]=sorted(set(x.decode("ascii") if isinstance(x,bytes) else x for x in logs))
    require(not any(x.startswith("NU19") or x=="UNCLASSIFIED" for x in r["restoreDiagnosticCodes"]),"VULNERABILITY_EVIDENCE_REVIEW")
    r["stage"]="GENERATED_IMPORTS"
    reports=[]
    for name in (n for n in PINS if n.endswith((".props",".targets"))):
        b=data[name];require(b"<!DOCTYPE" not in b.upper() and b"\x00" not in b,"XML_FORMAT")
        x=ET.fromstring(b); require(local_name(x.tag)=="Project","XML_ROOT")
        nodes={}; props=[]; imports=[]
        for e in x.iter():
            t=local_name(e.tag); require(re.fullmatch(r"[A-Za-z_][A-Za-z0-9_.]{0,100}",t),"NODE_NAME")
            nodes[t]=nodes.get(t,0)+1
            for v in e.attrib.values():
                require("$("+"[" not in v and "@(" not in v and "%(" not in v,"DYNAMIC_EXPRESSION_REVIEW")
            if t=="Import":
                val=e.attrib.get("Project","")
                prefix="$(NuGetPackageRoot)"
                if val.startswith(prefix): p=cache/val[len(prefix):].lstrip("/\\")
                elif os.path.isabs(val): p=Path(val)
                else: raise ValueError("IMPORT_EXPRESSION_REVIEW")
                rel=p.relative_to(cache).as_posix()
                require(all(k not in ("",".","..") for k in rel.split("/")) and "/".join(rel.lower().split("/")[:2]) in expected,"IMPORT_SCOPE")
                safe(p);require(p.is_file(),"IMPORT_MISSING")
                imports.append(rel)
            elif t not in ("Project","PropertyGroup","ImportGroup"):
                value=(e.text or "").strip()
                # Properties are not executed. Record names and safe value categories only.
                require("$("+"[" not in value and "@(" not in value and "%(" not in value,"DYNAMIC_PROPERTY_REVIEW")
                if t in ("NuGetPackageRoot","NuGetPackageFolders"):
                    kind="verified-cache" if normal(value)==normal(cache) else "review"
                elif t.startswith("Pkg") and os.path.isabs(value):
                    try: rel=Path(value).relative_to(cache).as_posix().lower()
                    except ValueError: rel=""
                    kind="verified-package" if rel in expected else "review"
                elif t=="ProjectAssetsFile":
                    kind="verified-assets" if normal(value.replace("$(MSBuildThisFileDirectory)",str(obj)+os.sep))==normal(obj/"project.assets.json") else "review"
                elif t in ("RestoreSuccess","RestoreTool","NuGetProjectStyle","NuGetToolVersion","NuGetPackageImportStamp"):
                    kind="standard-metadata" if re.fullmatch(r"[A-Za-z0-9_.-]{0,64}",value) else "review"
                else: kind="review"
                props.append({"name":t,"category":kind})
        reports.append({"file":name,"nodes":nodes,"properties":props,"imports":imports})
    r["generatedReports"]=reports
    r["status"]="STRUCTURE_READY";r["reason"]="NONE";r["stage"]="AWAIT_ADMISSION_REVIEW"
r={"evidence":"EV-0341","status":"STOP","stage":"PREFLIGHT","reason":"UNKNOWN","restoreExecuted":False,"buildExecuted":False,"registrationExecuted":False,"displayExecuted":False}
try: main(r)
except Exception as e:
    code=str(e)
    r["reason"]=code if isinstance(e,ValueError) and code.isascii() and code.replace("_","").isupper() and len(code)<80 else type(e).__name__
print(json.dumps(r,ensure_ascii=True))
sys.exit(0 if r["status"]=="STRUCTURE_READY" else 1)
