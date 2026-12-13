"""EV-0340: read-only archive/cache and public licence evidence; no build or restore."""
import ctypes, hashlib, json, os, stat, sys, time, zipfile
from pathlib import Path
from urllib.parse import unquote
from xml.etree import ElementTree as ET

PINS = {
    "microsoft.web.webview2/1.0.3719.77": "2F6BE3A10A1A8D6D1FDE986AF4131DAB344F8181FFFE75590824E0F4B037ED73",
    "microsoft.windows.ai.machinelearning/2.5.103": "DABF9237C01A9A4801009ED1A099BC9704AE46CE531A3FC74CADA77AEBEC5097",
    "microsoft.windows.sdk.buildtools.msix/1.7.251221100": "E61C560805029F5AE15433BE52E153F3862B6FAAF725292638A9ECE592F7A060",
    "microsoft.windows.sdk.buildtools/10.0.26100.4654": "5F5783658A200F83EA2ADDFD406E2303A901B27AD7C49B0347C34AEFCC21883D",
    "microsoft.windowsappsdk.ai/2.7.2": "84EBDFFF8BC32873FD0227BC2B50B6E8D869B0CF96773D5027FD67FAF0952ACC",
    "microsoft.windowsappsdk.base/2.7.2": "3DAFF50F0C96A453FD0D46A93EA4A7EB83C7C3B9BFC7B6EE3B941C41767AA68C",
    "microsoft.windowsappsdk.dwrite/2.7.2": "E46E320325C677B1167BB20A7ACE231B97D6EDE296E55E7A56B1FFC74CF9BA29",
    "microsoft.windowsappsdk.foundation/2.7.2": "A9ADC6A1B868AA3FF4B726A27998F2C6D40DE025CA3AA5F695D7D93B04062B38",
    "microsoft.windowsappsdk.interactiveexperiences/2.7.2": "0C13E1AA123401481AE230B313D40304084002256013925AEE96C89F372744B5",
    "microsoft.windowsappsdk.ml/2.7.2": "39D43CA369D615A9C9A2675FF9F9EA7E3F8D48A6C508786A925991C5FF0FFC1B",
    "microsoft.windowsappsdk.runtime/2.7.2": "635593BFB285050F72806E50FE2D0D29A2A4371BC89348C446DF49DDE91AD4A2",
    "microsoft.windowsappsdk.search/2.7.2": "2F3BAAD1B71F5AF2EAD6226FC1559B2D097A349522F719175FE010D6B9B7828F",
    "microsoft.windowsappsdk.widgets/2.7.2": "DDFFB412C45F0B42005CA181167B12EC9A60E02F9FE6CBBED36A93E08ABD9B0F",
    "microsoft.windowsappsdk.winui/2.7.2": "59EDA5A550A80C0613D4AD8529B51241FBBBCEC20DA8A029FD9931E71F2B6435",
    "microsoft.windowsappsdk/2.7.2": "CB8D6CA32448C9E4CAE374FA2FD85599221F8D816ED88BDF0399615B6A05133C",
    "system.numerics.tensors/9.0.0": "B750243C36002A62B28B1AC5D3FBC284AD340BA1494CC36ACA110611A0B1F959"
}
LICENSES = {
    "microsoft.web.webview2/1.0.3719.77": [
        "LICENSE.txt",
        "0AF8F1B807512AAE39C2AC1AA4D0CAE65CABECB6FD554B8439A5162A0D6ECA55"
    ],
    "microsoft.windows.ai.machinelearning/2.5.103": [
        "license.txt",
        "66395F8CB219087FAE2BD025010BD9076B736C14F03B48F20295471C0C376814"
    ],
    "microsoft.windows.sdk.buildtools.msix/1.7.251221100": [
        "sdk_license.txt",
        "A7A5C7E7FF998558983D6ACA2702117C328AEB0C6404D298CB275F5623C6FD13"
    ],
    "microsoft.windowsappsdk.ml/2.7.2": [
        "license.txt",
        "E668E3CA605878AAE4201AF330D3447D1DCD4303EA3F18AA108249416C4C4419"
    ],
    "microsoft.windowsappsdk.ai/2.7.2": [
        "license.txt",
        "5B11E6347756E40FE0274BC08C97F89201B94F0D50181A09A00F1F4740840501"
    ],
    "microsoft.windowsappsdk.base/2.7.2": [
        "license.txt",
        "5B11E6347756E40FE0274BC08C97F89201B94F0D50181A09A00F1F4740840501"
    ],
    "microsoft.windowsappsdk.dwrite/2.7.2": [
        "license.txt",
        "5B11E6347756E40FE0274BC08C97F89201B94F0D50181A09A00F1F4740840501"
    ],
    "microsoft.windowsappsdk.foundation/2.7.2": [
        "license.txt",
        "5B11E6347756E40FE0274BC08C97F89201B94F0D50181A09A00F1F4740840501"
    ],
    "microsoft.windowsappsdk.interactiveexperiences/2.7.2": [
        "license.txt",
        "5B11E6347756E40FE0274BC08C97F89201B94F0D50181A09A00F1F4740840501"
    ],
    "microsoft.windowsappsdk.runtime/2.7.2": [
        "license.txt",
        "5B11E6347756E40FE0274BC08C97F89201B94F0D50181A09A00F1F4740840501"
    ],
    "microsoft.windowsappsdk.search/2.7.2": [
        "license.txt",
        "5B11E6347756E40FE0274BC08C97F89201B94F0D50181A09A00F1F4740840501"
    ],
    "microsoft.windowsappsdk.widgets/2.7.2": [
        "license.txt",
        "5B11E6347756E40FE0274BC08C97F89201B94F0D50181A09A00F1F4740840501"
    ],
    "microsoft.windowsappsdk.winui/2.7.2": [
        "license.txt",
        "5B11E6347756E40FE0274BC08C97F89201B94F0D50181A09A00F1F4740840501"
    ],
    "microsoft.windowsappsdk/2.7.2": [
        "license.txt",
        "5B11E6347756E40FE0274BC08C97F89201B94F0D50181A09A00F1F4740840501"
    ]
}
LOCK = "A259AECA38C348758761C8D01DC379C0A12DD2FCB7CAC43641A1C2FBB68492ED"
START = time.monotonic()
def require(ok, code):
    if not ok:
        raise ValueError(code)
