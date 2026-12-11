"""Fixed EV-0173 assessment workspace verification handoff; reuse existing ADVF, no new framework."""
import ctypes
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
import traceback
import types

SOURCE = 'ea154e324d4f1d0620320d06f9a3f4617b2cb9a1'
RUN = 'workspace-0173-001'
HELPER = '3e68b55ec13d0310fb38039f02bdd0a7087ad261'
PINS = json.loads(r'''{"docs/implementation/A5_REQUEST_SCHEMAS.json":"174369efb65a1a9f9f7856ca37ed7d25c44272aa","src/portable/core/academic_activation.cjs":"da0f3afc6d34f8fbee1411c550f88523160ea40b","src/portable/core/academic_lifecycle.cjs":"821c6de406a9670821f3f345499a7d73e1b15ed8","src/portable/core/academic_records.cjs":"dff835f14d52114891832b10fdbc18f646bf3456","src/portable/core/assessment_records.cjs":"9a99ae4f7a4806b379995d3dec5ceebe891c651b","src/portable/core/assessment_review.cjs":"b1b906afa33b1a88602d58438dab20308f6a419a","src/portable/core/assessment_upgrade.cjs":"ab97118166633b69684eb4b24433a11e141c711d","src/portable/core/command_boundary.cjs":"5cde9a273f2e689ee1350404b359c0c14c3af408","src/portable/core/file_custody.cjs":"dc5879b4c0ecde9390638ce644cc1cbdb9542351","src/portable/core/foundation_runtime.cjs":"883274169d443ee7bf56238beb6e1894ebe6b4b9","src/portable/core/migration_custody.cjs":"7b957785f43edcaf0ebbafa470c888e2bf0157a6","src/portable/core/module_records.cjs":"fa0aa5b9eeae2f4eba791b097a72c5e0d010dbcc","src/portable/core/private_backup.cjs":"65f1d6068937ffd7e10575aa52af375012334ed1","src/portable/core/restore_staging.cjs":"b391bee5cc07b39ea423b9e8ba0ec6529b581164","src/portable/core/revision_records.cjs":"5087ec2a891e9f482a9dbdd01347cd0b96e6c720","src/portable/core/source_records.cjs":"20e07565ea31e54d9164a0ff478fd0e76994400f","src/portable/core/sqlite_store.cjs":"311cf6fe8b522f75dd4edb1088a93c97f6508542","src/portable/core/storage_guards.cjs":"3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0","src/portable/core/work_lifecycle.cjs":"8188bd186f2e735f4f88a2d988c37f64f94355f9","src/portable/core/workspace_reads.cjs":"f57c603076fdf94b62a8c88a4a11c5fd769c999f","src/portable/workspace/assessment_ui.cjs":"ab9752899f1cb4ccb87a4d88c2d3f8366417a177","src/portable/workspace/server.cjs":"5030d90090773fab58d40e8e74d3c6224f4099c3","src/portable/workspace/views.cjs":"95d77737138442b4a4c17bb46a7487d7f31119e4","tests/portable/assessment_workspace_http.test.cjs":"8bf3997fccb0db255f1f462057b47a4e87bd392a","tests/portable/workspace_browser.py":"aaa43286fa99b3784d3302efc1af7917e848dcc3","tests/portable/workspace_fixture.cjs":"173353133be1919800ae073bb658e3bf7b0aa553","tests/portable/workspace_http.py":"a82d54770684ea0be18259ab798b358bf2158ab9","tests/portable/assessment_workspace_browser.py":"0e8750217404a1e905b570f73d38eb926775c416"}''')
OVERLAY = 'tests/portable/assessment_workspace_browser.py'
SPECS = json.loads(r'''[{"id":"assessment_workspace_http","expected":22,"marker":"P2_ASSESSMENT_HTTP_PASSED","timeout":60,"mask":63},{"id":"workspace_http","expected":42,"marker":"P1_M05_HTTP_EXPANDED_PASSED","timeout":60,"mask":63},{"id":"assessment_workspace_browser","expected":16,"marker":"P2_ASSESSMENT_BROWSER_PASSED","timeout":90,"mask":63},{"id":"workspace_browser","expected":24,"marker":"P1_M05_BROWSER_SLICE_PASSED","timeout":90,"mask":63}]''')
TOTAL = 104
RUNTIME = {'node':'v22.16.0','sqlite':'3.49.1','platform':'linux'}
STOP_STATES = {'COUNT_REVIEW','TEST_FAILED','PROCESS_FAILED','REPORT_INVALID','TIMEOUT','EXECUTION_ERROR','OUTPUT_LIMIT','DESCENDANT_ACTIVE','PROCESS_CUSTODY_UNKNOWN'}

