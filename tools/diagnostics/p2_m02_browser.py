"""EV-0185 browser-only verification after reconciled core/HTTP. Existing private WSL and receipt tools only."""
import ctypes,hashlib,json,os,re,shutil,subprocess,sys,time
from pathlib import Path

SOURCE_PARENT='c9002cff06d4378d4c980b272e293aaf8504e361'
PINS=json.loads(r'''{"docs/implementation/A5_REQUEST_SCHEMAS.json":"174369efb65a1a9f9f7856ca37ed7d25c44272aa","src/portable/core/academic_activation.cjs":"449e7b24cc02079f0fa15467f470534492f7a5cd","src/portable/core/academic_lifecycle.cjs":"821c6de406a9670821f3f345499a7d73e1b15ed8","src/portable/core/academic_records.cjs":"68e4606ed74c40999afd1e9cba1f061a37d8ee72","src/portable/core/assessment_records.cjs":"205cf96ccb60b24083b656908b0fa5b8b0a577dc","src/portable/core/assessment_review.cjs":"b1b906afa33b1a88602d58438dab20308f6a419a","src/portable/core/assessment_upgrade.cjs":"0fcc6dbbdddedb7aa5b8a6c6194bb7225513ddf6","src/portable/core/command_boundary.cjs":"5cde9a273f2e689ee1350404b359c0c14c3af408","src/portable/core/file_custody.cjs":"dc5879b4c0ecde9390638ce644cc1cbdb9542351","src/portable/core/foundation_runtime.cjs":"883274169d443ee7bf56238beb6e1894ebe6b4b9","src/portable/core/migration_custody.cjs":"7b957785f43edcaf0ebbafa470c888e2bf0157a6","src/portable/core/module_records.cjs":"fa0aa5b9eeae2f4eba791b097a72c5e0d010dbcc","src/portable/core/personal_target.cjs":"790b132f1ed858a17fb1010e258a7f6ad3cbc780","src/portable/core/private_backup.cjs":"2d8666cdf745f1dbe09f333b66e892821c04d8d2","src/portable/core/restore_staging.cjs":"d21cd70f47d3dc934aca283515aae6b4ac76d239","src/portable/core/revision_records.cjs":"5087ec2a891e9f482a9dbdd01347cd0b96e6c720","src/portable/core/source_records.cjs":"20e07565ea31e54d9164a0ff478fd0e76994400f","src/portable/core/sqlite_store.cjs":"a735984c36b50e79d4782f1bdf9c058d79178d68","src/portable/core/storage_guards.cjs":"3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0","src/portable/core/typed_time.cjs":"e39bba4610463187cd3d4fbee1f81366441eafb2","src/portable/core/work_lifecycle.cjs":"8188bd186f2e735f4f88a2d988c37f64f94355f9","src/portable/core/workspace_reads.cjs":"f57c603076fdf94b62a8c88a4a11c5fd769c999f","src/portable/workspace/assessment_ui.cjs":"a6d3e11a2dff8de399a495a4634318ceab0e0a13","src/portable/workspace/server.cjs":"f3d566446160f13f2aa7c6cef52e6e0abf411ac2","src/portable/workspace/views.cjs":"95d77737138442b4a4c17bb46a7487d7f31119e4","tests/portable/academic_activation.test.cjs":"682b620aff50363c8f0a1d379aeeec7b86fbcd42","tests/portable/academic_backup.test.cjs":"a546530b261408249152f0cd5df4be07a52928e0","tests/portable/academic_migration_custody.test.cjs":"843543b408adeefb3828770c8bf2d69fb55df272","tests/portable/academic_records.test.cjs":"acac34c6c93e3b57c85281a54cfba19944890986","tests/portable/assessment_activation.test.cjs":"23f7ce6e80b234f0a9ee2d043f864abecfa454ef","tests/portable/assessment_custody.test.cjs":"b08ff22c7d31428f396ad0480efc5ea46d98c921","tests/portable/assessment_records.test.cjs":"df498713f574de1e4b28a67ae8b285614f36c89b","tests/portable/assessment_upgrade.test.cjs":"baef437975f14b08d42b635206564fe8a2f8c9a6","tests/portable/assessment_workspace_browser.py":"0e8750217404a1e905b570f73d38eb926775c416","tests/portable/assessment_workspace_http.test.cjs":"385014aaeb23a4c7c2b6b74ef8ef383b9db234fd","tests/portable/personal_target.test.cjs":"537ea0100787c86bf7953502f6fa2c67acc772cc","tests/portable/personal_target_upgrade.test.cjs":"12cfa5dc6232cd3c6eb3e759b163c57363cd27ff","tests/portable/personal_target_workspace_http.test.cjs":"f9fbed41a2094252b086e7b6eee4cc519187fdf6","tests/portable/private_backup.test.cjs":"85df571e1f59e6f3f7483b468c9f69bd08be286d","tests/portable/restore_staging.test.cjs":"19deeef937675f0d7d500e853e10a4201fb47a1d","tests/portable/sqlite_store.test.cjs":"682284d1dcdd4991766279972173f60a2f010d50","tests/portable/typed_time.test.cjs":"f01579611390ddd9114b5c1815b4554066c24841","tests/portable/workspace_browser.py":"aaa43286fa99b3784d3302efc1af7917e848dcc3","tests/portable/workspace_fixture.cjs":"173353133be1919800ae073bb658e3bf7b0aa553","tests/portable/workspace_http.py":"a82d54770684ea0be18259ab798b358bf2158ab9","tests/portable/personal_target_workspace_browser.py":"48a40b1dc7b6dc3a4c326583451508a7fed6a918"}''')
CORE=json.loads(r'''[{"id":"typed_time","expected":17,"marker":"P2_TYPED_TIME_PASSED","mask":63,"timeout":60},{"id":"personal_target","expected":12,"marker":"TOTAL","mask":63,"timeout":60},{"id":"personal_target_upgrade","expected":12,"marker":"P2_PERSONAL_TARGET_UPGRADE_PASSED","mask":63,"timeout":60},{"id":"assessment_custody","expected":12,"marker":"P2_ASSESSMENT_CUSTODY_PASSED","mask":63,"timeout":60},{"id":"assessment_upgrade","expected":8,"marker":"P2_ASSESSMENT_UPGRADE_PASSED","mask":63,"timeout":60},{"id":"assessment_activation","expected":8,"marker":"P2_ASSESSMENT_ACTIVATION_PASSED","mask":63,"timeout":60},{"id":"academic_migration_custody","expected":10,"marker":"P1_MIGRATION_CUSTODY_PASSED","mask":63,"timeout":60},{"id":"academic_backup","expected":20,"marker":"P1_ACADEMIC_BACKUP_PASSED","mask":63,"timeout":60},{"id":"academic_activation","expected":22,"marker":"P1_ACADEMIC_ACTIVATION_PASSED","mask":63,"timeout":60},{"id":"private_backup","expected":22,"marker":"","mask":63,"timeout":60},{"id":"restore_staging","expected":21,"marker":"","mask":63,"timeout":60},{"id":"assessment_records","expected":17,"marker":"P2_ASSESSMENT_FOUNDATION_PASSED","mask":63,"timeout":60},{"id":"sqlite_store","expected":26,"marker":"","mask":63,"timeout":60},{"id":"academic_records","expected":33,"marker":"P1_M01_PORTABLE_PASSED","mask":63,"timeout":60}]''')
HTTP=json.loads(r'''[{"id":"personal_target_workspace_http","expected":9,"marker":"P2_PERSONAL_TARGET_HTTP_PASSED","mask":63,"timeout":60},{"id":"assessment_workspace_http","expected":28,"marker":"P2_ASSESSMENT_HTTP_PASSED","mask":63,"timeout":60},{"id":"workspace_http","expected":42,"marker":"P1_M05_HTTP_EXPANDED_PASSED","mask":63,"timeout":60}]''')
BROWSER=json.loads(r'''[{"id":"personal_target_workspace_browser","expected":10,"marker":"P2_PERSONAL_TARGET_BROWSER_PASSED","mask":63,"timeout":90},{"id":"assessment_workspace_browser","expected":16,"marker":"P2_ASSESSMENT_BROWSER_PASSED","mask":63,"timeout":90},{"id":"workspace_browser","expected":24,"marker":"P1_M05_BROWSER_SLICE_PASSED","mask":63,"timeout":90}]''')
TOOLS={'core.py':'62c6f2f30bb186e10bdcf05eb1fb6092163d681c','bounded.py':'f88c83ca41049bfb160d9a4a81a1fdd875b91b32','suite_receipt.py':'4a75aa3f5d7ea9d153fad550f16b29f3d6ebcf03'}
HELPER='3e68b55ec13d0310fb38039f02bdd0a7087ad261'
RUN='m183'
BROWSER_RUN='b185'
TESTED_REVISION='37cda7129329cc4a8efc1b453f0eb0d337b42d1e'
RESUME_PIN='f80f0addbc6eaaebb4ec4e51b5d6f40a0a77b078'
ORIGINAL_PIN='8a8be17e797380a095928dee37c01f907a76f818'
RUNTIME={'node':'v22.16.0','sqlite':'3.49.1','platform':'linux'}
def need(ok,code):
    if not ok: raise RuntimeError(code)
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def plain(p):
    for q in (p,*p.parents):
        need(not q.is_symlink() and not getattr(q.lstat(),'st_file_attributes',0)&0x400,'UNSAFE_PATH')
