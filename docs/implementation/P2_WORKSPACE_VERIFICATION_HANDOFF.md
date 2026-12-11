# P2 | EV-0175 independent HTTP verification

EV-0173 consumed; EV-0174 diagnostic reconciled EV-0175. Do not repeat either. No other AcademIQ build/test running. Use Administrator PowerShell in primary clone; existing non-root private WSL companion. Run once. The command reuses local staged files and existing bounded receipt tools, no downloads or browser launch. If existing attempt, failure or timeout stop, preserve and report. No raw logs or live data. Browser checks remain required.

```powershell
& {
    $http = @'
import hashlib,json,os,re,shutil,subprocess,sys
from pathlib import Path

PINS=json.loads(r'''{"docs/implementation/A5_REQUEST_SCHEMAS.json":"174369efb65a1a9f9f7856ca37ed7d25c44272aa","src/portable/core/academic_activation.cjs":"da0f3afc6d34f8fbee1411c550f88523160ea40b","src/portable/core/academic_lifecycle.cjs":"821c6de406a9670821f3f345499a7d73e1b15ed8","src/portable/core/academic_records.cjs":"dff835f14d52114891832b10fdbc18f646bf3456","src/portable/core/assessment_records.cjs":"9a99ae4f7a4806b379995d3dec5ceebe891c651b","src/portable/core/assessment_review.cjs":"b1b906afa33b1a88602d58438dab20308f6a419a","src/portable/core/assessment_upgrade.cjs":"ab97118166633b69684eb4b24433a11e141c711d","src/portable/core/command_boundary.cjs":"5cde9a273f2e689ee1350404b359c0c14c3af408","src/portable/core/file_custody.cjs":"dc5879b4c0ecde9390638ce644cc1cbdb9542351","src/portable/core/foundation_runtime.cjs":"883274169d443ee7bf56238beb6e1894ebe6b4b9","src/portable/core/migration_custody.cjs":"7b957785f43edcaf0ebbafa470c888e2bf0157a6","src/portable/core/module_records.cjs":"fa0aa5b9eeae2f4eba791b097a72c5e0d010dbcc","src/portable/core/private_backup.cjs":"65f1d6068937ffd7e10575aa52af375012334ed1","src/portable/core/restore_staging.cjs":"b391bee5cc07b39ea423b9e8ba0ec6529b581164","src/portable/core/revision_records.cjs":"5087ec2a891e9f482a9dbdd01347cd0b96e6c720","src/portable/core/source_records.cjs":"20e07565ea31e54d9164a0ff478fd0e76994400f","src/portable/core/sqlite_store.cjs":"311cf6fe8b522f75dd4edb1088a93c97f6508542","src/portable/core/storage_guards.cjs":"3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0","src/portable/core/work_lifecycle.cjs":"8188bd186f2e735f4f88a2d988c37f64f94355f9","src/portable/core/workspace_reads.cjs":"f57c603076fdf94b62a8c88a4a11c5fd769c999f","src/portable/workspace/assessment_ui.cjs":"ab9752899f1cb4ccb87a4d88c2d3f8366417a177","src/portable/workspace/server.cjs":"5030d90090773fab58d40e8e74d3c6224f4099c3","src/portable/workspace/views.cjs":"95d77737138442b4a4c17bb46a7487d7f31119e4","tests/portable/assessment_workspace_http.test.cjs":"8bf3997fccb0db255f1f462057b47a4e87bd392a","tests/portable/workspace_browser.py":"aaa43286fa99b3784d3302efc1af7917e848dcc3","tests/portable/workspace_fixture.cjs":"173353133be1919800ae073bb658e3bf7b0aa553","tests/portable/workspace_http.py":"a82d54770684ea0be18259ab798b358bf2158ab9","tests/portable/assessment_workspace_browser.py":"0e8750217404a1e905b570f73d38eb926775c416"}''')
TOOLS=json.loads(r'''{"core.py":"62c6f2f30bb186e10bdcf05eb1fb6092163d681c","bounded.py":"f88c83ca41049bfb160d9a4a81a1fdd875b91b32","suite_receipt.py":"4a75aa3f5d7ea9d153fad550f16b29f3d6ebcf03"}''')
SPECS=json.loads(r'''[{"id":"assessment_workspace_http","expected":22,"marker":"P2_ASSESSMENT_HTTP_PASSED","timeout":60,"mask":63},{"id":"workspace_http","expected":42,"marker":"P1_M05_HTTP_EXPANDED_PASSED","timeout":60,"mask":63}]''')
SOURCE='ea154e324d4f1d0620320d06f9a3f4617b2cb9a1'
os.umask(0o077)
root=Path.home()/'.academiq-p1-verification'
old=root/'qa/workspace-0173-001'
work=root/'qa/workspace-http-0175-001'
tools=root/'diagnostics/runner-0163'
node=root/'node-v22.16.0-linux-x64/bin/node'
created=False
rows=[]
phase='PREFLIGHT'

def need(ok,code):
    if not ok: raise RuntimeError(code)

def raw(p,cap=2097152):
    need(all(not x.is_symlink() for x in (p,*p.parents)) and p.is_file() and p.stat().st_size<=cap,'UNSAFE_FILE')
    return p.read_bytes()

def sha(b): return hashlib.sha256(b).hexdigest()
def blob(b): return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()

try:
    need(sys.platform=='linux' and os.getuid()!=0 and sys.flags.isolated and sys.flags.no_site,'PRIVATE_WSL_REQUIRED')
    for p in (root,root/'qa',old,tools,old/'source'):
        need(p.is_dir() and all(not x.is_symlink() for x in (p,*p.parents)) and p.stat().st_uid==os.getuid() and p.stat().st_mode&0o777==0o700,'PRIVATE_DIR')
    need(not os.path.lexists(work),'ATTEMPT_EXISTS')
    need(json.loads(raw(old/'result.json'))=={'status':'STOP','stage':'SELFTEST','code':'BROWSER_SMOKE_FAILED'} and not os.path.lexists(old/'attempts'),'PRIOR_ATTEMPT')
    a=old/'selftest/browser/attempts/browser_smoke'
    r=json.loads(raw(a/'result.json'))
    for name,key in [('started.json','startedSha256'),('stdout.log','stdoutSha256'),('stderr.log','stderrSha256')]:
        need(sha(raw(a/name))==r[key],'PRIOR_RECEIPT_HASH')
    need(r['capture']['status']==r['proof']['status']=='PROCESS_FAILED' and r['capture']['exitCode']==1,'PRIOR_SMOKE')
    for n,h in TOOLS.items(): need(blob(raw(tools/n))==h,'TOOL_PIN')
    need(set(p.name for p in tools.iterdir())=={'core.py','bounded.py','suite_receipt.py','local.py','admission.py','p2_registry.json','p2_batch.py'},'TOOL_INVENTORY')
    need(not any(n in sys.modules for n in ('core','bounded','suite_receipt')),'IMPORT_PRELOADED')
    sys.path.insert(0,str(tools))
    from core import private_dir,verify_pins,digest,parse_report,write_once
    from suite_receipt import suite,public_row
    need(verify_pins(old/'source',PINS),'SOURCE_PIN')
    private_dir(root/'qa')
    node_hash=json.loads(raw(root/'diagnostics/preflight-0158/preflight.json'))['doctor']['nodeSha256']
    need(all(not p.is_symlink() for p in (node,*node.parents)) and digest(node)==node_hash and os.access(node,os.X_OK),'NODE_PIN')
    need(shutil.disk_usage(root/'qa').free>=256*1024*1024,'DISK_RESERVE')
    work.mkdir(mode=0o700);created=True
    write_once(work/'started.json',{'source':SOURCE,'pins':PINS,'tools':TOOLS,'mode':'HTTP_ONLY'})
    source=work/'source';source.mkdir(mode=0o700)
    for n,h in PINS.items():
        data=raw(old/'source'/n);need(blob(data)==h,'SOURCE_PIN')
        p=source/n;p.parent.mkdir(parents=True,exist_ok=True,mode=0o700)
        with p.open('xb') as f: f.write(data)
    fingerprint=verify_pins(source,PINS)
    def env(f):
        return {'PATH':str(node.parent)+':/usr/bin:/bin','HOME':str(f),'TMPDIR':str(f),'ACADEMIQ_QA_ROOT':str(f),'LANG':'C.UTF-8','TZ':'UTC','PYTHONNOUSERSITE':'1','PYTHONDONTWRITEBYTECODE':'1'}
    runtime=json.loads(subprocess.check_output([str(node),'-p','JSON.stringify({node:process.version,sqlite:process.versions.sqlite,platform:process.platform})'],cwd=source,env=env(work),timeout=10))
    need(runtime=={'node':'v22.16.0','sqlite':'3.49.1','platform':'linux'},'RUNTIME_VERSION')
    binding={'source':SOURCE,'fingerprint':fingerprint,'runtime':runtime,'nodeSha256':node_hash,'pythonSha256':digest(Path(sys.executable).resolve()),'tools':TOOLS,'specs':SPECS}
    write_once(work/'binding.json',binding)
    def recheck():
        need(digest(node)==node_hash and digest(Path(sys.executable).resolve())==binding['pythonSha256'],'RUNTIME_CHANGED')
        for n,h in TOOLS.items(): need(blob(raw(tools/n))==h,'TOOL_PIN')
        need(verify_pins(source,PINS)==fingerprint and set(p.relative_to(source).as_posix() for p in source.rglob('*') if p.is_file())==set(PINS),'SOURCE_CHANGED')
    for n in ('attempts','fixtures'):
        (work/n).mkdir(mode=0o700)
    phase='SELFTEST'
    f=work/'fixtures/smoke';f.mkdir(mode=0o700)
    spec={'id':'smoke','expected':1,'marker':'SMOKE','mask':63,'timeout':5}
    r,new=suite(work/'attempts',spec,binding,[str(node),'-e',"console.log('PASS synthetic');console.log('SMOKE 1')"],source,env(f),parse_report)
    need(new and r['proof']['status']=='PASS','SELFTEST_FAILED')
    phase='HTTP'
    status='COMPLETE'
    for spec in SPECS:
        recheck()
        sid=spec['id'];f=work/'fixtures'/sid;f.mkdir(mode=0o700)
        argv=[str(node),str(source/'tests/portable/assessment_workspace_http.test.cjs')] if sid=='assessment_workspace_http' else [sys.executable,'-I','-S','-B',str(source/'tests/portable/workspace_http.py')]
        r,new=suite(work/'attempts',spec,binding,argv,source,env(f),parse_report)
        need(new,'ATTEMPT_EXISTS')
        recheck()
        rows.append(public_row(spec,r))
        if r['proof']['status']!='PASS':
            status='COUNT_REVIEW_REQUIRED' if r['proof']['status']=='COUNT_REVIEW' else 'SUITE_STOP'
            break
    count=sum(x['passed'] for x in rows if x['status']=='PASS')
    result={'status':status,'source':SOURCE,'sourcePins':len(PINS),'selfTests':1,'launched':len(rows),'passed':count,'remainingHttpChecks':64-count,'browserChecksPending':40,'rows':rows}
except Exception as e:
    code=str(e) if isinstance(e,RuntimeError) and re.fullmatch('[A-Z_]{1,80}',str(e)) else type(e).__name__.upper()
    result={'status':'STOP','stage':phase,'code':code,'rows':rows}
if created:
    write_once(work/'result.json',result)
print(json.dumps(result,sort_keys=True))
'@
    $http | wsl.exe -d Ubuntu-24.04 -- python3 -I -S -B -
}
```

Expected (not observed): COMPLETE, source ea154e324d4f1d0620320d06f9a3f4617b2cb9a1, sourcePins 28, selfTests 1, launched 2, passed 64, remainingHttpChecks 0, browserChecksPending 40. Send only JSON or screenshot. No formal milestone closure. [EV-0175](../evidence/2026-12-11-EV-0175-independent-http-verification.md).