class Stop(RuntimeError):
    pass

def need(ok, code):
    if not ok:
        raise Stop(code)

def blob(raw):
    return hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()

def plain(p):
    need(p.is_absolute(),'ABSOLUTE_PATH')
    for q in (p,*p.parents):
        st=q.lstat()
        need(not q.is_symlink() and not getattr(st,'st_file_attributes',0)&0x400,'REPARSE_REFUSED')

def pinned(p,h):
    plain(p)
    need(p.is_file() and p.stat().st_size<=2*1024*1024,'PIN_FILE')
    raw=p.read_bytes()
    need(blob(raw)==h,'SOURCE_PIN')
    return raw

def helpers(diag):
    p=diag/'status_bridge.py'
    raw=pinned(p,HELPER)
    m=types.ModuleType('verified_status_helpers')
    m.__file__=str(p)
    exec(compile(raw,str(p),'exec'),m.__dict__)
    return m

def stop(exc,stage):
    code='TIMEOUT_PROCESS_CUSTODY_UNKNOWN' if isinstance(exc,subprocess.TimeoutExpired) else str(exc) if isinstance(exc,RuntimeError) else type(exc).__name__.upper()
    if not re.fullmatch('[A-Z_]{1,80}',code):
        code='RECOVERY_FAILED'
    return {'status':'STOP','stage':stage,'code':code}

def prior_ok(obj):
    return type(obj) is dict and obj.get('status')=='COMPLETE' and obj.get('source')=='6b6135f55421bb03984d4a4fde8cfecf06f697fe' and all(type(obj.get(k)) is int and obj[k]==n for k,n in {'selfTests':1,'launched':8,'passed':123,'sourcePins':28,'remainingChecks':0}.items())

def validate(result):
    need(type(result) is dict and set(result)=={'status','launched','passed','rows'},'RESULT_SCHEMA')
    rows=result['rows']
    need(type(rows) is list and len(rows)<=len(SPECS) and type(result['launched']) is int and result['launched']==len(rows) and type(result['passed']) is int,'RESULT_INVENTORY')
    total=0
    for i,row in enumerate(rows):
        s=SPECS[i]
        need(type(row) is dict and set(row)=={'suite','expected','status','passed','failed','exitCode','elapsedMs'},'ROW_SCHEMA')
        need(row['suite']==s['id'] and type(row['expected']) is int and row['expected']==s['expected'],'ROW_IDENTITY')
        need(type(row['elapsedMs']) is int and row['elapsedMs']>=0 and all(row[k] is None or type(row[k]) is int for k in ('passed','failed','exitCode')),'ROW_TYPES')
        need(all(row[k] is None or row[k]>=0 for k in ('passed','failed')),'ROW_COUNTS')
        if row['status']=='PASS':
            need((row['passed'],row['failed'],row['exitCode'])==(s['expected'],0,0),'ROW_PASS')
            total+=s['expected']
        else:
            need(i==len(rows)-1 and row['status'] in STOP_STATES,'ROW_STOP')
    last=rows[-1]['status'] if rows else None
    status=result['status']
    need((status=='COMPLETE' and len(rows)==len(SPECS) and last=='PASS') or
         (status=='BUDGET_CHECKPOINT' and len(rows)<len(SPECS) and last in (None,'PASS')) or
         (status=='COUNT_REVIEW_REQUIRED' and last=='COUNT_REVIEW') or
         (status=='SUITE_STOP' and last in STOP_STATES-{'COUNT_REVIEW'}),'RESULT_STATUS')
    need(result['passed']==total,'RESULT_COUNTS')
    return {**result,'source':SOURCE,'sourcePins':len(PINS),'selfTests':2,'remainingChecks':TOTAL-total}

