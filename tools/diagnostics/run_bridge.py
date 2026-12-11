"""One bounded P2 product batch after the observed status-0164 result."""
import ctypes
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import traceback
import types

SOURCE = '0598238dc6c4c2f9d7e0bd500ee29c833b150664'
STATUS_PIN = '3e68b55ec13d0310fb38039f02bdd0a7087ad261'
RUN = 'run-0166-001'
TESTS = {'test_admission.py':'d1d6d3d6769991ea17bd09eb12812dc30ba707c7',
         'test_bounded.py':'19406a5567ae9f4e7c882d72ac0a002d8aa272fb',
         'test_suite_receipt.py':'e8b08949f223ad675135328a8f7454107cd89852',
         'test_p2_batch.py':'f9cfa01186632ef9e0b162640e8d9a129e8046c8'}
SUITES = [('academic_records',33),('module_records',30),('source_records',17),
          ('revision_records',19),('work_lifecycle',16),('academic_lifecycle',17),
          ('academic_migration_interruption',5),('academic_migration_custody',10),
          ('academic_backup',20),('academic_activation',22),('private_backup',22),
          ('restore_staging',21),('file_custody',22),('foundation_readiness',15)]
FAILURES = {'TEST_FAILED','PROCESS_FAILED','REPORT_INVALID','TIMEOUT','EXECUTION_ERROR',
            'OUTPUT_LIMIT','DESCENDANT_ACTIVE','PROCESS_CUSTODY_UNKNOWN'}
EXPECTED_STATUS = {'status':'READY_FOR_OWNER_REVIEW','retained':92,'remainingChecks':269,'launched':0,'toolPins':7}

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


def pinned(p, expected):
    plain(p)
    need(p.is_file() and p.stat().st_size<=2*1024*1024,'PIN_FILE')
    raw=p.read_bytes()
    need(blob(raw)==expected,'TOOL_PIN')
    return raw


def helpers(diag):
    p=diag/'status_bridge.py'
    raw=pinned(p,STATUS_PIN)
    module=types.ModuleType('verified_status_helpers')
    module.__file__=str(p)
    exec(compile(raw,str(p),'exec'),module.__dict__)
    return module


def validate(result):
    need(type(result) is dict and set(result)=={'status','launched','passed','rows','retained','remainingChecks'},'RESULT_SCHEMA')
    need(all(type(result[k]) is int for k in ('launched','passed','retained','remainingChecks')),'RESULT_TYPES')
    rows=result['rows']
    need(type(rows) is list and len(rows)<=14 and result['launched']==len(rows),'RESULT_INVENTORY')
    total=0
    for i,row in enumerate(rows):
        need(type(row) is dict and set(row)=={'suite','expected','status','passed','failed','exitCode','elapsedMs'},'ROW_SCHEMA')
        sid,count=SUITES[i]
        need(row['suite']==sid and type(row['expected']) is int and row['expected']==count,'ROW_IDENTITY')
        need(type(row['elapsedMs']) is int and row['elapsedMs']>=0 and all(row[k] is None or type(row[k]) is int for k in ('passed','failed','exitCode')),'ROW_TYPES')
        need(all(row[k] is None or row[k]>=0 for k in ('passed','failed')),'ROW_COUNTS')
        if row['status']=='PASS':
            need((row['passed'],row['failed'],row['exitCode'])==(count,0,0),'ROW_PASS')
            total+=count
        else:
            need(i==len(rows)-1 and row['status'] in FAILURES|{'COUNT_REVIEW'},'ROW_STOP')
            if row['status']=='COUNT_REVIEW':
                need(row['passed'] is not None and row['passed']!=count and row['failed']==0 and row['exitCode']==0,'ROW_REVIEW')
    last=rows[-1]['status'] if rows else None
    status=result['status']
    need((status=='COMPLETE' and len(rows)==14 and last=='PASS') or
         (status=='BUDGET_CHECKPOINT' and len(rows)<14 and last in (None,'PASS')) or
         (status=='COUNT_REVIEW_REQUIRED' and last=='COUNT_REVIEW') or
         (status=='SUITE_STOP' and last in FAILURES),'RESULT_STATUS')
    need(result['retained']==92 and result['passed']==total and result['remainingChecks']==269-total,'RESULT_COUNTS')
    return {**result,'selfTests':37}


