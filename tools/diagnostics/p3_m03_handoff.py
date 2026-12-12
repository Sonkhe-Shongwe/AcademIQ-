"""EV-0242 focused P3 M03 runtime and sampled paired benchmark; reuse existing private WSL receipts."""
import ctypes,hashlib,json,os,re,shutil,subprocess,sys,time
from pathlib import Path
SOURCE_PARENT='0e48c23b852a99094933d5a11dee46a4f4555ce6'
PINS=json.loads(r'''{"src/portable/core/command_boundary.cjs":"5cde9a273f2e689ee1350404b359c0c14c3af408","src/portable/core/planning_allocator.cjs":"89319b08be9162c726c7fc921ace3954f4487939","src/portable/core/planning_comparison.cjs":"f668de1e234cc1f81cea4573ba980942a72ec57a","src/portable/core/planning_context.cjs":"3366eda7c1b0280e30e91dd3e2488e0a0a003285","src/portable/core/planning_inputs.cjs":"477c8e3a26c5994f76bfc70b03f50df7bc554386","src/portable/core/planning_validator.cjs":"01396cf45fed3fff7d3f170fb708c0146166395a","src/portable/core/typed_time.cjs":"e39bba4610463187cd3d4fbee1f81366441eafb2","tests/portable/planning_allocator.test.cjs":"d2c829a99b33f05a56020b82ddfd9bed80306ddf","tests/portable/planning_comparison.test.cjs":"f668f133f847cfba7718d1ea141056d211ea01c9","tests/portable/planning_context.test.cjs":"5291d619afa907ce08e14c3db8334168dfb8f8d8","tests/portable/planning_core_digest.test.cjs":"7aab75163c2bad427da8f3249d2077546aa9be64","tests/portable/planning_validator.test.cjs":"8fbada2c604edf31ac204171a1d3b2839a4c5aa0","tests/portable/planning_benchmark.test.cjs":"8c5b9233f823532b4fbfc009cf9c0d87b9ff956f"}''')
CORE=json.loads(r'''[{"id":"planning_context","expected":18,"marker":"P3_CONTEXT_CHECKS_PASSED","mask":63,"timeout":30},{"id":"planning_validator","expected":33,"marker":"P3_VALIDATOR_CHECKS_PASSED","mask":63,"timeout":30},{"id":"planning_core_digest","expected":3,"marker":"P3_CORE_DIGEST_PASSED","mask":63,"timeout":30},{"id":"planning_allocator","expected":21,"marker":"P3_ALLOCATOR_CHECKS_PASSED","mask":63,"timeout":30},{"id":"planning_comparison","expected":15,"marker":"P3_COMPARISON_CHECKS_PASSED","mask":63,"timeout":30},{"id":"planning_benchmark","expected":6,"marker":"P3_BENCHMARK_CHECKS_PASSED","mask":63,"timeout":60}]''')
TOOLS={'core.py':'62c6f2f30bb186e10bdcf05eb1fb6092163d681c','bounded.py':'f88c83ca41049bfb160d9a4a81a1fdd875b91b32','suite_receipt.py':'4a75aa3f5d7ea9d153fad550f16b29f3d6ebcf03'}
RUN='m242'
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


