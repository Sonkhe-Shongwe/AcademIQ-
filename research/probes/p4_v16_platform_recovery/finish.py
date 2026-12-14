"""EV-0410: diagnose prior fixture failure and execute only affected/unstarted suites."""
import hashlib,json,os,re,runpy,stat,subprocess,sys
from pathlib import Path
REV='37730c73c216005c43963d673fd7f35d76e69506'
ORIGINAL='0f79e1e51a0ecd1fd7f4554738c311ed29671e1c'
RUNNER='research/probes/p4_v16_platform_recovery/run.py'
RUNNER_PIN='6bd42316a50399f132f1f7a3deecb0b9867f81ba'
PATCH={'tests/portable/storage_guards.test.cjs':'4e38dc9994bf90b3c274277fe31884af83c51d7d','tests/portable/file_custody.test.cjs':'2fd0b1cd77bfded59489df375c9985e88301c833'}
BEFORE=b'fs.mkdirSync(p,{mode:0o755});'
AFTER=b'fs.mkdirSync(p,{mode:0o700});fs.chmodSync(p,0o755);assert.equal(fs.statSync(p).mode&0o777,0o755);'
def require(ok,reason):
    if not ok: raise RuntimeError(reason)
def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def read(p):
    require(p.is_file() and not p.is_symlink() and p.stat().st_size<=2*1024*1024,'INPUT_FILE')
    return p.read_bytes()
def report(p):
    try:return json.loads(read(p))
    except (ValueError,OSError,RuntimeError):return None
def failure_summary(p):
    v=report(p)
    if not isinstance(v,dict):return {'reportReadable':False}
    rows=v.get('results')
    if not isinstance(rows,list):return {'reportReadable':False}
    # The reports contain only synthetic fixture test names and assertions.
    # Return names, and a narrow error classification, not paths or raw logs.
    return {'reportReadable':True,'passed':v.get('passed'),'failed':v.get('failed'),
        'failures':[{'name':r.get('name'),'errorType':'MISSING_EXPECTED_EXCEPTION' if str(r.get('error','')).startswith('Missing expected exception') else 'OTHER_ASSERTION'} for r in rows if isinstance(r,dict) and r.get('passed') is False]}
def active(root):
    for p in Path('/proc').iterdir():
        if not p.name.isdigit():continue
        try:
            if p.stat().st_uid!=os.getuid():continue
            cwd=os.readlink(p/'cwd')
            if cwd==str(root) or cwd.startswith(str(root)+'/'):return True
        except OSError:pass
    return False