def selftest_ok(proc):
    return proc.returncode==0 and len(proc.stdout)<=2*1024*1024 and len(proc.stderr)<=2*1024*1024 and bool(re.search(rb'(?m)^Ran 37 tests in ',proc.stderr)) and proc.stderr.rstrip().endswith(b'OK')


def run_checked(proc, execute):
    need(selftest_ok(proc),'SELFTEST_FAILED')
    return validate(execute())


def stop(exc, phase):
    code='TIMEOUT_PROCESS_CUSTODY_UNKNOWN' if isinstance(exc,subprocess.TimeoutExpired) else str(exc) if isinstance(exc,RuntimeError) else type(exc).__name__.upper()
    if not re.fullmatch('[A-Z_]{1,80}',code): code='RUN_FAILED'
    return {'status':'STOP','stage':phase,'code':code}


def linux(repo, expected):
    os.umask(0o077)
    need(sys.platform=='linux' and os.getuid()!=0 and sys.flags.isolated and sys.flags.no_site,'ISOLATED_NONROOT_REQUIRED')
    diag=repo/'.academiq-local/diagnostics'
    script=Path(__file__).absolute()
    need(script.parent==diag,'BRIDGE_LOCATION')
    pinned(script,expected)
    b=helpers(diag)
    root=Path.home()/'.academiq-p1-verification'
    tools=root/'diagnostics/runner-0163'
    for p in (root,root/'diagnostics',tools,root/'diagnostics/status-0164',root/'qa'): b.private(p)
    need(json.loads(b.raw_file(root/'diagnostics/status-0164/result.json'))==EXPECTED_STATUS,'STATUS_RECEIPT')
    need(json.loads(b.raw_file(diag/'status-0164/result.json'))==EXPECTED_STATUS,'HOST_STATUS_RECEIPT')
    need(set(p.name for p in tools.iterdir())==set(b.PINS),'TOOL_INVENTORY')
    for n,h in b.PINS.items(): pinned(tools/n,h)
    need(not os.path.lexists(root/'qa/p2-batch-0163'),'EXISTING_BATCH')
    work=root/'diagnostics'/RUN
    need(not os.path.lexists(work),'ATTEMPT_EXISTS')
    work.mkdir(mode=0o700)
    b.receipt(work/'started.json',{'schema':1,'source':SOURCE,'nonroot':True,'mode':'run'})
    phase='SELFTEST'
    try:
        tests=work/'tests';tests.mkdir(mode=0o700)
        qa=work/'qa';qa.mkdir(mode=0o700)
        for n,h in TESTS.items(): b.save(tests/n,pinned(diag/RUN/n,h))
        node=root/'node-v22.16.0-linux-x64/bin/node'
        b.plain(node)
        env={'PATH':str(node.parent)+':/usr/bin:/bin','HOME':str(qa),'TMPDIR':str(qa),'LANG':'C.UTF-8','TZ':'UTC'}
        code='import sys,unittest;sys.path[:0]=sys.argv[1:3];sys.argv=["unittest","-v"]+sys.argv[3:];unittest.main(module=None)'
        proc=subprocess.run([sys.executable,'-I','-S','-B','-c',code,str(tests),str(tools),*[n[:-3] for n in TESTS]],cwd=tests,env=env,capture_output=True,timeout=45)
        b.save(work/'selftest.stdout',proc.stdout);b.save(work/'selftest.stderr',proc.stderr)
        need(selftest_ok(proc),'SELFTEST_FAILED')
        phase='PRODUCT_BATCH'
        need(set(p.name for p in tools.iterdir())==set(b.PINS),'TOOL_INVENTORY')
        for n,h in b.PINS.items(): pinned(tools/n,h)
        need(not any(n in sys.modules for n in ('p2_batch','core','local','admission','bounded','suite_receipt')),'IMPORT_PRELOADED')
        sys.path.insert(0,str(tools))
        import p2_batch
        need(Path(p2_batch.__file__)==tools/'p2_batch.py','IMPORT_PATH')
        result=run_checked(proc,lambda:p2_batch.execute(repo,'run',180))
    except Exception as exc:
        b.save(work/'failure.log',traceback.format_exc().encode())
        result=stop(exc,phase)
    b.receipt(work/'result.json',result)
    return result


