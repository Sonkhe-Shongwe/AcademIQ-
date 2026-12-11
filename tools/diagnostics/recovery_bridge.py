"""Fixed EV-0170 recovery verification handoff; reuse existing ADVF, no new framework."""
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

SOURCE = '6b6135f55421bb03984d4a4fde8cfecf06f697fe'
RUN = 'recovery-0170-001'
HELPER = '3e68b55ec13d0310fb38039f02bdd0a7087ad261'
PINS = json.loads(r'''{"docs/implementation/A5_REQUEST_SCHEMAS.json":"174369efb65a1a9f9f7856ca37ed7d25c44272aa","src/portable/core/academic_activation.cjs":"da0f3afc6d34f8fbee1411c550f88523160ea40b","src/portable/core/academic_lifecycle.cjs":"821c6de406a9670821f3f345499a7d73e1b15ed8","src/portable/core/academic_records.cjs":"dff835f14d52114891832b10fdbc18f646bf3456","src/portable/core/assessment_records.cjs":"9a99ae4f7a4806b379995d3dec5ceebe891c651b","src/portable/core/assessment_review.cjs":"b1b906afa33b1a88602d58438dab20308f6a419a","src/portable/core/assessment_upgrade.cjs":"ab97118166633b69684eb4b24433a11e141c711d","src/portable/core/command_boundary.cjs":"5cde9a273f2e689ee1350404b359c0c14c3af408","src/portable/core/file_custody.cjs":"dc5879b4c0ecde9390638ce644cc1cbdb9542351","src/portable/core/foundation_runtime.cjs":"883274169d443ee7bf56238beb6e1894ebe6b4b9","src/portable/core/migration_custody.cjs":"7b957785f43edcaf0ebbafa470c888e2bf0157a6","src/portable/core/module_records.cjs":"fa0aa5b9eeae2f4eba791b097a72c5e0d010dbcc","src/portable/core/private_backup.cjs":"65f1d6068937ffd7e10575aa52af375012334ed1","src/portable/core/restore_staging.cjs":"b391bee5cc07b39ea423b9e8ba0ec6529b581164","src/portable/core/revision_records.cjs":"5087ec2a891e9f482a9dbdd01347cd0b96e6c720","src/portable/core/source_records.cjs":"20e07565ea31e54d9164a0ff478fd0e76994400f","src/portable/core/sqlite_store.cjs":"311cf6fe8b522f75dd4edb1088a93c97f6508542","src/portable/core/storage_guards.cjs":"3e8a19a4c78e7b10c8c435b07a6f4a239d4dd6e0","src/portable/core/work_lifecycle.cjs":"8188bd186f2e735f4f88a2d988c37f64f94355f9","src/portable/core/workspace_reads.cjs":"f57c603076fdf94b62a8c88a4a11c5fd769c999f","tests/portable/academic_activation.test.cjs":"682b620aff50363c8f0a1d379aeeec7b86fbcd42","tests/portable/academic_backup.test.cjs":"a546530b261408249152f0cd5df4be07a52928e0","tests/portable/academic_migration_custody.test.cjs":"843543b408adeefb3828770c8bf2d69fb55df272","tests/portable/assessment_activation.test.cjs":"23f7ce6e80b234f0a9ee2d043f864abecfa454ef","tests/portable/assessment_custody.test.cjs":"b08ff22c7d31428f396ad0480efc5ea46d98c921","tests/portable/assessment_upgrade.test.cjs":"baef437975f14b08d42b635206564fe8a2f8c9a6","tests/portable/private_backup.test.cjs":"85df571e1f59e6f3f7483b468c9f69bd08be286d","tests/portable/restore_staging.test.cjs":"19deeef937675f0d7d500e853e10a4201fb47a1d"}''')
SPECS = json.loads(r'''[{"id":"assessment_custody","expected":12,"marker":"P2_ASSESSMENT_CUSTODY_PASSED","mask":63,"timeout":60},{"id":"assessment_upgrade","expected":8,"marker":"P2_ASSESSMENT_UPGRADE_PASSED","mask":63,"timeout":60},{"id":"assessment_activation","expected":8,"marker":"P2_ASSESSMENT_ACTIVATION_PASSED","mask":63,"timeout":60},{"id":"academic_migration_custody","expected":10,"marker":"P1_MIGRATION_CUSTODY_PASSED","mask":63,"timeout":60},{"id":"academic_backup","expected":20,"marker":"P1_ACADEMIC_BACKUP_PASSED","mask":63,"timeout":60},{"id":"academic_activation","expected":22,"marker":"P1_ACADEMIC_ACTIVATION_PASSED","mask":63,"timeout":60},{"id":"private_backup","expected":22,"marker":"","mask":63,"timeout":60},{"id":"restore_staging","expected":21,"marker":"","mask":63,"timeout":60}]''')
TOTAL = 123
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
    return type(obj) is dict and obj.get('status')=='COMPLETE' and all(type(obj.get(k)) is int and obj[k]==n for k,n in {'selfTests':37,'launched':14,'passed':269,'retained':92,'remainingChecks':0}.items())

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
    return {**result,'source':SOURCE,'sourcePins':len(PINS),'selfTests':1,'remainingChecks':TOTAL-total}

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
    for p in (root,root/'diagnostics',tools,root/'qa',root/'diagnostics/preflight-0158',root/'diagnostics/run-0166-001'):
        b.private(p)
    need(prior_ok(json.loads(b.raw_file(root/'diagnostics/run-0166-001/result.json'))) and prior_ok(json.loads(b.raw_file(diag/'run-0166-001/result.json'))),'PRIOR_RECEIPT')
    need(set(p.name for p in tools.iterdir())==set(b.PINS),'TOOL_INVENTORY')
    for n,h in b.PINS.items():
        pinned(tools/n,h)
    need(not any(n in sys.modules for n in ('p2_batch','core','local','admission','bounded','suite_receipt')),'IMPORT_PRELOADED')
    sys.path.insert(0,str(tools))
    import p2_batch
    from core import digest,verify_pins,write_once
    need(Path(p2_batch.__file__)==tools/'p2_batch.py','IMPORT_PATH')
    node=root/'node-v22.16.0-linux-x64/bin/node'
    b.plain(node)
    receipt=json.loads(b.raw_file(root/'diagnostics/preflight-0158/preflight.json'))
    node_hash=receipt['doctor']['nodeSha256']
    need(re.fullmatch('[a-f0-9]{64}',node_hash) and digest(node)==node_hash and os.access(node,os.X_OK),'RUNTIME_PIN')
    need(shutil.disk_usage(root/'qa').free>=256*1024*1024,'DISK_RESERVE')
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
        binding={'source':SOURCE,'sourceFingerprint':source_fingerprint,'runtime':runtime,'nodeSha256':node_hash,'pythonSha256':digest(Path(sys.executable).resolve()),'bridgeSha256':digest(script),'tools':b.PINS,'specs':SPECS}
        write_once(work/'binding.json',binding)
        def recheck():
            need(digest(node)==node_hash and digest(script)==binding['bridgeSha256'] and digest(Path(sys.executable).resolve())==binding['pythonSha256'],'RUNTIME_OR_BRIDGE_CHANGED')
            for n,h in b.PINS.items():
                pinned(tools/n,h)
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
        phase='RECOVERY_BATCH'
        for n in ('attempts','fixtures'):
            (work/n).mkdir(mode=0o700)
        result=validate(p2_batch.batch(work,source,node,SPECS,binding,180,'run',recheck))
        recheck()
    except Exception as exc:
        b.save(work/'failure.log',traceback.format_exc().encode())
        result=stop(exc,phase)
    write_once(work/'result.json',result)
    return result