def linux(repo,expected):
    os.umask(0o077)
    need(sys.platform=='linux' and os.getuid()!=0 and sys.flags.isolated and sys.flags.no_site,'ISOLATED_NONROOT_REQUIRED')
    diag=repo/'.academiq-local/diagnostics'
    script=Path(__file__).absolute()
    need(script.parent==diag,'BRIDGE_LOCATION')
    pinned(script,expected)
    b=helpers(diag)
    root=Path.home()/'.academiq-p1-verification'
    tools=root/'diagnostics/runner-0163'
    for p in (root,root/'diagnostics',tools,root/'qa',root/'diagnostics/preflight-0158',root/'qa/recovery-0170-001'):
        b.private(p)
    prior=json.loads(b.raw_file(root/'qa/recovery-0170-001/result.json'));need(prior_ok(prior) and prior==json.loads(b.raw_file(diag/'recovery-0170-001/result.json')),'PRIOR_RECEIPT')
    need(set(p.name for p in tools.iterdir())==set(b.PINS),'TOOL_INVENTORY')
    for n,h in b.PINS.items():
        pinned(tools/n,h)
    need(not any(n in sys.modules for n in ('p2_batch','core','local','admission','bounded','suite_receipt')),'IMPORT_PRELOADED')
    sys.path.insert(0,str(tools))
    import p2_batch
    from core import digest,verify_pins,write_once,parse_report,spec_check
    from suite_receipt import suite,public_row
    need(Path(p2_batch.__file__)==tools/'p2_batch.py','IMPORT_PATH')
    node=root/'node-v22.16.0-linux-x64/bin/node'
    b.plain(node)
    receipt=json.loads(b.raw_file(root/'diagnostics/preflight-0158/preflight.json'))
    node_hash=receipt['doctor']['nodeSha256']
    need(re.fullmatch('[a-f0-9]{64}',node_hash) and digest(node)==node_hash and os.access(node,os.X_OK),'RUNTIME_PIN')
    need(shutil.disk_usage(root/'qa').free>=256*1024*1024,'DISK_RESERVE')
    chrome=root/'browsers/chromium-1200/chrome-linux64/chrome'
    packages=root/'packages'
    driver=packages/'playwright/driver/node'
    manifest=packages/'playwright/driver/package/browsers.json'
    for p in (chrome,packages,driver,manifest,root/'recovery-003/ready.json',root/'recovery-003/chrome-credits.html'):
        b.plain(p)
    chrome_hash='2e61bc3fd990bd4d7b419ef6b6303c67aaed683e5b83b3b25e416f015f343209'
    ready=json.loads(b.raw_file(root/'recovery-003/ready.json'))
    need(digest(chrome)==chrome_hash and ready=={'browser':chrome_hash,'archive':'07cfdbe2d2ffc71ecb571635fbb2c9d379685d16615413ef56b5a59a533d0d75','credits':digest(root/'recovery-003/chrome-credits.html')},'BROWSER_PIN')
    need(any(x['name']=='chromium' and x['revision']=='1200' and x['browserVersion']=='143.0.7499.4' for x in json.loads(manifest.read_bytes())['browsers']),'BROWSER_MANIFEST')
    need(sys.version_info[:2]==(3,12),'PYTHON_VERSION')
    from importlib.metadata import distributions
    versions={d.metadata['Name'].lower().replace('_','-'):d.version for d in distributions(path=[str(packages)])}
    need(all(versions.get(k)==v for k,v in {'playwright':'1.57.0','greenlet':'3.2.4','pyee':'13.0.0','typing-extensions':'4.15.0'}.items()),'PACKAGE_VERSION')
    browser_binding={'chrome':chrome_hash,'driver':digest(driver),'manifest':digest(manifest),'packageVersions':versions}
    work=root/'qa'/RUN
    need(not os.path.lexists(work),'ATTEMPT_EXISTS')
    work.mkdir(mode=0o700)
    write_once(work/'started.json',{'schema':1,'source':SOURCE,'sourcePins':len(PINS),'nonroot':True})
    phase='PREFLIGHT'
    try:
        source=work/'source'
        source.mkdir(mode=0o700)
        for n,h in PINS.items():
            p=source/n
            p.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
            b.save(p,pinned(diag/RUN/'source'/n,h))
        for p in source.rglob('*'):
            if p.is_dir():
                b.private(p)
        need(set(p.relative_to(source).as_posix() for p in source.rglob('*') if p.is_file())==set(PINS),'SOURCE_INVENTORY')
        source_fingerprint=verify_pins(source,PINS)
        runtime=json.loads(subprocess.check_output([str(node),'-p','JSON.stringify({node:process.version,sqlite:process.versions.sqlite,platform:process.platform})'],cwd=source,env={'PATH':str(node.parent)+':/usr/bin:/bin','HOME':str(work),'TMPDIR':str(work),'LANG':'C.UTF-8','TZ':'UTC'},timeout=10))
        need(runtime==RUNTIME,'RUNTIME_VERSION')
        binding={'source':SOURCE,'sourceFingerprint':source_fingerprint,'runtime':runtime,'nodeSha256':node_hash,'pythonSha256':digest(Path(sys.executable).resolve()),'bridgeSha256':digest(script),'tools':b.PINS,'specs':SPECS,'browser':browser_binding}
        write_once(work/'binding.json',binding)
        def recheck():
            need(digest(node)==node_hash and digest(script)==binding['bridgeSha256'] and digest(Path(sys.executable).resolve())==binding['pythonSha256'],'RUNTIME_OR_BRIDGE_CHANGED')
            for n,h in b.PINS.items():
                pinned(tools/n,h)
            need(digest(chrome)==chrome_hash and digest(driver)==browser_binding['driver'] and digest(manifest)==browser_binding['manifest'],'BROWSER_CHANGED')
            need(verify_pins(source,PINS)==source_fingerprint,'SOURCE_PIN')
            need(set(p.relative_to(source).as_posix() for p in source.rglob('*') if p.is_file())==set(PINS),'SOURCE_INVENTORY')
        phase='SELFTEST'
        smoke=work/'selftest'
        smoke.mkdir(mode=0o700)
        for p in (smoke/'attempts',smoke/'fixtures',smoke/'source',smoke/'source/tests',smoke/'source/tests/portable'):
            p.mkdir(mode=0o700)
        b.save(smoke/'source/tests/portable/smoke.test.cjs',b"console.log('PASS synthetic');console.log('SMOKE 1');\n")
        spec={'id':'smoke','expected':1,'marker':'SMOKE','mask':63,'timeout':5}
        smoke_result=p2_batch.batch(smoke,smoke/'source',node,[spec],{'scope':'synthetic','source':SOURCE},15,'run',recheck)
        need(smoke_result['status']=='COMPLETE' and smoke_result['launched']==1 and smoke_result['passed']==1,'SELFTEST_FAILED')
        def env_for(fixture):
            return {'PATH':str(node.parent)+':/usr/bin:/bin','HOME':str(fixture),'TMPDIR':str(fixture),'ACADEMIQ_QA_ROOT':str(fixture),'LANG':'C.UTF-8','TZ':'UTC','PYTHONPATH':str(packages),'PYTHONNOUSERSITE':'1','PYTHONDONTWRITEBYTECODE':'1','PLAYWRIGHT_BROWSERS_PATH':str(root/'browsers'),'PLAYWRIGHT_SKIP_BROWSER_GC':'1','ACADEMIQ_CHROMIUM':str(chrome),'XDG_CACHE_HOME':str(fixture/'cache'),'XDG_CONFIG_HOME':str(fixture/'config')}
        browser_smoke=smoke/'browser'
        browser_smoke.mkdir(mode=0o700)
        browser_attempts=browser_smoke/'attempts';browser_attempts.mkdir(mode=0o700)
        smoke_code="import os;from playwright.sync_api import sync_playwright\nwith sync_playwright() as p:\n b=p.chromium.launch(executable_path=os.environ['ACADEMIQ_CHROMIUM'])\n try:\n  page=b.new_page();page.goto('about:blank');assert page.url=='about:blank';print('PASS browser smoke');print('BROWSER_SMOKE 1')\n finally:b.close()"
        bs={'id':'browser_smoke','expected':1,'marker':'BROWSER_SMOKE','mask':63,'timeout':30}
        result,_=suite(browser_attempts,bs,binding,[sys.executable,'-S','-B','-c',smoke_code],browser_smoke,env_for(browser_smoke),parse_report)
        need(result['proof']['status']=='PASS','BROWSER_SMOKE_FAILED')
        phase='WORKSPACE_BATCH'
        for n in ('attempts','fixtures'):
            (work/n).mkdir(mode=0o700)
        deadline=time.monotonic()+240
        rows=[];reason='COMPLETE'
        for spec in SPECS:
            spec_check(spec);recheck()
            if time.monotonic()+spec['timeout']+5>deadline:
                reason='BUDGET_CHECKPOINT';break
            fixture=work/'fixtures'/spec['id'];fixture.mkdir(mode=0o700)
            sid=spec['id']
            argv=[str(node),str(source/'tests/portable'/(sid+'.test.cjs'))] if sid=='assessment_workspace_http' else [sys.executable,'-S','-B',str(source/'tests/portable'/(sid+'.py'))]
            result,new=suite(work/'attempts',spec,binding,argv,source,env_for(fixture),parse_report)
            need(new,'ATTEMPT_EXISTS')
            recheck();rows.append(public_row(spec,result))
            if result['proof']['status']!='PASS':
                reason='COUNT_REVIEW_REQUIRED' if result['proof']['status']=='COUNT_REVIEW' else 'SUITE_STOP';break
        result=validate({'status':reason,'launched':len(rows),'passed':sum(r['passed'] for r in rows if r['status']=='PASS'),'rows':rows})
        recheck()
    except Exception as exc:
        b.save(work/'failure.log',traceback.format_exc().encode())
        result=stop(exc,phase)
    write_once(work/'result.json',result)
    return result