def raw(p):
    plain(p);need(p.is_file() and p.stat().st_size<=2097152,'FILE_LIMIT')
    return p.read_bytes()
def pinned(p,h):
    b=raw(p);need(blob(b)==h,'PIN_MISMATCH');return b
def save(p,b):
    with p.open('xb') as out:out.write(b);out.flush();os.fsync(out.fileno())
def stop(e,stage,rows):
    code='TIMEOUT_PROCESS_CUSTODY_UNKNOWN' if isinstance(e,subprocess.TimeoutExpired) else str(e) if isinstance(e,RuntimeError) else type(e).__name__.upper()
    return {'status':'STOP','stage':stage,'code':code if re.fullmatch('[A-Z_]{1,80}',code) else 'VERIFICATION_FAILED','rows':rows}
def count(specs):return sum(s['expected'] for s in specs)

def linux(repo,revision,bridge_pin,mode):
    os.umask(0o077)
    need(sys.platform=='linux' and os.getuid()!=0 and sys.flags.isolated and sys.flags.no_site,'PRIVATE_WSL_REQUIRED')
    script=Path(__file__).absolute()
    need(script.parent==repo/'.academiq-local/diagnostics' and blob(raw(script))==bridge_pin,'BRIDGE_PIN')
    root=Path.home()/'.academiq-p1-verification';tools=root/'diagnostics/runner-0163'
    for p in (root,root/'qa',tools):
        plain(p);need(p.is_dir() and p.stat().st_uid==os.getuid() and p.stat().st_mode&0o777==0o700,'PRIVATE_DIR')
    for n,h in TOOLS.items():pinned(tools/n,h)
    need(set(p.name for p in tools.iterdir())=={'core.py','bounded.py','suite_receipt.py','local.py','admission.py','p2_registry.json','p2_batch.py'},'TOOL_INVENTORY')
    need(not any(n in sys.modules for n in ('core','bounded','suite_receipt')),'IMPORT_PRELOADED')
    sys.path.insert(0,str(tools))
    from core import private_dir,digest,verify_pins,write_once,parse_report
    from suite_receipt import suite,public_row
    node=root/'node-v22.16.0-linux-x64/bin/node';plain(node)
    node_hash=json.loads(raw(root/'diagnostics/preflight-0158/preflight.json'))['doctor']['nodeSha256']
    need(digest(node)==node_hash and os.access(node,os.X_OK),'NODE_PIN')
    need(shutil.disk_usage(root/'qa').free>=256*1024*1024,'DISK_RESERVE')
    work=root/'qa'/(RUN if mode=='core-http' else BROWSER_RUN)
    need(not os.path.lexists(work),'ATTEMPT_EXISTS')
    need(mode=='browser' and revision==TESTED_REVISION,'BROWSER_ONLY')
    prior=root/'qa/m184';original=root/'qa/m183';diag=repo/'.academiq-local/diagnostics'
    specs=BROWSER
    for p in (prior,original,prior/'source',original/'source',prior/'attempts',original/'attempts'):
        private_dir(p)
    pinned(diag/'p2_m02_handoff.py',ORIGINAL_PIN)
    pinned(diag/'p2_m02_resume.py',RESUME_PIN)
    result=json.loads(raw(prior/'result.json'))
    stopped=json.loads(raw(original/'result.json'))
    need(result==json.loads(raw(diag/'m184/result.json')) and stopped==json.loads(raw(diag/'m183/result.json')),'HOST_WSL_RECEIPT')
    need(result.get('status')=='COMPLETE' and result.get('revision')==revision and result.get('retained')==181 and result.get('newPassed')==138 and result.get('totalPassed')==319 and result.get('remainingChecks')==0 and result.get('sourcePins')==len(PINS) and result.get('browserPending')==50 and result.get('cause')=='GENERATED_FIXTURE_IN_SOURCE' and result.get('extraFiles')==2,'CORE_HTTP_RECEIPT')
    need(stopped.get('status')=='STOP' and stopped.get('code')=='SOURCE_CHANGED' and stopped.get('stage')=='CORE' and len(stopped['rows'])==11,'PRIOR_STOP')
    old_binding=json.loads(raw(original/'binding.json'))
    resumed=json.loads(raw(prior/'binding.json'))
    fp=verify_pins(prior/'source',PINS)
    need(verify_pins(original/'source',PINS)==fp and set(p.relative_to(prior/'source').as_posix() for p in (prior/'source').rglob('*') if p.is_file())==set(PINS),'SOURCE_PIN')
    all_specs=CORE+HTTP
    pyhash=digest(Path(sys.executable).resolve())
    need(old_binding=={'revision':revision,'sourceParent':SOURCE_PARENT,'fingerprint':fp,'runtime':RUNTIME,'nodeSha256':node_hash,'pythonSha256':pyhash,'bridgePin':ORIGINAL_PIN,'tools':TOOLS,'specs':all_specs,'browser':None},'ORIGINAL_BINDING')
    need(resumed.get('revision')==revision and resumed.get('fingerprint')==fp and resumed.get('priorBinding')==old_binding and resumed.get('runnerPin')==RESUME_PIN and resumed.get('nodeSha256')==node_hash and resumed.get('pythonSha256')==pyhash and resumed.get('specs')==all_specs[12:],'RESUME_BINDING')
    def prior_env(folder):
        return {'PATH':str(node.parent)+':/usr/bin:/bin','HOME':str(folder),'TMPDIR':str(folder),'ACADEMIQ_QA_ROOT':str(folder),'LANG':'C.UTF-8','TZ':'UTC','PYTHONNOUSERSITE':'1','PYTHONDONTWRITEBYTECODE':'1'}
    for folder,b,group,expected in ((original,old_binding,all_specs[:12],resumed['priorRows']),(prior,resumed,all_specs[12:],result['rows'])):
        need(len(group)==len(expected),'PRIOR_ROWS')
        need(set(p.name for p in (folder/'attempts').iterdir())=={'smoke',*(s['id'] for s in group)},'PRIOR_ATTEMPT_INVENTORY')
        smoke={'id':'smoke','expected':1,'marker':'SMOKE','mask':63,'timeout':5}
        r,new=suite(folder/'attempts',smoke,b,[str(node),'-e',"console.log('PASS synthetic');console.log('SMOKE 1')"],folder/'source',prior_env(folder/'s'),parse_report,execute=False)
        need(not new and r['proof']['status']=='PASS','PRIOR_SMOKE')
        for i,(s,row) in enumerate(zip(group,expected)):
            sid=s['id'];src=folder/'source'
            argv=[sys.executable,'-I','-S','-B',str(src/'tests/portable/workspace_http.py')] if sid=='workspace_http' else [str(node),str(src/'tests/portable'/(sid+'.test.cjs'))]
            r,new=suite(folder/'attempts',s,b,argv,src,prior_env(folder/('f'+str(i))),parse_report,execute=False)
            need(not new and row==public_row(s,r) and r['proof']=={'status':'PASS','passed':s['expected'],'failed':0} and r['capture']['exitCode']==0,'PRIOR_PROOF')
    need(resumed['priorRows'][:11]==stopped['rows'] and sum(r['passed'] for r in resumed['priorRows'])==181 and sum(r['passed'] for r in result['rows'])==138,'PRIOR_COUNTS')
    work.mkdir(mode=0o700);rows=[];phase='PREFLIGHT'
    write_once(work/'started.json',{'revision':revision,'sourceParent':SOURCE_PARENT,'pins':PINS,'mode':mode})
    try:
        source=work/'source';source.mkdir(mode=0o700)
        staged=(repo/'.academiq-local/diagnostics'/RUN/'source') if mode=='core-http' else prior/'source'
        for n,h in PINS.items():
            p=source/n;p.parent.mkdir(mode=0o700,parents=True,exist_ok=True);save(p,pinned(staged/n,h))
        fingerprint=verify_pins(source,PINS)
        chrome=root/'browsers/chromium-1200/chrome-linux64/chrome';packages=root/'packages'
        browser_binding=None
        if mode=='browser':
            driver=packages/'playwright/driver/node';manifest=packages/'playwright/driver/package/browsers.json'
            for p in (chrome,packages,driver,manifest):plain(p)
            ch='2e61bc3fd990bd4d7b419ef6b6303c67aaed683e5b83b3b25e416f015f343209'
            ready=json.loads(raw(root/'recovery-003/ready.json'))
            need(digest(chrome)==ch and ready=={'browser':ch,'archive':'07cfdbe2d2ffc71ecb571635fbb2c9d379685d16615413ef56b5a59a533d0d75','credits':digest(root/'recovery-003/chrome-credits.html')},'BROWSER_PIN')
            need(any(x['name']=='chromium' and x['revision']=='1200' and x['browserVersion']=='143.0.7499.4' for x in json.loads(raw(manifest))['browsers']),'BROWSER_MANIFEST')
            from importlib.metadata import distributions
            versions={d.metadata['Name'].lower().replace('_','-'):d.version for d in distributions(path=[str(packages)])}
            need(sys.version_info[:2]==(3,12) and all(versions.get(k)==v for k,v in {'playwright':'1.57.0','greenlet':'3.2.4','pyee':'13.0.0','typing-extensions':'4.15.0'}.items()),'PACKAGE_VERSION')
            browser_binding={'chrome':ch,'driver':digest(driver),'manifest':digest(manifest),'versions':versions}
        def no_browser():
            if mode!='browser':return
            for p in Path('/proc').iterdir():
                if not p.name.isdigit() or int(p.name)==os.getpid():continue
                try:
                    if p.stat().st_uid!=os.getuid():continue
                    args=(p/'cmdline').read_bytes().split(b'\0')
                except (FileNotFoundError,ProcessLookupError,PermissionError):continue
                need(not any(os.fsencode(str(chrome)) in a or os.fsencode(str(driver)) in a for a in args),'BROWSER_PROCESS_PRESENT')
        def env(f):
            e={'PATH':str(node.parent)+':/usr/bin:/bin','HOME':str(f),'TMPDIR':str(f),'ACADEMIQ_QA_ROOT':str(f),'LANG':'C.UTF-8','TZ':'UTC','PYTHONNOUSERSITE':'1','PYTHONDONTWRITEBYTECODE':'1'}
            if mode=='browser':
                for n in ('h','t','c','g'):
                    p=f/n
                    if not p.exists():p.mkdir(mode=0o700)
                    private_dir(p)
                need(len(os.fsencode(str(f/'t')))<75,'SHORT_TEMP_PATH')
                e.update({k:os.environ[k] for k in ('DISPLAY','WAYLAND_DISPLAY','XDG_RUNTIME_DIR','DBUS_SESSION_BUS_ADDRESS','WSL_DISTRO_NAME','WSL_INTEROP') if k in os.environ})
                e.update(HOME=str(f/'h'),TMPDIR=str(f/'t'),XDG_CACHE_HOME=str(f/'c'),XDG_CONFIG_HOME=str(f/'g'),PYTHONPATH=str(packages),PLAYWRIGHT_BROWSERS_PATH=str(root/'browsers'),PLAYWRIGHT_SKIP_BROWSER_GC='1',ACADEMIQ_CHROMIUM=str(chrome))
            return e
        no_browser()
        runtime=json.loads(subprocess.check_output([str(node),'-p','JSON.stringify({node:process.version,sqlite:process.versions.sqlite,platform:process.platform})'],cwd=source,env=env(work),timeout=10))
        need(runtime==RUNTIME,'RUNTIME_VERSION')
        binding={'revision':revision,'sourceParent':SOURCE_PARENT,'fingerprint':fingerprint,'runtime':runtime,'nodeSha256':node_hash,'pythonSha256':digest(Path(sys.executable).resolve()),'bridgePin':bridge_pin,'tools':TOOLS,'specs':specs,'browser':browser_binding}
        write_once(work/'binding.json',binding)
        def recheck():
            need(digest(node)==node_hash and digest(Path(sys.executable).resolve())==binding['pythonSha256'] and blob(raw(script))==bridge_pin,'RUNTIME_CHANGED')
            for n,h in TOOLS.items():pinned(tools/n,h)
            need(verify_pins(source,PINS)==fingerprint and set(p.relative_to(source).as_posix() for p in source.rglob('*') if p.is_file())==set(PINS),'SOURCE_CHANGED')
            if browser_binding:need(digest(chrome)==browser_binding['chrome'] and digest(driver)==browser_binding['driver'] and digest(manifest)==browser_binding['manifest'],'BROWSER_CHANGED')
        attempts=work/'attempts';attempts.mkdir(mode=0o700)
        phase='SELFTEST';sm=work/'s';sm.mkdir(mode=0o700)
        smoke={'id':'smoke','expected':1,'marker':'SMOKE','mask':63,'timeout':30 if mode=='browser' else 5}
        if mode=='browser':
            code="import os;from playwright.sync_api import sync_playwright\nwith sync_playwright() as p:\n b=p.chromium.launch(executable_path=os.environ['ACADEMIQ_CHROMIUM'])\n try:\n  page=b.new_page();page.goto('about:blank');assert page.url=='about:blank'\n finally:b.close()\nprint('PASS browser smoke');print('SMOKE 1')"
            argv=[sys.executable,'-S','-B','-c',code]
        else:argv=[str(node),'-e',"console.log('PASS synthetic');console.log('SMOKE 1')"]
        r,new=suite(attempts,smoke,binding,argv,source,env(sm),parse_report)
        need(new and r['proof']['status']=='PASS','SELFTEST_FAILED')
        recheck();no_browser()
        status='COMPLETE';deadline=time.monotonic()+(295 if mode=='browser' else 180)
        for i,s in enumerate(specs):
            phase='BROWSER' if mode=='browser' else 'HTTP' if s in HTTP else 'CORE'
            if deadline-time.monotonic()<s['timeout']+2:status='BUDGET_CHECKPOINT';break
            recheck();fixture=work/('f'+str(i));fixture.mkdir(mode=0o700)
            sid=s['id']
            if mode=='browser':argv=[sys.executable,'-S','-B',str(source/'tests/portable'/(sid+'.py'))]
            elif sid=='workspace_http':argv=[sys.executable,'-I','-S','-B',str(source/'tests/portable/workspace_http.py')]
            else:argv=[str(node),str(source/'tests/portable'/(sid+'.test.cjs'))]
            r,new=suite(attempts,s,binding,argv,source,env(fixture),parse_report)
            need(new,'ATTEMPT_EXISTS');recheck();rows.append(public_row(s,r));no_browser()
            if r['proof']['status']!='PASS':
                status='COUNT_REVIEW_REQUIRED' if r['proof']['status']=='COUNT_REVIEW' else 'SUITE_STOP';break
        passed=sum(x['passed'] for x in rows if x['status']=='PASS')
        result={'status':status,'revision':revision,'sourceParent':SOURCE_PARENT,'mode':mode,'sourcePins':len(PINS),'selfTests':1,'launched':len(rows),'passed':passed,'remainingChecks':count(specs)-passed,'rows':rows}
    except Exception as e:result=stop(e,phase,rows)
    write_once(work/'result.json',result)
    return result