def host(repo):
    deadline=time.monotonic()+360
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
    need(prior_ok(json.loads(b.raw_file(diag/'run-0166-001/result.json'))),'PRIOR_RECEIPT')
    work=diag/RUN
    need(not os.path.lexists(work),'ATTEMPT_EXISTS')
    work.mkdir()
    b.receipt(work/'started.json',{'schema':1,'source':SOURCE,'elevated':True})
    phase='STAGING'
    try:
        need(git('cat-file','-e',SOURCE+'^{commit}').returncode==0,'SOURCE_MISSING')
        for n,h in PINS.items():
            r=git('show',SOURCE+':'+n)
            need(r.returncode==0 and blob(r.stdout)==h,'SOURCE_PIN')
            p=work/'source'/n
            p.parent.mkdir(parents=True,exist_ok=True)
            b.save(p,r.stdout)
        mapped=b.call(['wsl.exe','-d','Ubuntu-24.04','--','wslpath','-a',str(repo)],repo,deadline,10)
        wrepo=mapped.stdout.decode().strip()
        need(mapped.returncode==0 and wrepo.startswith('/') and '\n' not in wrepo and '\r' not in wrepo,'WSL_PATH')
        phase='WSL_RUN'
        need(deadline-time.monotonic()>=240,'BUDGET')
        r=b.call(['wsl.exe','-d','Ubuntu-24.04','--','python3','-I','-S','-B',wrepo+'/.academiq-local/diagnostics/'+script.name,'--wsl-run',wrepo,blob(b.raw_file(script))],repo,deadline,240)
        b.save(work/'wsl.stdout',r.stdout)
        b.save(work/'wsl.stderr',r.stderr)
        obj=json.loads(r.stdout)
        if r.returncode:
            need(type(obj) is dict and set(obj)=={'status','stage','code'} and obj['status']=='STOP' and obj['stage'] in ('PREFLIGHT','SELFTEST','RECOVERY_BATCH','BOOTSTRAP') and isinstance(obj['code'],str) and re.fullmatch('[A-Z_]{1,80}',obj['code']),'WSL_RUN_FAILED')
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