def benchmark_rows(rows):
    need(type(rows) is list and len(rows) in (0,6),'BENCHMARK_INVENTORY')
    expected=[(k,v) for k in (1,5,10) for v in ('FEASIBLE','OVERLOADED')]
    fields={'status','selected','comparisonStatus','steps','allocatedMinutes','shortfall','weightedAllocated','inputDigest','candidateDigest','baselineMetrics','objective','meanUs','maxUs','peakRssBytes','sampledIncrementalPrivateBytes','privateSamples'}
    for row,(k,v) in zip(rows,expected):
        need(type(row) is dict and set(row)=={'modules','variant','repeats','baseline','comparison'} and (row['modules'],row['variant'],row['repeats'])==(k,v,10),'BENCHMARK_IDENTITY')
        b,q=row['baseline'],row['comparison']
        for x in (b,q):
            need(type(x) is dict and set(x)==fields,'BENCHMARK_FIELDS')
            need(x['status'] in ('FEASIBLE','PARTIAL') and x['selected'] in ('PRIORITY_FIRST','DEADLINE_FIRST','CONTIGUOUS_FIRST','EARLIEST_SLOT'),'BENCHMARK_STATUS')
            need(all(type(x[n]) is int and x[n]>=0 for n in ('steps','allocatedMinutes','shortfall','weightedAllocated','meanUs','maxUs','peakRssBytes','privateSamples')),'BENCHMARK_NUMBERS')
            need(x['steps']<=200000 and x['meanUs']<=x['maxUs'] and x['peakRssBytes']>0,'BENCHMARK_LIMIT')
            mem=x['sampledIncrementalPrivateBytes']
            need(mem is None or type(mem) is int and mem>=0 and x['privateSamples']>=2,'BENCHMARK_MEMORY')
            need(all(type(x[n]) is str and re.fullmatch('[a-f0-9]{64}',x[n]) for n in ('inputDigest','candidateDigest')),'BENCHMARK_DIGEST')
        need(b['comparisonStatus']=='BASELINE' and q['comparisonStatus']=='COMPLETE' and b['inputDigest']==q['inputDigest'] and q['weightedAllocated']>=b['weightedAllocated'],'BENCHMARK_COMPARISON')
        demand=(70 if v=='FEASIBLE' else 120)*k
        need(all(x['allocatedMinutes']+x['shortfall']==demand for x in (b,q)),'BENCHMARK_DEMAND')
        need((q['status']=='FEASIBLE' and q['shortfall']==0) if v=='FEASIBLE' else (q['status']=='PARTIAL' and q['shortfall']>=20*k),'BENCHMARK_EXPECTATION')
        # Only fixed scalar objective fields can leave private logs.
        objective_fields={'full','allocatedMinutes','weightedAllocated','weightedCompleted','deadlineShortfall','shortfall','disruptionMs','preferredMs'}
        need(b['baselineMetrics'] is None and b['objective'] is None,'BENCHMARK_BASELINE')
        for m in (q['baselineMetrics'],q['objective']):
            need(type(m) is dict and set(m)==objective_fields and all(type(y) is int and y>=0 for y in m.values()),'BENCHMARK_OBJECTIVE')
    return rows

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
        status='COMPLETE';deadline=time.monotonic()+180;benchmarks=[]
        for i,s in enumerate(specs):
            phase='CORE'
            if deadline-time.monotonic()<s['timeout']+2:status='BUDGET_CHECKPOINT';break
            recheck();fixture=work/('f'+str(i));fixture.mkdir(mode=0o700)
            sid=s['id']
            argv=[str(node),str(source/'tests/portable'/(sid+'.test.cjs'))]
            r,new=suite(attempts,s,binding,argv,source,env(fixture),parse_report)
            need(new,'ATTEMPT_EXISTS');recheck();rows.append(public_row(s,r))
            if sid=='planning_benchmark' and r['proof']['status']=='PASS':
                lines=raw(attempts/sid/'stdout.log').decode('utf-8').splitlines()
                benchmarks=benchmark_rows([json.loads(line[6:]) for line in lines if line.startswith('BENCH ')])
                need(len(benchmarks)==6,'BENCHMARK_INVENTORY')
            if r['proof']['status']!='PASS':
                status='COUNT_REVIEW_REQUIRED' if r['proof']['status']=='COUNT_REVIEW' else 'SUITE_STOP';break
        passed=sum(x['passed'] for x in rows if x['status']=='PASS')
        result={'status':status,'revision':revision,'sourceParent':SOURCE_PARENT,'mode':mode,'sourcePins':len(PINS),'selfTests':1,'launched':len(rows),'passed':passed,'remainingChecks':count(specs)-passed,'rows':rows,'benchmarks':benchmarks}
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
    pin=blob(raw(script));r=git('rev-parse',revision+':tools/diagnostics/p3_m03_handoff.py');need(r.returncode==0 and r.stdout.decode().strip()==pin,'BRIDGE_PIN')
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
            need(total==result['passed'] and result['remainingChecks']==count(specs)-total,'RESULT_COUNTS')
            need(result['status']!='COMPLETE' or len(rows)==len(specs) and total==count(specs),'RESULT_COMPLETE')
            bench=benchmark_rows(result['benchmarks'])
            need(len(bench)==(6 if any(x['suite']=='planning_benchmark' and x['status']=='PASS' for x in rows) else 0),'BENCHMARK_RESULT')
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
