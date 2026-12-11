# P2 | EV-0174 read-only browser smoke diagnosis

EV-0173 attempt consumed. Do not rerun. Historical original command preserved at [EV-0173 exact revision](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/ec499d6785628625296eb3a27b2d9ec5427cbce6/docs/implementation/P2_WORKSPACE_VERIFICATION_HANDOFF.md). From Administrator PowerShell in primary clone, execute only the following read-only diagnostic. No browser launch or product tests, no writes or installs. Send the resulting JSON only; logs remain private. If STOP, preserve evidence and report.

```powershell
& {
    $diagnostic = @'
import hashlib,json,os,re,sys
from pathlib import Path

def need(ok,code):
    if not ok: raise RuntimeError(code)

def read(p,cap):
    need(all(not q.is_symlink() for q in (p,*p.parents)) and p.is_file() and p.stat().st_size<=cap,'UNSAFE_RECEIPT')
    with p.open('rb') as f: b=f.read(cap+1)
    need(len(b)<=cap,'RECEIPT_LIMIT')
    return b

def sha(b): return hashlib.sha256(b).hexdigest()

try:
    need(sys.platform=='linux' and os.getuid()!=0,'NONROOT_REQUIRED')
    work=Path.home()/'.academiq-p1-verification/qa/workspace-0173-001'
    for p in (work,work.parent,work.parent.parent):
        need(p.is_dir() and not p.is_symlink() and p.stat().st_uid==os.getuid() and p.stat().st_mode&0o777==0o700,'PRIVATE_WORKSPACE')
    expected={'status':'STOP','stage':'SELFTEST','code':'BROWSER_SMOKE_FAILED'}
    need(json.loads(read(work/'result.json',65536))==expected,'ATTEMPT_MISMATCH')
    need(not os.path.lexists(work/'attempts'),'PRODUCT_ATTEMPTS_PRESENT')
    a=work/'selftest/browser/attempts/browser_smoke'
    r=json.loads(read(a/'result.json',65536))
    start=read(a/'started.json',65536)
    out=read(a/'stdout.log',2097152)
    err=read(a/'stderr.log',2097152)
    need(r['startedSha256']==sha(start) and r['stdoutSha256']==sha(out) and r['stderrSha256']==sha(err),'RECEIPT_HASH_MISMATCH')
    c=r['capture'];p=r['proof']
    need(c['stdoutBytes']==len(out) and c['stderrBytes']==len(err),'RECEIPT_SIZE_MISMATCH')
    need(json.loads(start)['spec']=={'id':'browser_smoke','expected':1,'marker':'BROWSER_SMOKE','mask':63,'timeout':30},'SMOKE_IDENTITY')
    capture={'PROCESS_COMPLETE','PROCESS_FAILED','TIMEOUT','OUTPUT_LIMIT','DESCENDANT_ACTIVE','PROCESS_CUSTODY_UNKNOWN','EXECUTION_ERROR','INTERRUPTED'}
    proof=capture|{'PASS','REPORT_INVALID','COUNT_REVIEW','TEST_FAILED'}
    need(c['status'] in capture and p['status'] in proof and type(c['elapsedMs']) is int and (c['exitCode'] is None or type(c['exitCode']) is int),'RECEIPT_SCHEMA')
    log=err.decode('utf-8','replace').lower()
    patterns={
       'IMPORT_ERROR':r'modulenotfounderror|importerror',
       'TARGET_CLOSED':r'targetclosederror|target page, context or browser has been closed',
       'SANDBOX':r'no usable sandbox|sandbox.*(?:failed|denied|error)|namespace.*(?:failed|denied)',
       'SHARED_LIBRARY':r'error while loading shared libraries|missing dependencies',
       'PERMISSION':r'permission denied|operation not permitted|permissionerror',
       'TEMP_OR_PROFILE':r'file name too long|path too long|singletonlock|processsingleton|user data directory|failed to create.*(?:directory|file|socket)|bind.*(?:socket|address)|devtoolsactiveport',
       'TIMEOUT':r'timeouterror|timeout.*exceeded',
       'DRIVER_CLOSED':r'connection closed|driver.*(?:failed|closed)|broken pipe',
       'DISPLAY':r'missing x server|\\$display|cannot open display',
       'MEMORY':r'out of memory|cannot allocate memory|enomem',
       'ASSERTION':r'assertionerror',
       'EXECUTABLE':r'executable doesn.t exist|enoent|failed to launch'
    }
    print(json.dumps({'status':'DIAGNOSED_RECEIPT','capture':c['status'],'proof':p['status'],'exitCode':c['exitCode'],'elapsedMs':c['elapsedMs'],'passLine':b'PASS browser smoke' in out.splitlines(),'completionMarker':b'BROWSER_SMOKE 1' in out.splitlines(),'stderrBytes':len(err),'indicators':[k for k,v in patterns.items() if re.search(v,log)],'productLaunched':0,'receiptHashesMatch':True},sort_keys=True))
except Exception as e:
    code=str(e) if type(e) is RuntimeError and re.fullmatch('[A-Z_]+',str(e)) else 'RECEIPT_READ_FAILED'
    print(json.dumps({'status':'STOP','code':code}))
    sys.exit(1)
'@
    $diagnostic | wsl.exe -d Ubuntu-24.04 -- python3 -I -S -B -
}
```

Expected diagnostic status DIAGNOSED_RECEIPT, not a product PASS. Capture and proof may differ; indicator matches are clues only. [EV-0174](../evidence/2026-12-11-EV-0174-browser-smoke-stop.md).