def host(revision,mode):
    need(sys.platform=='win32' and ctypes.windll.shell32.IsUserAnAdmin(),'ADMIN_REQUIRED')
    repo=Path.cwd().absolute();diag=repo/'.academiq-local/diagnostics';script=Path(__file__).absolute()
    plain(script);need(script.parent==diag,'BRIDGE_LOCATION')
    deadline=time.monotonic()+420
    def call(argv,t=10):
        remaining=min(t,deadline-time.monotonic());need(remaining>0,'BUDGET')
        r=subprocess.run(argv,cwd=repo,env={**os.environ,'GIT_TERMINAL_PROMPT':'0'},capture_output=True,timeout=remaining)
        need(len(r.stdout)<=2097152 and len(r.stderr)<=2097152,'OUTPUT_LIMIT');return r
    def git(*args,t=10):return call(['git',*args],t)
    top=git('rev-parse','--show-toplevel');origin=git('config','--get','remote.origin.url')
    need(top.returncode==origin.returncode==0 and Path(top.stdout.decode().strip()).resolve()==repo.resolve(),'PRIMARY_REPO')
    need(origin.stdout.decode().strip().rstrip('/').removesuffix('.git') in ('https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-','ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-'),'REPO_IDENTITY')
    need(re.fullmatch('[a-f0-9]{40}',revision) is not None and git('cat-file','-e',revision+'^{commit}').returncode==0,'REVISION_MISSING')
    parent=git('rev-parse',revision+'^');need(parent.returncode==0 and parent.stdout.decode().strip()==SOURCE_PARENT,'SOURCE_PARENT')
    need(mode=='browser' and revision==TESTED_REVISION,'BROWSER_ONLY')
    pin=blob(raw(script));r=git('rev-parse',revision+':tools/diagnostics/p2_m02_handoff.py');need(r.returncode==0 and r.stdout.decode().strip()==ORIGINAL_PIN,'ORIGINAL_PIN')
    run=RUN if mode=='core-http' else BROWSER_RUN;work=diag/run
    need(git('check-ignore','-q','.academiq-local/diagnostics/'+run+'/result.json').returncode==0,'WORKSPACE_NOT_IGNORED')
    need(not os.path.lexists(work),'ATTEMPT_EXISTS')
    if mode=='browser':
        prior=json.loads(raw(diag/'m184/result.json'))
        need(prior.get('status')=='COMPLETE' and prior.get('revision')==revision and prior.get('totalPassed')==319 and prior.get('remainingChecks')==0,'CORE_HTTP_RECEIPT')
    work.mkdir();save(work/'started.json',(json.dumps({'revision':revision,'mode':mode,'elevated':True})+'\n').encode())
    phase='STAGING'
    try:
        if mode=='core-http':
            for n,h in PINS.items():
                r=git('show',revision+':'+n);need(r.returncode==0 and blob(r.stdout)==h,'SOURCE_PIN')
                p=work/'source'/n;p.parent.mkdir(parents=True,exist_ok=True);save(p,r.stdout)
        mapped=call(['wsl.exe','-d','Ubuntu-24.04','--','wslpath','-a',str(repo)])
        wrepo=mapped.stdout.decode().strip();need(mapped.returncode==0 and wrepo.startswith('/') and '\n' not in wrepo and '\r' not in wrepo,'WSL_PATH')
        phase='WSL_RUN'
        r=call(['wsl.exe','-d','Ubuntu-24.04','--','python3','-I','-S','-B',wrepo+'/.academiq-local/diagnostics/'+script.name,'--wsl',wrepo,revision,pin,mode],350 if mode=='browser' else 240)
        save(work/'wsl.stdout',r.stdout);save(work/'wsl.stderr',r.stderr)
        result=json.loads(r.stdout)
        need(type(result) is dict and result.get('status') in ('STOP','COMPLETE','BUDGET_CHECKPOINT','COUNT_REVIEW_REQUIRED','SUITE_STOP'),'WSL_RESULT')
        if result['status']!='STOP':
            specs=CORE+HTTP if mode=='core-http' else BROWSER
            need(result.get('revision')==revision and result.get('sourceParent')==SOURCE_PARENT and result.get('sourcePins')==len(PINS) and result.get('mode')==mode and result.get('selfTests')==1,'RESULT_BINDING')
            rows=result['rows'];need(len(rows)==result['launched']<=len(specs),'RESULT_INVENTORY')
            total=0
            for i,(row,s) in enumerate(zip(rows,specs)):
                need(row['suite']==s['id'] and row['expected']==s['expected'],'ROW_IDENTITY')
                if row['status']=='PASS':
                    need((row['passed'],row['failed'],row['exitCode'])==(s['expected'],0,0),'ROW_PASS');total+=s['expected']
                else:need(i==len(rows)-1,'ROW_STOP')
            need(total==result['passed'] and result['remainingChecks']==count(specs)-total,'RESULT_COUNTS')
            need(result['status']!='COMPLETE' or len(rows)==len(specs) and total==count(specs),'RESULT_COMPLETE')
        else:need(set(result)=={'status','stage','code','rows'},'STOP_SCHEMA')
    except Exception as e:result=stop(e,phase,[])
    temp=work/'.result.json.stage';save(temp,(json.dumps(result,sort_keys=True)+'\n').encode());os.link(temp,work/'result.json')
    return result

if __name__=='__main__':
    try:
        if len(sys.argv)==3 and sys.argv[1]=='browser':result=host(sys.argv[2],sys.argv[1])
        elif len(sys.argv)==6 and sys.argv[1]=='--wsl' and sys.argv[5]=='browser':result=linux(Path(sys.argv[2]),sys.argv[3],sys.argv[4],sys.argv[5])
        else:raise RuntimeError('FIXED_COMMAND_REQUIRED')
    except Exception as e:result=stop(e,'BOOTSTRAP',[])
    print(json.dumps(result,sort_keys=True),flush=True)
    sys.exit(int(result['status']=='STOP'))