def run():
    require(sys.platform=='linux' and os.getuid()!=0,'PRIVATE_WSL_REQUIRED')
    os.umask(0o077)
    root=Path.home()/'.academiq-p1-verification';qa=root/'qa';old=qa/'ane-0407';source=old/'source';work=qa/'ane-0410'
    require(not os.path.lexists(work),'ATTEMPT_EXISTS')
    for p in (root,qa,old,source):
        require(p.is_dir() and not p.is_symlink() and p.stat().st_uid==os.getuid() and p.stat().st_mode&0o777==0o700,'PRIVATE_DIR')
    require(not active(old),'PRIOR_PROCESS_OBSERVED')
    require(blob(read(source/RUNNER))==RUNNER_PIN,'RUNNER_PIN')
    helper=runpy.run_path(str(source/RUNNER))
    require(helper['ORIGINAL']==ORIGINAL,'ORIGINAL_PIN')
    files={}
    for p in source.rglob('*'):
        require(not p.is_symlink(),'SOURCE_LINK')
        if p.is_dir():continue
        require(len(files)<400,'SOURCE_LIMIT')
        name=p.relative_to(source).as_posix()
        require(name in helper['PINS'] or name==RUNNER or name.startswith(helper['CORE']+'/') or name.startswith(helper['WORKSPACE']+'/'),'SOURCE_SCOPE')
        files[name]=read(p)
    require(sum(map(len,files.values()))<=16*1024*1024,'SOURCE_LIMIT')
    for k in ('CORE','WORKSPACE'):
        prefix=helper[k]+'/'
        require(helper['tree_hash']({p[len(prefix):]:v for p,v in files.items() if p.startswith(prefix)})==helper[k+'_PIN'],'SOURCE_TREE')
    for p,h in helper['PINS'].items():require(blob(files.get(p,b''))==h,'SOURCE_PIN')
    b=report(old/'binding.json');v=report(old/'result.json')
    require(isinstance(b,dict) and b['revision']==REV and b['original']==ORIGINAL and b['core']==helper['CORE_PIN'] and b['workspace']==helper['WORKSPACE_PIN'] and b['pins']==helper['PINS'],'PRIOR_BINDING')
    require(isinstance(v,dict) and v['status']=='STOP' and v['revision']==REV and v['original']==ORIGINAL and v['retainedChecks']==45 and v['newChecks']==0 and v['totalChecks']==45 and v['nativeFixturePassed'] is False and len(v['suites'])==1,'PRIOR_RESULT')
    first=helper['REMAIN'][0];q=v['suites'][0]
    require(q['suite']==first and q['status']=='STOP' and q['exitCode']==1 and q['checks'] is None and report(old/(first+'.result.json'))==q,'PRIOR_SUITE')
    for ext in ('stdout','stderr'):
        p=old/(first+'.'+ext);read(p)
        require(sha(p)==q[ext+'Sha256'],'PRIOR_LOG_HASH')
    for name in helper['REMAIN'][1:]:
        require(not any(os.path.lexists(old/(name+ext)) for ext in ('.start.json','.result.json','.stdout','.stderr')),'UNEXPECTED_PRIOR_SUITE')
    node=root/'node-v22.16.0-linux-x64/bin/node'
    expected=report(root/'diagnostics/preflight-0158/preflight.json')['doctor']['nodeSha256']
    require(sha(node)==expected==b['nodeSha256'] and os.access(node,os.X_OK),'RUNTIME_PIN')
    retained=helper['recover'](qa/'ane-0406',expected)
    require(sum(r['checks'] for r in retained)==45 and retained==v['retainedSuites']==b['retained'],'RETAINED_RECEIPTS')
    prior=report(old/(first+'.stdout'));diagnosis=failure_summary(old/(first+'.stdout'))
    expected_names=helper['NAMES'][first]
    # Do not claim the umask diagnosis if the actual report does not support it.
    if not (isinstance(prior,dict) and prior.get('runtime')=='v22.16.0' and prior.get('sqlite')=='3.49.1' and prior.get('platform')=='linux' and prior.get('passed')==19 and prior.get('failed')==1 and [r.get('name') for r in prior.get('results',[])]==expected_names and all(r.get('passed') is True for r in prior['results'] if r.get('name')!='public directory rejected before file creation') and diagnosis.get('failures')==[{'name':'public directory rejected before file creation','errorType':'MISSING_EXPECTED_EXCEPTION'}]):
        return {'status':'STOP','reason':'PRIOR_FAILURE_DIFFERS','diagnosis':diagnosis,'retainedChecks':45,'newChecks':0,'nativeFixturePassed':False}
    for p,h in PATCH.items():
        require(files[p].count(BEFORE)==1,'PATCH_SCOPE')
        files[p]=files[p].replace(BEFORE,AFTER)
        require(blob(files[p])==h,'PATCH_PIN')
    require(not active(old),'PRIOR_PROCESS_OBSERVED')
    work.mkdir(mode=0o700);dest=work/'source';dest.mkdir(mode=0o700)
    for name,data in files.items():
        p=dest/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
    for n in ('h','t','fixtures'):(work/n).mkdir(mode=0o700)
    env={'PATH':str(node.parent)+':/usr/bin:/bin','HOME':str(work/'h'),'TMPDIR':str(work/'t'),'AQ_SYNTHETIC_ROOT':str(work/'fixtures'),'LANG':'C.UTF-8','TZ':'UTC'}
    runtime=json.loads(subprocess.check_output([str(node),'-p','JSON.stringify({node:process.version,sqlite:process.versions.sqlite,platform:process.platform})'],env=env,timeout=10))
    require(runtime=={'node':'v22.16.0','sqlite':'3.49.1','platform':'linux'},'RUNTIME_VERSION')
    helper['save'](work/'binding.json',{'original':ORIGINAL,'recovery':REV,'core':helper['CORE_PIN'],'workspace':helper['WORKSPACE_PIN'],'patchPins':PATCH,'nodeSha256':expected,'priorResultSha256':sha(old/'result.json'),'retained':retained,'diagnosis':diagnosis})
    results=[]
    # Independent suites own separate synthetic temporary directories; run each once
    # even if another suite reports an assertion failure, retaining individual receipts.
    for name in helper['REMAIN']:
        q=helper['suite'](node,dest,work,env,name)
        if q['status']!='PASS':q={**q,'diagnosis':failure_summary(work/(name+'.stdout'))}
        results.append(q)
    new=sum(q['checks'] or 0 for q in results)
    result={'status':'COMPLETE' if new==107 and all(q['status']=='PASS' for q in results) else 'STOP','original':ORIGINAL,'recovery':REV,'diagnosis':diagnosis,'retainedChecks':45,'newChecks':new,'totalChecks':45+new,'suites':results,'nativeFixturePassed':False}
    helper['save'](work/'result.json',result)
    return result
if __name__=='__main__':
    try:result=run()
    except Exception as e:
        reason=str(e) if isinstance(e,RuntimeError) and re.fullmatch('[A-Z_]{1,80}',str(e)) else type(e).__name__.upper()
        result={'status':'STOP','reason':reason,'nativeFixturePassed':False}
    print(json.dumps(result,separators=(',',':')),flush=True)
    sys.exit(0 if result['status']=='COMPLETE' else 1)