def host(repo):
    deadline=time.monotonic()+300
    need(sys.platform=='win32' and ctypes.windll.shell32.IsUserAnAdmin(),'ADMIN_REQUIRED')
    diag=repo/'.academiq-local/diagnostics'
    script=Path(__file__).absolute()
    plain(script)
    need(script.parent==diag,'BRIDGE_LOCATION')
    b=helpers(diag)
    def git(*args,limit=10): return b.call(['git',*args],repo,deadline,limit)
    top=git('rev-parse','--show-toplevel');origin=git('config','--get','remote.origin.url')
    need(top.returncode==origin.returncode==0 and Path(top.stdout.decode().strip()).resolve()==repo.resolve(),'PRIMARY_REPO')
    need(origin.stdout.decode().strip().rstrip('/').removesuffix('.git') in ('https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-','ssh://git@github.com/Sonkhe-Shongwe/AcademIQ-'),'REPO_IDENTITY')
    need(git('check-ignore','-q','.academiq-local/diagnostics/'+RUN+'/result.json').returncode==0,'WORKSPACE_NOT_IGNORED')
    need(json.loads(b.raw_file(diag/'status-0164/result.json'))==EXPECTED_STATUS,'HOST_STATUS_RECEIPT')
    work=diag/RUN
    need(not os.path.lexists(work),'ATTEMPT_EXISTS')
    work.mkdir()
    b.receipt(work/'started.json',{'schema':1,'source':SOURCE,'elevated':True,'mode':'run'})
    phase='STAGING'
    try:
        need(git('cat-file','-e',SOURCE+'^{commit}').returncode==0,'SOURCE_MISSING')
        for n,h in TESTS.items():
            r=git('cat-file','blob',h)
            need(r.returncode==0 and blob(r.stdout)==h,'TEST_PIN')
            b.save(work/n,r.stdout)
        mapped=b.call(['wsl.exe','-d','Ubuntu-24.04','--','wslpath','-a',str(repo)],repo,deadline,10)
        wrepo=mapped.stdout.decode().strip()
        need(mapped.returncode==0 and wrepo.startswith('/') and '\n' not in wrepo and '\r' not in wrepo,'WSL_PATH')
        phase='WSL_RUN'
        need(deadline-time.monotonic()>=260,'BUDGET')
        r=b.call(['wsl.exe','-d','Ubuntu-24.04','--','python3','-I','-S','-B',wrepo+'/.academiq-local/diagnostics/'+script.name,'--wsl-run',wrepo,blob(b.raw_file(script))],repo,deadline,260)
        b.save(work/'wsl.stdout',r.stdout);b.save(work/'wsl.stderr',r.stderr)
        obj=json.loads(r.stdout)
        if r.returncode:
            need(type(obj) is dict and set(obj)=={'status','stage','code'} and obj['status']=='STOP' and obj['stage'] in ('SELFTEST','PRODUCT_BATCH','BOOTSTRAP') and isinstance(obj['code'],str) and re.fullmatch('[A-Z_]{1,80}',obj['code']),'WSL_RUN_FAILED')
            result=obj
        else:
            need(type(obj) is dict and type(obj.get('selfTests')) is int and obj['selfTests']==37,'SELFTEST_RESULT')
            result=validate({k:v for k,v in obj.items() if k!='selfTests'})
    except Exception as exc:
        if isinstance(exc,subprocess.TimeoutExpired):
            b.save(work/'timeout.stdout',exc.stdout or b'');b.save(work/'timeout.stderr',exc.stderr or b'')
        result=stop(exc,phase)
    b.receipt(work/'result.json',result)
    return result


def main():
    try:
        if sys.argv[1:]==['run']: result=host(Path.cwd().absolute())
        elif len(sys.argv)==4 and sys.argv[1]=='--wsl-run': result=linux(Path(sys.argv[2]),sys.argv[3])
        else: raise Stop('RUN_COMMAND_REQUIRED')
    except Exception as exc: result=stop(exc,'BOOTSTRAP')
    print(json.dumps(result,sort_keys=True),flush=True)
    return int(result['status']=='STOP')

if __name__=='__main__': sys.exit(main())
