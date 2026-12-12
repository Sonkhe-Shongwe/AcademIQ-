"""EV-0238 P3 M01/M02 correction: reconcile m237 receipts read-only, then execute only pending suites."""
import ctypes,hashlib,json,os,re,shutil,subprocess,sys,time
from pathlib import Path
SOURCE_PARENT='b149a09f13186296425d8e0825e80604ffb030f8'
PRIOR_PARENT='a350b52a6411f3209d640ebe440e0f4ef0f9fd6c'
PRIOR_BRIDGE='05391178a20ab4751ccdd16860086a4722f1e6d4'
PINS=json.loads(r'''{"docs/implementation/A5_REQUEST_SCHEMAS.json":"b05432c6b7ecb2da49efe98ecc50fffc16c5d718","src/portable/core/academic_activation.cjs":"7437a166dbc711a1d9a487dac12eb984d179fc7a","src/portable/core/academic_lifecycle.cjs":"821c6de406a9670821f3f345499a7d73e1b15ed8","src/portable/core/academic_records.cjs":"e947d99ecbba24606ef839f1da9da7587be5d225","src/portable/core/assessment_records.cjs":"205cf96ccb60b24083b656908b0fa5b8b0a577dc","src/portable/core/assessment_review.cjs":"b1b906afa33b1a88602d58438dab20308f6a419a","src/portable/core/assessment_upgrade.cjs":"5d88e2a6e8822b704312d5f2b0918511a8c6a4a4","src/portable/core/command_boundary.cjs":"5cde9a273f2e689ee1350404b359c0c14c3af408","src/portable/core/daily_overview.cjs":"43123b55b7b2d3e004302395a75a9f100a5f2131","src/portable/core/file_custody.cjs":"dc5879b4c0ecde9390638ce644cc1cbdb9542351","src/portable/core/foundation_runtime.cjs":"883274169d443ee7bf56238beb6e1894ebe6b4b9","src/portable/core/migration_custody.cjs":"7b957785f43edcaf0ebbafa470c888e2bf0157a6","src/portable/core/module_records.cjs":"fa0aa5b9eeae2f4eba791b097a72c5e0d010dbcc","src/portable/core/personal_target.cjs":"790b132f1ed858a17fb1010e258a7f6ad3cbc780","src/portable/core/planning_consistency.cjs":"2b01bfc59def0c245834bfaac46ed26b1dcee911","src/portable/core/planning_context.cjs":"ebb2dfa5a27471ac97210baf94989b43b07a4fe8","src/portable/core/planning_inputs.cjs":"477c8e3a26c5994f76bfc70b03f50df7bc554386","src/portable/core/planning_storage.cjs":"8f3945c7fd18d881a4c377e9e5069abcc6704412","src/portable/core/planning_validator.cjs":"212ed30bcdb9c5a576e0c293b4893efeb77a81f4","src/portable/core/planning_workload.cjs":"f70732bc14080c87a4093682561ce7091d5255a9","src/portable/core/private_backup.cjs":"1047e2f0cec90c3bf91847648914a06b665f8d6d","src/portable/core/restore_staging.cjs":"b91ae1512fc7d529da1e90130504b2d63a17e6f6","src/portable/core/revision_records.cjs":"5087ec2a891e9f482a9dbdd01347cd0b96e6c720","src/portable/core/source_records.cjs":"20e07565ea31e54d9164a0ff478fd0e76994400f","src/portable/core/sqlite_store.cjs":"ab942528fc9f6a5b6ebed0815c0e53d96d6a5687","src/portable/core/storage_guards.cjs":"3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0","src/portable/core/task_dependency.cjs":"7ed49498e98ed0fa46a443e4491b78fe3bfb8ffb","src/portable/core/task_management.cjs":"0900e87801918b7765697233c79c5f27d07bc509","src/portable/core/task_transactions.cjs":"1c9bc82b5a149a8aad3fe49a2e290f4b4a528268","src/portable/core/typed_time.cjs":"e39bba4610463187cd3d4fbee1f81366441eafb2","src/portable/core/work_lifecycle.cjs":"085e0fc4d7f0b002ef7525cac3a4945f8d47c9ec","src/portable/core/workspace_reads.cjs":"f57c603076fdf94b62a8c88a4a11c5fd769c999f","src/portable/workspace/assessment_ui.cjs":"a6d3e11a2dff8de399a495a4634318ceab0e0a13","src/portable/workspace/dependency_ui.cjs":"573632283ace20234aec4c865df94b349831506e","src/portable/workspace/overview_ui.cjs":"03efd81a6ddfcace86c88c4e4ea79733b1f4d9e8","src/portable/workspace/server.cjs":"2d49bd3219d72de06491d456f0c2f222fd1312d4","src/portable/workspace/task_ui.cjs":"68878e488aced4b3e6dd2bba8cf1098633cce999","src/portable/workspace/views.cjs":"e8884b7693aea6322dc7670676f4b6dbdfbc12f5","tests/portable/academic_activation.test.cjs":"682b620aff50363c8f0a1d379aeeec7b86fbcd42","tests/portable/academic_backup.test.cjs":"a546530b261408249152f0cd5df4be07a52928e0","tests/portable/academic_migration_custody.test.cjs":"843543b408adeefb3828770c8bf2d69fb55df272","tests/portable/academic_records.test.cjs":"acac34c6c93e3b57c85281a54cfba19944890986","tests/portable/assessment_activation.test.cjs":"23f7ce6e80b234f0a9ee2d043f864abecfa454ef","tests/portable/assessment_custody.test.cjs":"b08ff22c7d31428f396ad0480efc5ea46d98c921","tests/portable/assessment_records.test.cjs":"00b53f76b804d898a6e07f16374f1a2c9c31d1e8","tests/portable/assessment_upgrade.test.cjs":"baef437975f14b08d42b635206564fe8a2f8c9a6","tests/portable/command_boundary.test.cjs":"c777abaaa6203eca905562962fce5306a4f5cce2","tests/portable/daily_overview_store.test.cjs":"825f78318cebdd080b2fffd5ff5d14fa6f4884a0","tests/portable/personal_target_upgrade.test.cjs":"12cfa5dc6232cd3c6eb3e759b163c57363cd27ff","tests/portable/planning_consistency.test.cjs":"1fc35c09920578ff9400e31524ca1e4618418b27","tests/portable/planning_context.test.cjs":"a13f17b6be5bced7ac1cad6c3d4738bba2da85f7","tests/portable/planning_core_digest.test.cjs":"7aab75163c2bad427da8f3249d2077546aa9be64","tests/portable/planning_inputs.test.cjs":"455b79433cac0dd4f31005dfea6e8b38e8b794cc","tests/portable/planning_storage.test.cjs":"f0baa5c221285ca9b6b15c1b5b8718772a52c57b","tests/portable/planning_store.test.cjs":"b0bce610524e69ab773fa4fa84ef6a4152c6bb10","tests/portable/planning_validator.test.cjs":"aef006b39700c88159db9bdc4aa0f3c6fee20053","tests/portable/planning_workload.test.cjs":"9105eca90168c97e1a4a270c12a6b6a418f3a7c2","tests/portable/planning_workload_store.test.cjs":"abd579594b1b5fe0b033c597cdd0d14a037a3f32","tests/portable/private_backup.test.cjs":"85df571e1f59e6f3f7483b468c9f69bd08be286d","tests/portable/restore_staging.test.cjs":"19deeef937675f0d7d500e853e10a4201fb47a1d","tests/portable/sqlite_store.test.cjs":"682284d1dcdd4991766279972173f60a2f010d50","tests/portable/task_dependency_transactions.test.cjs":"fdc5410703761acd6125d3814c5a2d0489215042","tests/portable/task_dependency_upgrade.test.cjs":"40fd16c14ccb47bb6ec36136d1f7f0b5772798ec","tests/portable/task_management.test.cjs":"166006dd6195ef949359e0fb9db9aded3133445c","tests/portable/task_management_upgrade.test.cjs":"a1bc7d6f3d27495f246697cedc23d216539d0fe0","tests/portable/task_transactions.test.cjs":"cb084c6b7d5e01dbcff6c790501799268427754f","tests/portable/typed_time.test.cjs":"f01579611390ddd9114b5c1815b4554066c24841","tests/portable/work_lifecycle.test.cjs":"f5aaf040f831a86d4798e9e86d4be76a3b853f05","tests/portable/workspace_fixture.cjs":"173353133be1919800ae073bb658e3bf7b0aa553"}''')
PRIOR_TEST_PIN='93269fd685facf2724bf1055d46abe09e3556b42'
PRIOR_CORE=json.loads(r'''[{"id":"planning_inputs","expected":24,"marker":"P3_INPUT_CHECKS_PASSED","mask":63,"timeout":60},{"id":"planning_storage","expected":17,"marker":"P3_STORAGE_POLICY_CHECKS_PASSED","mask":63,"timeout":60},{"id":"planning_workload","expected":13,"marker":"P3_WORKLOAD_CHECKS_PASSED","mask":63,"timeout":60},{"id":"planning_consistency","expected":13,"marker":"P3_CONSISTENCY_CHECKS_PASSED","mask":63,"timeout":60},{"id":"planning_context","expected":15,"marker":"P3_CONTEXT_CHECKS_PASSED","mask":63,"timeout":60},{"id":"planning_validator","expected":30,"marker":"P3_VALIDATOR_CHECKS_PASSED","mask":63,"timeout":60},{"id":"planning_core_digest","expected":3,"marker":"P3_CORE_DIGEST_PASSED","mask":63,"timeout":60},{"id":"planning_store","expected":9,"marker":"P3_PLANNING_STORE_PASSED","mask":63,"timeout":60},{"id":"planning_workload_store","expected":9,"marker":"P3_WORKLOAD_STORE_PASSED","mask":63,"timeout":60},{"id":"command_boundary","expected":51,"marker":"","mask":63,"timeout":60},{"id":"typed_time","expected":17,"marker":"P2_TYPED_TIME_PASSED","mask":63,"timeout":60},{"id":"daily_overview_store","expected":5,"marker":"P2_DAILY_OVERVIEW_STORE_PASSED","mask":63,"timeout":60},{"id":"task_dependency_upgrade","expected":10,"marker":"P2_TASK_DEPENDENCY_UPGRADE_PASSED","mask":63,"timeout":60},{"id":"task_dependency_transactions","expected":11,"marker":"P2_TASK_DEPENDENCY_TRANSACTIONS_PASSED","mask":63,"timeout":60},{"id":"task_management","expected":10,"marker":"P2_TASK_MANAGEMENT_PASSED","mask":63,"timeout":60},{"id":"task_management_upgrade","expected":9,"marker":"P2_TASK_MANAGEMENT_UPGRADE_PASSED","mask":63,"timeout":60},{"id":"task_transactions","expected":9,"marker":"P2_TASK_TRANSACTIONS_PASSED","mask":63,"timeout":60},{"id":"work_lifecycle","expected":16,"marker":"P1_M04_WORK_LIFECYCLE_PASSED","mask":63,"timeout":60},{"id":"personal_target_upgrade","expected":12,"marker":"P2_PERSONAL_TARGET_UPGRADE_PASSED","mask":63,"timeout":60},{"id":"assessment_custody","expected":12,"marker":"P2_ASSESSMENT_CUSTODY_PASSED","mask":63,"timeout":60},{"id":"assessment_upgrade","expected":8,"marker":"P2_ASSESSMENT_UPGRADE_PASSED","mask":63,"timeout":60},{"id":"assessment_activation","expected":8,"marker":"P2_ASSESSMENT_ACTIVATION_PASSED","mask":63,"timeout":60},{"id":"academic_migration_custody","expected":10,"marker":"P1_MIGRATION_CUSTODY_PASSED","mask":63,"timeout":60},{"id":"academic_backup","expected":20,"marker":"P1_ACADEMIC_BACKUP_PASSED","mask":63,"timeout":60},{"id":"academic_activation","expected":22,"marker":"P1_ACADEMIC_ACTIVATION_PASSED","mask":63,"timeout":60},{"id":"private_backup","expected":22,"marker":"","mask":63,"timeout":60},{"id":"restore_staging","expected":21,"marker":"","mask":63,"timeout":60},{"id":"assessment_records","expected":17,"marker":"P2_ASSESSMENT_FOUNDATION_PASSED","mask":63,"timeout":60},{"id":"sqlite_store","expected":26,"marker":"","mask":63,"timeout":60},{"id":"academic_records","expected":33,"marker":"P1_M01_PORTABLE_PASSED","mask":63,"timeout":60}]''')
CORE=PRIOR_CORE[8:]
TOOLS={'core.py':'62c6f2f30bb186e10bdcf05eb1fb6092163d681c','bounded.py':'f88c83ca41049bfb160d9a4a81a1fdd875b91b32','suite_receipt.py':'4a75aa3f5d7ea9d153fad550f16b29f3d6ebcf03'}
RUN='m238'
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
    # Reconcile complete and failed original receipts without launching anything.
    prior=root/'qa'/'m237';private_dir(prior)
    prior_result=json.loads(raw(prior/'result.json'))
    host_result=json.loads(raw(repo/'.academiq-local/diagnostics/m237/result.json'))
    need(prior_result==host_result and prior_result['status']=='SUITE_STOP' and prior_result['revision']==SOURCE_PARENT and prior_result['sourceParent']==PRIOR_PARENT and prior_result['passed']==124 and prior_result['remainingChecks']==358 and prior_result['launched']==9 and prior_result['sourcePins']==69 and prior_result['selfTests']==1,'PRIOR_RESULT')
    prior_source=prior/'source';private_dir(prior_source)
    old_pins={**PINS,'tests/portable/planning_workload_store.test.cjs':PRIOR_TEST_PIN}
    old_fp=verify_pins(prior_source,old_pins)
    need(set(p.relative_to(prior_source).as_posix() for p in prior_source.rglob('*') if p.is_file())==set(old_pins),'PRIOR_SOURCE_INVENTORY')
    old_binding=json.loads(raw(prior/'binding.json'))
    need(old_binding=={'revision':SOURCE_PARENT,'sourceParent':PRIOR_PARENT,'fingerprint':old_fp,'runtime':RUNTIME,'nodeSha256':node_hash,'pythonSha256':digest(Path(sys.executable).resolve()),'bridgePin':PRIOR_BRIDGE,'tools':TOOLS,'specs':PRIOR_CORE},'PRIOR_BINDING')
    def prior_env(folder):
        return {'PATH':str(node.parent)+':/usr/bin:/bin','HOME':str(folder),'TMPDIR':str(folder),'ACADEMIQ_QA_ROOT':str(folder),'LANG':'C.UTF-8','TZ':'UTC','PYTHONNOUSERSITE':'1','PYTHONDONTWRITEBYTECODE':'1'}
    need(len(prior_result['rows'])==9 and set(p.name for p in (prior/'attempts').iterdir())=={'smoke',*(s['id'] for s in PRIOR_CORE[:9])},'PRIOR_INVENTORY')
    smoke={'id':'smoke','expected':1,'marker':'SMOKE','mask':63,'timeout':5}
    r,new=suite(prior/'attempts',smoke,old_binding,[str(node),'-e',"console.log('PASS synthetic');console.log('SMOKE 1')"],prior_source,prior_env(prior/'s'),parse_report,execute=False)
    need(not new and r['proof']['status']=='PASS','PRIOR_SMOKE')
    for i,s in enumerate(PRIOR_CORE[:9]):
        argv=[str(node),str(prior_source/'tests/portable'/(s['id']+'.test.cjs'))]
        r,new=suite(prior/'attempts',s,old_binding,argv,prior_source,prior_env(prior/('f'+str(i))),parse_report,execute=False)
        row=public_row(s,r)
        need(not new and row==prior_result['rows'][i],'PRIOR_RECEIPT')
        if i<8:need(row['status']=='PASS' and row['passed']==s['expected'] and row['failed']==0 and row['exitCode']==0,'PRIOR_PASS')
        else:need(row['status']=='PROCESS_FAILED' and row['exitCode']==1,'PRIOR_FAILURE')
    work=root/'qa'/RUN
    need(not os.path.lexists(work),'ATTEMPT_EXISTS')
    specs=CORE
    work.mkdir(mode=0o700);rows=[];phase='PREFLIGHT'
    write_once(work/'started.json',{'revision':revision,'sourceParent':SOURCE_PARENT,'pins':PINS,'mode':mode})
    try:
        source=work/'source';source.mkdir(mode=0o700)
        staged=repo/'.academiq-local/diagnostics'/RUN/'source'
        for n,h in PINS.items():
            p=source/n;p.parent.mkdir(mode=0o700,parents=True,exist_ok=True);save(p,pinned(staged/n,h))
        fingerprint=verify_pins(source,PINS)
        def env(f):
            return {'PATH':str(node.parent)+':/usr/bin:/bin','HOME':str(f),'TMPDIR':str(f),'ACADEMIQ_QA_ROOT':str(f),'LANG':'C.UTF-8','TZ':'UTC','PYTHONNOUSERSITE':'1','PYTHONDONTWRITEBYTECODE':'1'}
        runtime=json.loads(subprocess.check_output([str(node),'-p','JSON.stringify({node:process.version,sqlite:process.versions.sqlite,platform:process.platform})'],cwd=source,env=env(work),timeout=10))
        need(runtime==RUNTIME,'RUNTIME_VERSION')
        binding={'revision':revision,'sourceParent':SOURCE_PARENT,'fingerprint':fingerprint,'runtime':runtime,'nodeSha256':node_hash,'pythonSha256':digest(Path(sys.executable).resolve()),'bridgePin':bridge_pin,'tools':TOOLS,'specs':specs}
        write_once(work/'binding.json',binding)
        def recheck():
            need(digest(node)==node_hash and digest(Path(sys.executable).resolve())==binding['pythonSha256'] and blob(raw(script))==bridge_pin,'RUNTIME_CHANGED')
            for n,h in TOOLS.items():pinned(tools/n,h)
            need(verify_pins(source,PINS)==fingerprint and set(p.relative_to(source).as_posix() for p in source.rglob('*') if p.is_file())==set(PINS),'SOURCE_CHANGED')
        attempts=work/'attempts';attempts.mkdir(mode=0o700)
        phase='SELFTEST';sm=work/'s';sm.mkdir(mode=0o700)
        smoke={'id':'smoke','expected':1,'marker':'SMOKE','mask':63,'timeout':5}
        argv=[str(node),'-e',"console.log('PASS synthetic');console.log('SMOKE 1')"]
        r,new=suite(attempts,smoke,binding,argv,source,env(sm),parse_report)
        need(new and r['proof']['status']=='PASS','SELFTEST_FAILED')
        recheck()
        status='COMPLETE';deadline=time.monotonic()+180
        for i,s in enumerate(specs):
            phase='CORE'
            if deadline-time.monotonic()<s['timeout']+2:status='BUDGET_CHECKPOINT';break
            recheck();fixture=work/('f'+str(i));fixture.mkdir(mode=0o700)
            sid=s['id']
            argv=[str(node),str(source/'tests/portable'/(sid+'.test.cjs'))]
            r,new=suite(attempts,s,binding,argv,source,env(fixture),parse_report)
            need(new,'ATTEMPT_EXISTS');recheck();rows.append(public_row(s,r))
            if r['proof']['status']!='PASS':
                status='COUNT_REVIEW_REQUIRED' if r['proof']['status']=='COUNT_REVIEW' else 'SUITE_STOP';break
        passed=sum(x['passed'] for x in rows if x['status']=='PASS')
        result={'status':status,'revision':revision,'sourceParent':SOURCE_PARENT,'mode':mode,'sourcePins':len(PINS),'selfTests':1,'launched':len(rows),'passed':passed,'remainingChecks':count(specs)-passed,'retainedChecks':124,'combinedPassed':124+passed,'rows':rows}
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
    pin=blob(raw(script));r=git('rev-parse',revision+':tools/diagnostics/p3_m02_resume.py');need(r.returncode==0 and r.stdout.decode().strip()==pin,'BRIDGE_PIN')
    run=RUN;work=diag/run
    need(git('check-ignore','-q','.academiq-local/diagnostics/'+run+'/result.json').returncode==0,'WORKSPACE_NOT_IGNORED')
    need(not os.path.lexists(work),'ATTEMPT_EXISTS')
    work.mkdir();save(work/'started.json',(json.dumps({'revision':revision,'mode':mode,'elevated':True})+'\n').encode())
    phase='STAGING'
    try:
        # One complete tree check before staging exact blobs.
        r=git('ls-tree','-r','-z','--full-tree',revision,'--',*PINS)
        need(r.returncode==0,'SOURCE_TREE')
        observed={}
        for row in r.stdout.split(b'\0'):
            if not row:continue
            head,name=row.split(b'\t',1);mode_bytes,kind,sha=head.split(b' ')
            name=name.decode('utf-8')
            need(mode_bytes==b'100644' and kind==b'blob' and name not in observed,'SOURCE_TREE')
            observed[name]=sha.decode('ascii')
        need(observed==PINS,'SOURCE_TREE')
        for n,h in PINS.items():
            r=git('show',revision+':'+n);need(r.returncode==0 and blob(r.stdout)==h,'SOURCE_PIN')
            p=work/'source'/n;p.parent.mkdir(parents=True,exist_ok=True);save(p,r.stdout)
        phase='WSL_MAPPING'
        mapped=call(['wsl.exe','-d','Ubuntu-24.04','--','wslpath','-a',str(repo)],30)
        wrepo=mapped.stdout.decode().strip();need(mapped.returncode==0 and wrepo.startswith('/') and '\n' not in wrepo and '\r' not in wrepo,'WSL_PATH')
        phase='WSL_RUN'
        r=call(['wsl.exe','-d','Ubuntu-24.04','--','python3','-I','-S','-B',wrepo+'/.academiq-local/diagnostics/'+script.name,'--wsl',wrepo,revision,pin,mode],240)
        save(work/'wsl.stdout',r.stdout);save(work/'wsl.stderr',r.stderr)
        result=json.loads(r.stdout)
        need(type(result) is dict and result.get('status') in ('STOP','COMPLETE','BUDGET_CHECKPOINT','COUNT_REVIEW_REQUIRED','SUITE_STOP'),'WSL_RESULT')
        if result['status']!='STOP':
            specs=CORE
            need(result.get('revision')==revision and result.get('sourceParent')==SOURCE_PARENT and result.get('sourcePins')==len(PINS) and result.get('mode')==mode and result.get('selfTests')==1,'RESULT_BINDING')
            rows=result['rows'];need(len(rows)==result['launched']<=len(specs),'RESULT_INVENTORY')
            total=0
            for i,(row,s) in enumerate(zip(rows,specs)):
                need(row['suite']==s['id'] and row['expected']==s['expected'],'ROW_IDENTITY')
                if row['status']=='PASS':
                    need((row['passed'],row['failed'],row['exitCode'])==(s['expected'],0,0),'ROW_PASS');total+=s['expected']
                else:need(i==len(rows)-1,'ROW_STOP')
            need(total==result['passed'] and result['remainingChecks']==count(specs)-total and result['retainedChecks']==124 and result['combinedPassed']==124+total,'RESULT_COUNTS')
            need(result['status']!='COMPLETE' or len(rows)==len(specs) and total==count(specs),'RESULT_COMPLETE')
        else:need(set(result)=={'status','stage','code','rows'},'STOP_SCHEMA')
    except Exception as e:result=stop(e,phase,[])
    temp=work/'.result.json.stage';save(temp,(json.dumps(result,sort_keys=True)+'\n').encode());os.link(temp,work/'result.json')
    return result


if __name__=='__main__':
    try:
        if len(sys.argv)==3 and sys.argv[1]=='core':result=host(sys.argv[2],sys.argv[1])
        elif len(sys.argv)==6 and sys.argv[1]=='--wsl' and sys.argv[5]=='core':result=linux(Path(sys.argv[2]),sys.argv[3],sys.argv[4],sys.argv[5])
        else:raise RuntimeError('FIXED_COMMAND_REQUIRED')
    except Exception as e:result=stop(e,'BOOTSTRAP',[])
    print(json.dumps(result,sort_keys=True),flush=True)
    sys.exit(int(result['status']=='STOP'))
