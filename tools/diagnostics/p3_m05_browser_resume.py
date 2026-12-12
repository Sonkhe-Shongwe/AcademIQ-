"""EV-0259 browser-only selector correction. Reconcile m256 and b256 without replay."""
import ctypes,hashlib,json,os,re,shutil,subprocess,sys,time
from pathlib import Path

SOURCE_PARENT='011725996f5e4d4252267c0aee4d4a3b5530a42e'
PRIOR_REVISION='d29d0d8f08a6bdbf4c32bf4dd137366fe3e0030c'
PRIOR_PARENT='8ca807b022a1b010cba954bbbffb634d010eddd0'
PRIOR_BRIDGE='e24f75926853595129a9a5212710aa9abcc6854b'
CHANGED_TEST='tests/portable/calendar_workspace_browser.py'
ORIGINAL_TEST='8bd1a5f68378681b5223089fda9b8a4acf66c7d2'
PINS=json.loads(r'''{"docs/implementation/A5_REQUEST_SCHEMAS.json":"b05432c6b7ecb2da49efe98ecc50fffc16c5d718","src/portable/core/academic_activation.cjs":"a4ca5cd91eb2a726221f4657c66fe73349bf91cd","src/portable/core/academic_lifecycle.cjs":"821c6de406a9670821f3f345499a7d73e1b15ed8","src/portable/core/academic_records.cjs":"527126d18d8bacbcf55a22efd16f2714ad2d6d93","src/portable/core/assessment_records.cjs":"205cf96ccb60b24083b656908b0fa5b8b0a577dc","src/portable/core/assessment_review.cjs":"b1b906afa33b1a88602d58438dab20308f6a419a","src/portable/core/assessment_upgrade.cjs":"5d88e2a6e8822b704312d5f2b0918511a8c6a4a4","src/portable/core/command_boundary.cjs":"5cde9a273f2e689ee1350404b359c0c14c3af408","src/portable/core/daily_overview.cjs":"43123b55b7b2d3e004302395a75a9f100a5f2131","src/portable/core/file_custody.cjs":"dc5879b4c0ecde9390638ce644cc1cbdb9542351","src/portable/core/foundation_runtime.cjs":"883274169d443ee7bf56238beb6e1894ebe6b4b9","src/portable/core/migration_custody.cjs":"7b957785f43edcaf0ebbafa470c888e2bf0157a6","src/portable/core/module_records.cjs":"fa0aa5b9eeae2f4eba791b097a72c5e0d010dbcc","src/portable/core/personal_target.cjs":"790b132f1ed858a17fb1010e258a7f6ad3cbc780","src/portable/core/planning_allocator.cjs":"9ddc4612836bf589634837b9efba4e358d43eaae","src/portable/core/planning_comparison.cjs":"80a1995049abd059add651c55bd98fa8cb9da880","src/portable/core/planning_consistency.cjs":"2b01bfc59def0c245834bfaac46ed26b1dcee911","src/portable/core/planning_context.cjs":"1f915b8c672662645ecf612668b61fcedaf0313c","src/portable/core/planning_inputs.cjs":"477c8e3a26c5994f76bfc70b03f50df7bc554386","src/portable/core/planning_manual_sessions.cjs":"7fcee4eb8fd6bc5d706196fbdd441f324afcc24a","src/portable/core/planning_proposals.cjs":"413203a63fc07b4a97046884065833bc7f1aa941","src/portable/core/planning_session_delta.cjs":"b24286f830a2d97e89257a934a21303e481bf628","src/portable/core/planning_session_events.cjs":"6af364bcc2f8f5e004ace2d2980c5d6f926c91ec","src/portable/core/planning_storage.cjs":"8f3945c7fd18d881a4c377e9e5069abcc6704412","src/portable/core/planning_validator.cjs":"95020e0dc18015b8a10664a1bd269c8830c76383","src/portable/core/planning_workload.cjs":"f13d86360e5c8807e81340b5f0b4f15527c48cda","src/portable/core/private_backup.cjs":"1047e2f0cec90c3bf91847648914a06b665f8d6d","src/portable/core/restore_staging.cjs":"b91ae1512fc7d529da1e90130504b2d63a17e6f6","src/portable/core/revision_records.cjs":"5087ec2a891e9f482a9dbdd01347cd0b96e6c720","src/portable/core/source_records.cjs":"20e07565ea31e54d9164a0ff478fd0e76994400f","src/portable/core/sqlite_store.cjs":"ab942528fc9f6a5b6ebed0815c0e53d96d6a5687","src/portable/core/storage_guards.cjs":"3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0","src/portable/core/task_dependency.cjs":"7ed49498e98ed0fa46a443e4491b78fe3bfb8ffb","src/portable/core/task_management.cjs":"0900e87801918b7765697233c79c5f27d07bc509","src/portable/core/task_transactions.cjs":"1c9bc82b5a149a8aad3fe49a2e290f4b4a528268","src/portable/core/typed_time.cjs":"e39bba4610463187cd3d4fbee1f81366441eafb2","src/portable/core/work_lifecycle.cjs":"085e0fc4d7f0b002ef7525cac3a4945f8d47c9ec","src/portable/core/workspace_reads.cjs":"f57c603076fdf94b62a8c88a4a11c5fd769c999f","src/portable/workspace/assessment_ui.cjs":"a6d3e11a2dff8de399a495a4634318ceab0e0a13","src/portable/workspace/calendar_capacity.cjs":"d2472a9ce76f8d78c1af36a83476dcf61c42a05a","src/portable/workspace/calendar_ui.cjs":"f10681f660de6fb9ec0760a6b7bb4966f7e8c3d4","src/portable/workspace/dependency_ui.cjs":"573632283ace20234aec4c865df94b349831506e","src/portable/workspace/overview_ui.cjs":"03efd81a6ddfcace86c88c4e4ea79733b1f4d9e8","src/portable/workspace/server.cjs":"c26e62e6bda9f4d6b89705a58a6720bc765f8b0c","src/portable/workspace/task_ui.cjs":"68878e488aced4b3e6dd2bba8cf1098633cce999","src/portable/workspace/views.cjs":"3db4dd7239ae348d4bbcdf8f1a245eceb573c2a4","tests/portable/academic_activation.test.cjs":"682b620aff50363c8f0a1d379aeeec7b86fbcd42","tests/portable/academic_backup.test.cjs":"a546530b261408249152f0cd5df4be07a52928e0","tests/portable/academic_migration_custody.test.cjs":"843543b408adeefb3828770c8bf2d69fb55df272","tests/portable/academic_records.test.cjs":"acac34c6c93e3b57c85281a54cfba19944890986","tests/portable/assessment_activation.test.cjs":"23f7ce6e80b234f0a9ee2d043f864abecfa454ef","tests/portable/assessment_custody.test.cjs":"b08ff22c7d31428f396ad0480efc5ea46d98c921","tests/portable/assessment_records.test.cjs":"00b53f76b804d898a6e07f16374f1a2c9c31d1e8","tests/portable/assessment_upgrade.test.cjs":"baef437975f14b08d42b635206564fe8a2f8c9a6","tests/portable/assessment_workspace_browser.py":"0e8750217404a1e905b570f73d38eb926775c416","tests/portable/assessment_workspace_http.test.cjs":"385014aaeb23a4c7c2b6b74ef8ef383b9db234fd","tests/portable/calendar_workspace_browser.py":"3f540c0d5d6b5fb0afd19ad097f922965cf1e959","tests/portable/calendar_workspace_http.test.cjs":"53e39a32f23a5452135f54fb192bae1722d7524b","tests/portable/calendar_workspace_ui.test.cjs":"aa4efe4431acc6eef7dd9e21455063c330febab8","tests/portable/command_boundary.test.cjs":"c777abaaa6203eca905562962fce5306a4f5cce2","tests/portable/daily_overview.test.cjs":"93f138de424550baa201563249aad51ca0e98d96","tests/portable/daily_overview_store.test.cjs":"825f78318cebdd080b2fffd5ff5d14fa6f4884a0","tests/portable/daily_overview_ui.test.cjs":"7f9b8e27e503fcd4b05bbfb5fef363f9a87a642a","tests/portable/daily_overview_workspace_browser.py":"48e9dd29872eb7541b1d112a5c33e9da72aeaff6","tests/portable/daily_overview_workspace_http.test.cjs":"561cb7b26d6bbd08feec8c99ca22b63009cded9f","tests/portable/personal_target_upgrade.test.cjs":"12cfa5dc6232cd3c6eb3e759b163c57363cd27ff","tests/portable/personal_target_workspace_browser.py":"48a40b1dc7b6dc3a4c326583451508a7fed6a918","tests/portable/personal_target_workspace_http.test.cjs":"f9fbed41a2094252b086e7b6eee4cc519187fdf6","tests/portable/planning_allocator.test.cjs":"d2c829a99b33f05a56020b82ddfd9bed80306ddf","tests/portable/planning_benchmark.test.cjs":"8c5b9233f823532b4fbfc009cf9c0d87b9ff956f","tests/portable/planning_comparison.test.cjs":"daeb4c82b2cb09092aaff6c3ff72c024b685f7db","tests/portable/planning_consistency.test.cjs":"1fc35c09920578ff9400e31524ca1e4618418b27","tests/portable/planning_context.test.cjs":"5291d619afa907ce08e14c3db8334168dfb8f8d8","tests/portable/planning_core_digest.test.cjs":"7aab75163c2bad427da8f3249d2077546aa9be64","tests/portable/planning_history_protection.test.cjs":"5b350b6f26150cd0249c0294fcd3b2ddb6354bcb","tests/portable/planning_inputs.test.cjs":"455b79433cac0dd4f31005dfea6e8b38e8b794cc","tests/portable/planning_manual_sessions.test.cjs":"988ab3fbc6ad2b0f5d8fc07936f4b5b8591c2387","tests/portable/planning_manual_sessions_store.test.cjs":"baff0500f71df8b2119fafd641152ccbd4199624","tests/portable/planning_proposals.test.cjs":"e3a9f9f4912186526a0c4c576a9728c8e89af118","tests/portable/planning_proposals_store.test.cjs":"b6239b09d94ff05cca148ff66ee2b9e83ac2b073","tests/portable/planning_session_delta.test.cjs":"f47b2cca462f3143a2bfb25b11e29322a3e1a618","tests/portable/planning_session_events.test.cjs":"6a1e08bb6374837843884d032512efaaee9011cc","tests/portable/planning_storage.test.cjs":"f0baa5c221285ca9b6b15c1b5b8718772a52c57b","tests/portable/planning_store.test.cjs":"b0bce610524e69ab773fa4fa84ef6a4152c6bb10","tests/portable/planning_validator.test.cjs":"8fbada2c604edf31ac204171a1d3b2839a4c5aa0","tests/portable/planning_workload.test.cjs":"e0ed0e1f33bc0b1630889cd974b2bbbd6a117507","tests/portable/planning_workload_store.test.cjs":"abd579594b1b5fe0b033c597cdd0d14a037a3f32","tests/portable/private_backup.test.cjs":"85df571e1f59e6f3f7483b468c9f69bd08be286d","tests/portable/restore_staging.test.cjs":"19deeef937675f0d7d500e853e10a4201fb47a1d","tests/portable/sqlite_store.test.cjs":"682284d1dcdd4991766279972173f60a2f010d50","tests/portable/task_dependency.test.cjs":"d3980988a15b90d0de3b85f9885d1c9819e972fb","tests/portable/task_dependency_transactions.test.cjs":"fdc5410703761acd6125d3814c5a2d0489215042","tests/portable/task_dependency_upgrade.test.cjs":"40fd16c14ccb47bb6ec36136d1f7f0b5772798ec","tests/portable/task_dependency_workspace_browser.py":"5c0af599862127f6b1137b8246443e0e428d162e","tests/portable/task_dependency_workspace_http.test.cjs":"1ae5e6e072f11dc53ec19aa6852c656da862fb47","tests/portable/task_management.test.cjs":"166006dd6195ef949359e0fb9db9aded3133445c","tests/portable/task_management_upgrade.test.cjs":"a1bc7d6f3d27495f246697cedc23d216539d0fe0","tests/portable/task_transactions.test.cjs":"cb084c6b7d5e01dbcff6c790501799268427754f","tests/portable/task_workspace_browser.py":"3485b9dafe394d5721ab6dc68a94dd0f12993e35","tests/portable/task_workspace_http.test.cjs":"6af6e5ffa2bfcbadaa3096bf1390be231321a37a","tests/portable/typed_time.test.cjs":"f01579611390ddd9114b5c1815b4554066c24841","tests/portable/work_lifecycle.test.cjs":"f5aaf040f831a86d4798e9e86d4be76a3b853f05","tests/portable/workspace_browser.py":"aaa43286fa99b3784d3302efc1af7917e848dcc3","tests/portable/workspace_fixture.cjs":"173353133be1919800ae073bb658e3bf7b0aa553","tests/portable/workspace_http.py":"a82d54770684ea0be18259ab798b358bf2158ab9"}''')
PRIOR_PINS={**PINS,CHANGED_TEST:ORIGINAL_TEST}
CORE=json.loads(r'''[{"id":"planning_manual_sessions","expected":11,"marker":"P3_MANUAL_SESSIONS_PASSED","mask":63,"timeout":30},{"id":"calendar_workspace_ui","expected":13,"marker":"P3_CALENDAR_UI_PASSED","mask":63,"timeout":30},{"id":"planning_manual_sessions_store","expected":5,"marker":"P3_MANUAL_SESSIONS_STORE_PASSED","mask":63,"timeout":60},{"id":"planning_proposals_store","expected":12,"marker":"P3_PROPOSALS_STORE_PASSED","mask":63,"timeout":60},{"id":"planning_workload_store","expected":9,"marker":"P3_WORKLOAD_STORE_PASSED","mask":63,"timeout":60},{"id":"planning_store","expected":9,"marker":"P3_PLANNING_STORE_PASSED","mask":63,"timeout":60},{"id":"daily_overview_store","expected":5,"marker":"P2_DAILY_OVERVIEW_STORE_PASSED","mask":63,"timeout":60},{"id":"task_dependency_upgrade","expected":10,"marker":"P2_TASK_DEPENDENCY_UPGRADE_PASSED","mask":63,"timeout":60},{"id":"task_dependency_transactions","expected":11,"marker":"P2_TASK_DEPENDENCY_TRANSACTIONS_PASSED","mask":63,"timeout":60},{"id":"task_management","expected":10,"marker":"P2_TASK_MANAGEMENT_PASSED","mask":63,"timeout":60},{"id":"task_management_upgrade","expected":9,"marker":"P2_TASK_MANAGEMENT_UPGRADE_PASSED","mask":63,"timeout":60},{"id":"task_transactions","expected":9,"marker":"P2_TASK_TRANSACTIONS_PASSED","mask":63,"timeout":60},{"id":"work_lifecycle","expected":16,"marker":"P1_M04_WORK_LIFECYCLE_PASSED","mask":63,"timeout":60},{"id":"personal_target_upgrade","expected":12,"marker":"P2_PERSONAL_TARGET_UPGRADE_PASSED","mask":63,"timeout":60},{"id":"assessment_custody","expected":12,"marker":"P2_ASSESSMENT_CUSTODY_PASSED","mask":63,"timeout":60},{"id":"assessment_upgrade","expected":8,"marker":"P2_ASSESSMENT_UPGRADE_PASSED","mask":63,"timeout":60},{"id":"assessment_activation","expected":8,"marker":"P2_ASSESSMENT_ACTIVATION_PASSED","mask":63,"timeout":60},{"id":"academic_migration_custody","expected":10,"marker":"P1_MIGRATION_CUSTODY_PASSED","mask":63,"timeout":60},{"id":"academic_backup","expected":20,"marker":"P1_ACADEMIC_BACKUP_PASSED","mask":63,"timeout":60},{"id":"academic_activation","expected":22,"marker":"P1_ACADEMIC_ACTIVATION_PASSED","mask":63,"timeout":60},{"id":"private_backup","expected":22,"marker":"","mask":63,"timeout":60},{"id":"restore_staging","expected":21,"marker":"","mask":63,"timeout":60},{"id":"assessment_records","expected":17,"marker":"P2_ASSESSMENT_FOUNDATION_PASSED","mask":63,"timeout":60},{"id":"sqlite_store","expected":26,"marker":"","mask":63,"timeout":60},{"id":"academic_records","expected":33,"marker":"P1_M01_PORTABLE_PASSED","mask":63,"timeout":60}]''')
HTTP=json.loads(r'''[{"id":"calendar_workspace_http","expected":12,"marker":"P3_CALENDAR_HTTP_PASSED","mask":63,"timeout":60},{"id":"daily_overview_workspace_http","expected":8,"marker":"P2_DAILY_OVERVIEW_HTTP_PASSED","mask":63,"timeout":60},{"id":"task_dependency_workspace_http","expected":12,"marker":"P2_TASK_DEPENDENCY_WORKSPACE_HTTP_PASSED","mask":63,"timeout":60},{"id":"task_workspace_http","expected":11,"marker":"P2_TASK_WORKSPACE_HTTP_PASSED","mask":63,"timeout":60},{"id":"personal_target_workspace_http","expected":9,"marker":"P2_PERSONAL_TARGET_HTTP_PASSED","mask":63,"timeout":60},{"id":"assessment_workspace_http","expected":28,"marker":"P2_ASSESSMENT_HTTP_PASSED","mask":63,"timeout":60},{"id":"workspace_http","expected":42,"marker":"P1_M05_HTTP_EXPANDED_PASSED","mask":63,"timeout":60}]''')
BROWSER=json.loads(r'''[{"id":"calendar_workspace_browser","expected":13,"marker":"P3_CALENDAR_BROWSER_PASSED","mask":63,"timeout":90},{"id":"daily_overview_workspace_browser","expected":7,"marker":"P2_DAILY_OVERVIEW_BROWSER_PASSED","mask":63,"timeout":90},{"id":"task_dependency_workspace_browser","expected":9,"marker":"P2_TASK_DEPENDENCY_WORKSPACE_BROWSER_PASSED","mask":63,"timeout":90},{"id":"task_workspace_browser","expected":14,"marker":"P2_TASK_WORKSPACE_BROWSER_PASSED","mask":63,"timeout":90},{"id":"personal_target_workspace_browser","expected":10,"marker":"P2_PERSONAL_TARGET_BROWSER_PASSED","mask":63,"timeout":90},{"id":"assessment_workspace_browser","expected":16,"marker":"P2_ASSESSMENT_BROWSER_PASSED","mask":63,"timeout":90},{"id":"workspace_browser","expected":24,"marker":"P1_M05_BROWSER_SLICE_PASSED","mask":63,"timeout":90}]''')
TOOLS={'core.py':'62c6f2f30bb186e10bdcf05eb1fb6092163d681c','bounded.py':'f88c83ca41049bfb160d9a4a81a1fdd875b91b32','suite_receipt.py':'4a75aa3f5d7ea9d153fad550f16b29f3d6ebcf03'}
HELPER='3e68b55ec13d0310fb38039f02bdd0a7087ad261'
RUN='m256'
BROWSER_RUN='b259'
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
    prior=root/'qa'/RUN
    need(mode=='browser','BROWSER_ONLY')
    need(set(PINS)==set(PRIOR_PINS) and [p for p in PINS if PINS[p]!=PRIOR_PINS[p]]==[CHANGED_TEST],'CHANGED_TEST_SCOPE')
    specs=BROWSER
    if mode=='browser':
        result=json.loads(raw(prior/'result.json'))
        need(result.get('status')=='COMPLETE' and result.get('revision')==PRIOR_REVISION and result.get('passed')==count(CORE+HTTP),'CORE_HTTP_RECEIPT')
        need(result==json.loads(raw(repo/'.academiq-local/diagnostics'/RUN/'result.json')),'HOST_WSL_RECEIPT')
        need(len(result['rows'])==len(CORE+HTTP),'PRIOR_ROWS')
        prior_source=prior/'source'
        private_dir(prior_source)
        fp=verify_pins(prior_source,PRIOR_PINS)
        need(set(p.relative_to(prior_source).as_posix() for p in prior_source.rglob('*') if p.is_file())==set(PRIOR_PINS),'PRIOR_SOURCE_INVENTORY')
        b=json.loads(raw(prior/'binding.json'))
        need(b=={'revision':PRIOR_REVISION,'sourceParent':PRIOR_PARENT,'fingerprint':fp,'runtime':RUNTIME,'nodeSha256':node_hash,'pythonSha256':digest(Path(sys.executable).resolve()),'bridgePin':PRIOR_BRIDGE,'tools':TOOLS,'specs':CORE+HTTP,'browser':None},'PRIOR_BINDING')
        def prior_env(folder):
            return {'PATH':str(node.parent)+':/usr/bin:/bin','HOME':str(folder),'TMPDIR':str(folder),'ACADEMIQ_QA_ROOT':str(folder),'LANG':'C.UTF-8','TZ':'UTC','PYTHONNOUSERSITE':'1','PYTHONDONTWRITEBYTECODE':'1'}
        smoke={'id':'smoke','expected':1,'marker':'SMOKE','mask':63,'timeout':5}
        r,new=suite(prior/'attempts',smoke,b,[str(node),'-e',"console.log('PASS synthetic');console.log('SMOKE 1')"],prior_source,prior_env(prior/'s'),parse_report,execute=False)
        need(not new and r['proof']['status']=='PASS','PRIOR_SMOKE')
        need(set(p.name for p in (prior/'attempts').iterdir())=={'smoke',*(s['id'] for s in CORE+HTTP)},'PRIOR_ATTEMPT_INVENTORY')
        for i,(row,s) in enumerate(zip(result['rows'],CORE+HTTP)):
            sid=s['id']
            argv=[sys.executable,'-I','-S','-B',str(prior_source/'tests/portable/workspace_http.py')] if sid=='workspace_http' else [str(node),str(prior_source/'tests/portable'/(sid+'.test.cjs'))]
            r,new=suite(prior/'attempts',s,b,argv,prior_source,prior_env(prior/('f'+str(i))),parse_report,execute=False)
            need(not new and row==public_row(s,r) and r['proof']=={'status':'PASS','passed':s['expected'],'failed':0} and r['capture']['exitCode']==0,'PRIOR_PROOF')
    failed=root/'qa/b256'
    failed_result=json.loads(raw(failed/'result.json'))
    need(failed_result==json.loads(raw(repo/'.academiq-local/diagnostics/b256/result.json')),'FAILED_HOST_WSL')
    need(failed_result.get('status')=='SUITE_STOP' and failed_result.get('revision')==PRIOR_REVISION and failed_result.get('remainingChecks')==93 and failed_result.get('launched')==1 and failed_result.get('passed')==0,'FAILED_BINDING')
    need(verify_pins(failed/'source',PRIOR_PINS)==fp and set(p.relative_to(failed/'source').as_posix() for p in (failed/'source').rglob('*') if p.is_file())==set(PRIOR_PINS),'FAILED_SOURCE')
    a=failed/'attempts/calendar_workspace_browser'
    receipt=json.loads(raw(a/'result.json'));started=raw(a/'started.json');out=raw(a/'stdout.log');err=raw(a/'stderr.log')
    for key,data in [('startedSha256',started),('stdoutSha256',out),('stderrSha256',err)]:
        need(receipt[key]==hashlib.sha256(data).hexdigest(),'FAILED_RECEIPT_HASH')
    identity=json.loads(started)
    failed_binding=json.loads(raw(failed/'binding.json'))
    need(identity['binding']==hashlib.sha256(json.dumps(failed_binding,sort_keys=True,separators=(',',':'),ensure_ascii=True).encode()).hexdigest(),'FAILED_BINDING_HASH')
    need(failed_binding.get('revision')==PRIOR_REVISION and failed_binding.get('bridgePin')==PRIOR_BRIDGE and failed_binding.get('fingerprint')==fp and identity['spec']==BROWSER[0],'FAILED_IDENTITY')
    need(receipt['capture']['exitCode']==1 and failed_result['rows'][0]==public_row(BROWSER[0],receipt) and failed_result['rows'][0]['status']=='PROCESS_FAILED','FAILED_PROOF')
    log=err.decode('utf-8',errors='replace')
    need('calendar_workspace_browser.py", line 147' in log and 'AssertionError: missed replan preserves history and schedules replacement' in log and len([x for x in out.decode('utf-8',errors='replace').splitlines() if x.startswith('PASS ')])==8,'FAILURE_CAUSE_CHANGED')
    work.mkdir(mode=0o700);rows=[];phase='PREFLIGHT'
    write_once(work/'started.json',{'revision':revision,'sourceParent':SOURCE_PARENT,'pins':PINS,'mode':mode})
    try:
        source=work/'source';source.mkdir(mode=0o700)
        staged=(repo/'.academiq-local/diagnostics'/RUN/'source') if mode=='core-http' else prior/'source'
        for n,h in PINS.items():
            p=source/n;p.parent.mkdir(mode=0o700,parents=True,exist_ok=True);save(p,pinned((repo/'.academiq-local/diagnostics'/BROWSER_RUN/'source'/n) if n==CHANGED_TEST else staged/n,h))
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
        status='COMPLETE';deadline=time.monotonic()+(420 if mode=='browser' else 300)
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
    need(mode=='browser','BROWSER_ONLY')
    need(sys.platform=='win32' and ctypes.windll.shell32.IsUserAnAdmin(),'ADMIN_REQUIRED')
    repo=Path.cwd().absolute();diag=repo/'.academiq-local/diagnostics';script=Path(__file__).absolute()
    plain(script);need(script.parent==diag,'BRIDGE_LOCATION')
    deadline=time.monotonic()+600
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
    pin=blob(raw(script));r=git('rev-parse',revision+':tools/diagnostics/p3_m05_browser_resume.py');need(r.returncode==0 and r.stdout.decode().strip()==pin,'BRIDGE_PIN')
    run=RUN if mode=='core-http' else BROWSER_RUN;work=diag/run
    need(git('check-ignore','-q','.academiq-local/diagnostics/'+run+'/result.json').returncode==0,'WORKSPACE_NOT_IGNORED')
    need(not os.path.lexists(work),'ATTEMPT_EXISTS')
    if mode=='browser':
        prior=json.loads(raw(diag/RUN/'result.json'))
        need(prior.get('status')=='COMPLETE' and prior.get('revision')==PRIOR_REVISION and prior.get('passed')==count(CORE+HTTP),'CORE_HTTP_RECEIPT')
    work.mkdir();save(work/'started.json',(json.dumps({'revision':revision,'mode':mode,'elevated':True})+'\n').encode())
    phase='STAGING'
    try:
        for n,h in PINS.items():
            r=git('rev-parse',revision+':'+n);need(r.returncode==0 and r.stdout.decode().strip()==h,'SOURCE_PIN')
        r=git('show',revision+':'+CHANGED_TEST);need(r.returncode==0 and blob(r.stdout)==PINS[CHANGED_TEST],'SOURCE_PIN')
        p=work/'source'/CHANGED_TEST;p.parent.mkdir(parents=True,exist_ok=True);save(p,r.stdout)
        mapped=call(['wsl.exe','-d','Ubuntu-24.04','--','wslpath','-a',str(repo)])
        wrepo=mapped.stdout.decode().strip();need(mapped.returncode==0 and wrepo.startswith('/') and '\n' not in wrepo and '\r' not in wrepo,'WSL_PATH')
        phase='WSL_RUN'
        r=call(['wsl.exe','-d','Ubuntu-24.04','--','python3','-I','-S','-B',wrepo+'/.academiq-local/diagnostics/'+script.name,'--wsl',wrepo,revision,pin,mode],480 if mode=='browser' else 360)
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