def safe(p):
    for q in (p, *p.parents):
        a = q.lstat()
        require(not (a.st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT), "REPARSE_POINT")
def budget():
    require(time.monotonic() - START < 300, "TIME_BUDGET")
def digest(stream):
    h = hashlib.sha256()
    while True:
        budget()
        b = stream.read(1024*1024)
        if not b:
            return h.hexdigest().upper()
        h.update(b)
def filehash(p):
    safe(p)
    with p.open("rb") as f:
        return digest(f)
def entrykey(name):
    n = unquote(name).replace("\\", "/")
    require(not n.startswith("/") and ":" not in n and all(x not in ("", ".", "..") for x in n.split("/")), "UNSAFE_ZIP_ENTRY")
    return n.casefold()
def decode(b):
    return b.decode("utf-16" if b[:2] in (b"\xff\xfe",b"\xfe\xff") else "utf-8-sig")
def main(r):
    require(os.name=="nt" and sys.version_info[:2]==(3,12) and ctypes.windll.shell32.IsUserAnAdmin(), "ADMIN_WINDOWS_PY312_REQUIRED")
    here=Path(__file__).absolute().parent
    root=here.parent
    require(here.name=="review-0340" and root.name=="p4-sdk-0335" and root.parent.name==".academiq-local", "WORKSPACE_SCOPE")
    safe(here)
    lock=root/"source"/"packages.lock.json"
    require(filehash(lock)==LOCK,"LOCK_CHANGED")
    graph=json.loads(lock.read_text(encoding="utf-8-sig"))
    keys={n.lower()+"/"+v["resolved"].lower() for t in graph["dependencies"].values() for n,v in t.items()}
    require(keys==set(PINS),"GRAPH_CHANGED")
    r["stage"]="ARCHIVE_AND_CACHE"
    for key, pin in sorted(PINS.items()):
        budget()
        r["failedPackage"]=key
        name,version=key.split("/")
        folder=root/"packages"/name/version
        archive=folder/(name+"."+version+".nupkg")
        require(filehash(archive)==pin,"ARCHIVE_CHANGED")
        ignore={archive.name.casefold(),(archive.name+".sha512").casefold(),".nupkg.metadata"}
        with zipfile.ZipFile(archive) as z:
            entries={}
            for e in z.infolist():
                if e.is_dir():
                    continue
                k=entrykey(e.filename)
                require(k not in entries,"ZIP_NAME_COLLISION")
                entries[k]=e
            checked=set()
            for d, dirs, files in os.walk(folder,followlinks=False,onerror=lambda e: (_ for _ in ()).throw(e)):
                for n in dirs:
                    safe(Path(d)/n)
                for n in files:
                    p=Path(d)/n
                    safe(p)
                    k=p.relative_to(folder).as_posix().casefold()
                    if k in ignore:
                        continue
                    require(k in entries,"UNEXPECTED_EXTRACTED_FILE")
                    with z.open(entries[k]) as f:
                        require(filehash(p)==digest(f),"EXTRACTED_FILE_MISMATCH")
                    checked.add(k)
            require(len(checked)>0,"NO_EXTRACTED_FILES")
            missing=[k for k in entries if k not in checked and not (k in ("[content_types].xml",".signature.p7s") or k.startswith("_rels/") or k.startswith("package/services/metadata/"))]
            require(not missing,"MISSING_EXTRACTED_PAYLOAD")
            if key in LICENSES:
                fn,h=LICENSES[key]
                e=entries[fn.casefold()]
                require(e.file_size<=200000,"LICENSE_SIZE")
                data=z.read(e)
                require(hashlib.sha256(data).hexdigest().upper()==h,"LICENSE_CHANGED")
                r["licenseTexts"].setdefault(h,decode(data))
            elif name=="microsoft.windows.sdk.buildtools":
                e=entries[name+".nuspec"]
                require(e.file_size<=1000000,"NUSPEC_SIZE")
                data=z.read(e)
                require(b"<!DOCTYPE" not in data.upper(),"NUSPEC_DTD")
                xml=ET.fromstring(data)
                url=xml.find(".//{*}licenseUrl")
                require(url is not None and (url.text or "").lower()=="https://aka.ms/winsdklicenseurl","LICENSE_URL_REVIEW_REQUIRED")
                r["externalLicense"]="https://aka.ms/WinSDKLicenseURL"
            else:
                e=entries[name+".nuspec"]
                require(e.file_size<=1000000,"NUSPEC_SIZE")
                data=z.read(e)
                require(b"<!DOCTYPE" not in data.upper(),"NUSPEC_DTD")
                lic=ET.fromstring(data).find(".//{*}license")
                require(lic is not None and lic.attrib.get("type")=="expression" and lic.text=="MIT","LICENSE_EXPRESSION_CHANGED")
                r["expression"]="MIT"
            r["packages"].append({"id":key,"extractedFilesMatched":len(checked)})
        require(filehash(archive)==pin,"ARCHIVE_CHANGED_DURING_REVIEW")
    require(filehash(lock)==LOCK,"LOCK_CHANGED")
    r["failedPackage"]=None
    r["stage"]="GENERATED_INPUT_INVENTORY"
    obj=root/"source"/"obj"
    safe(obj)
    names=["project.assets.json","AcademIQ.P4.SdkProbe.csproj.nuget.g.props","AcademIQ.P4.SdkProbe.csproj.nuget.g.targets","AcademIQ.P4.SdkProbe.csproj.nuget.dgspec.json","project.nuget.cache"]
    r["generatedInputs"]={n:filehash(obj/n) for n in names}
    r["status"]="REVIEW_READY"
    r["stage"]="AWAIT_LICENSE_AND_BUILD_INPUT_REVIEW"
    r["reason"]="NONE"
r={"evidence":"EV-0340","status":"STOP","stage":"PREFLIGHT","reason":"UNKNOWN","failedPackage":None,"packages":[],"licenseTexts":{},"restoreExecuted":False,"buildExecuted":False,"registrationExecuted":False,"displayExecuted":False}
try:
    main(r)
except Exception as e:
    code=str(e)
    r["reason"]=code if isinstance(e,ValueError) and code.isascii() and code.replace("_","").isupper() and len(code)<80 else type(e).__name__
print(json.dumps(r,ensure_ascii=True))
sys.exit(0 if r["status"]=="REVIEW_READY" else 1)