def host(repo):
    deadline=time.monotonic()+420
    need(sys.platform=='win32' and ctypes.windll.shell32.IsUserAnAdmin(),'ADMIN_REQUIRED')
    diag=repo/'.academiq-local/diagnostics'
    script=Path(__file__).absolute()
    plain(script)
    need(script.parent==diag,'BRIDGE_LOCATION')
    b=helpers(diag)
    def git(*args,limit=10):
        return b.call(['git',*args],repo,deadline,limit)
    top=git('rev-parse','--show-toplevel')
    origin=git('config','--get','remote.origin.url')
    need(top.returncode==origin.returncode==0 and Path(top.stdout.decode().strip()).resolve()==repo.resolve(),'PRIMARY_REPO')
    need(origin.stdout.decode().strip().rstrip('/').removesuffix('.git') in ('https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-','ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-'),'REPO_IDENTITY')
    need(git('check-ignore','-q','.academiq-local/diagnostics/'+RUN+'/result.json').returncode==0,'WORKSPACE_NOT_IGNORED')
    need(prior_ok(json.loads(b.raw_file(diag/'recovery-0170-001/result.json'))),'PRIOR_RECEIPT')
    work=diag/RUN
    need(not os.path.lexists(work),'ATTEMPT_EXISTS')
    work.mkdir()
    b.receipt(work/'started.json',{'schema':1,'source':SOURCE,'elevated':True})
    phase='STAGING'
    try:
        need(git('cat-file','-e',SOURCE+'^{commit}').returncode==0,'SOURCE_MISSING')
        for n,h in PINS.items():
            r=git('cat-file','blob',h) if n==OVERLAY else git('show',SOURCE+':'+n)
            need(r.returncode==0 and blob(r.stdout)==h,'SOURCE_PIN')
            p=work/'source'/n
            p.parent.mkdir(parents=True,exist_ok=True)
            b.save(p,r.stdout)
        mapped=b.call(['wsl.exe','-d','Ubuntu-24.04','--','wslpath','-a',str(repo)],repo,deadline,10)
        wrepo=mapped.stdout.decode().strip()
        need(mapped.returncode==0 and wrepo.startswith('/') and '\n' not in wrepo and '\r' not in wrepo,'WSL_PATH')
        phase='WSL_RUN'
        need(deadline-time.monotonic()>=320,'BUDGET')
        r=b.call(['wsl.exe','-d','Ubuntu-24.04','--','python3','-I','-S','-B',wrepo+'/.academiq-local/diagnostics/'+script.name,'--wsl-run',wrepo,blob(b.raw_file(script))],repo,deadline,320)
        b.save(work/'wsl.stdout',r.stdout)
        b.save(work/'wsl.stderr',r.stderr)
        obj=json.loads(r.stdout)
        if r.returncode:
            need(type(obj) is dict and set(obj)=={'status','stage','code'} and obj['status']=='STOP' and obj['stage'] in ('PREFLIGHT','SELFTEST','WORKSPACE_BATCH','BOOTSTRAP') and isinstance(obj['code'],str) and re.fullmatch('[A-Z_]{1,80}',obj['code']),'WSL_RUN_FAILED')
            result=obj
        else:
            need(type(obj) is dict and obj==validate({k:v for k,v in obj.items() if k not in ('source','sourcePins','selfTests','remainingChecks')}),'WSL_RESULT')
            result=obj
    except Exception as exc:
        result=stop(exc,phase)
    b.receipt(work/'result.json',result)
    return result

def main():
    try:
        if sys.argv[1:]==['run']:
            result=host(Path.cwd().absolute())
        elif len(sys.argv)==4 and sys.argv[1]=='--wsl-run':
            result=linux(Path(sys.argv[2]),sys.argv[3])
        else:
            raise Stop('RUN_COMMAND_REQUIRED')
    except Exception as exc:
        result=stop(exc,'BOOTSTRAP')
    print(json.dumps(result,sort_keys=True),flush=True)
    return int(result['status']=='STOP')

if __name__=='__main__':
    sys.exit(main())
