"""ADR-034: one-use Windows synthetic TG04 benchmark; no install or app launch."""
import ctypes as C
from ctypes import wintypes as W
import hashlib, json, os, pathlib, queue, re, shutil, subprocess, sys, threading, time, traceback
PINS=json.loads(r'''{"src/portable/core/command_boundary.cjs":"5cde9a273f2e689ee1350404b359c0c14c3af408","src/portable/core/planning_allocator.cjs":"9ddc4612836bf589634837b9efba4e358d43eaae","src/portable/core/planning_comparison.cjs":"80a1995049abd059add651c55bd98fa8cb9da880","src/portable/core/planning_context.cjs":"1f915b8c672662645ecf612668b61fcedaf0313c","src/portable/core/planning_inputs.cjs":"477c8e3a26c5994f76bfc70b03f50df7bc554386","src/portable/core/planning_validator.cjs":"95020e0dc18015b8a10664a1bd269c8830c76383","src/portable/core/typed_time.cjs":"e39bba4610463187cd3d4fbee1f81366441eafb2","tests/portable/planning_benchmark.test.cjs":"8c5b9233f823532b4fbfc009cf9c0d87b9ff956f","tests/portable/planning_benchmark_windows_worker.cjs":"78d7c02acf8eb2ee0d6f8293a4454542b8bb9a31"}''')
PARENT='00eb52b22b89547eeab648837720d55c7aaadcb2'
PRIOR_PARENT='284d8174a5b88506e3d3b2fa1e1bd490e0b6cf08'
REPO='Sonkhe-Shongwe/AcademIQ-'
RUN='w265'
WORKER='tests/portable/planning_benchmark_windows_worker.cjs'
RUNNER='tools/diagnostics/p3_tg04_windows_resume.py'
RESERVE=500_000_000
HEADROOM=500_000_000
# Published Windows x64 executable hashes from exact upstream release posts.
# Exact-version upstream LICENSE blobs, reviewed for internal use only.
RELEASES={
 'ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c':{'version':'v24.22.0','licenceBlob':'9cc3315dd388a004c225620b30c5806bba3151d5','releaseBlob':'5937586f6c057d041a3d12c974a36f5127a97798'},
 'c5ff4c736112dd483c750fd4149d30c8a116db1a49b8b3ec88be4b65e6c86c19':{'version':'v22.16.0','licenceBlob':'966aeac83d37bb5d9bc31200b24f770aeb119d6a','releaseBlob':'cccd47f67da7d586ed313145c615c51733fd6d95'}}

class Stop(Exception): pass
def need(ok,code):
    if not ok: raise Stop(code)
def sha(b): return hashlib.sha256(b).hexdigest()
def blob(b): return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def call(args,root,timeout=15,env=None):
    return subprocess.check_output(args,cwd=root,timeout=timeout,stderr=subprocess.PIPE,env=env)
def git(root,*args): return call(['git',*args],root)
def save(path,obj):
    with path.open('x',encoding='utf-8') as out:
        json.dump(obj,out,sort_keys=True);out.write('\n');out.flush();os.fsync(out.fileno())

class MEMORY(C.Structure):
    _fields_=[('length',W.DWORD),('load',W.DWORD)]+[(k,C.c_ulonglong) for k in ('totalPhys','availPhys','totalPage','availPage','totalVirtual','availVirtual','availExtendedVirtual')]
class COUNTERS(C.Structure):
    _fields_=[('cb',W.DWORD),('PageFaultCount',W.DWORD)]+[(k,C.c_size_t) for k in ('PeakWorkingSetSize','WorkingSetSize','QuotaPeakPagedPoolUsage','QuotaPagedPoolUsage','QuotaPeakNonPagedPoolUsage','QuotaNonPagedPoolUsage','PagefileUsage','PeakPagefileUsage','PrivateUsage')]
def memory():
    a=MEMORY();a.length=C.sizeof(a)
    need(C.windll.kernel32.GlobalMemoryStatusEx(C.byref(a))!=0,'MEMORY_QUERY')
    return int(a.availPhys),int(a.totalPhys)
def private(handle):
    a=COUNTERS();a.cb=C.sizeof(a)
    fn=C.windll.psapi.GetProcessMemoryInfo
    fn.argtypes=[W.HANDLE,C.POINTER(COUNTERS),W.DWORD];fn.restype=W.BOOL
    need(fn(W.HANDLE(int(handle)),C.byref(a),a.cb)!=0,'PRIVATE_BYTES_QUERY')
    return int(a.PrivateUsage)
def assess(k,v,b,q):
    need(b['inputDigest']==q['inputDigest'] and q['comparisonStatus']=='COMPLETE','PAIR_DIGEST_OR_STATUS')
    for key in ('allocatedMinutes','weightedAllocated','shortfall'):
        need(q['baselineMetrics'][key]==b[key],'BASELINE_MISMATCH')
    need(q['weightedAllocated']>=b['weightedAllocated'],'QUALITY_REGRESSION')
    for row in (b,q):
        need(re.fullmatch('[a-f0-9]{64}',row['inputDigest']) and re.fullmatch('[a-f0-9]{64}',row['candidateDigest']),'DIGEST_FORMAT')
        need(row['allocatedMinutes']+row['shortfall']==(70 if v=='FEASIBLE' else 120)*k,'ACCOUNTING')
        need(row['privateSamples']>=2 and row['sampledIncrementalPrivateBytes']>=0 and row['minimumAvailableBytes']>=RESERVE,'MEASUREMENT')
    if v=='FEASIBLE': need(q['status']=='FEASIBLE' and q['allocatedMinutes']==70*k and q['shortfall']==0,'FEASIBLE_MISMATCH')
    else: need(q['status']=='PARTIAL' and q['shortfall']>=20*k,'OVERLOAD_MISMATCH')

def measure(node,src,env,work,k,v,m):
    available,_=memory();need(available>=RESERVE+HEADROOM,'HEADROOM_BEFORE_CHILD')
    tag=f'{k}-{v}-{m}'
    with (work/(tag+'.stderr.log')).open('xb') as err:
        p=subprocess.Popen([str(node),str(src/WORKER),str(k),v,m],cwd=src,env=env,
                           stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=err,text=True,encoding='utf-8')
        messages=queue.Queue()
        def read():
            try:
                for line in p.stdout: messages.put(line)
            finally: messages.put(None)
        threading.Thread(target=read,daemon=True).start()
        start=time.monotonic();deadline=start+15;initial=None;peak=None;samples=0;minimum=available
        try:
            while time.monotonic()<deadline:
                free,_=memory();minimum=min(minimum,free);need(free>=RESERVE,'RESERVE_LOW')
                if initial is not None:
                    x=private(p._handle);peak=max(peak,x);samples+=1
                    need(peak-initial<HEADROOM,'SPECIALIST_CAP')
                try: line=messages.get(timeout=0.002)
                except queue.Empty: continue
                need(line is not None,'CHILD_EARLY_EXIT')
                need(len(line)<=65536,'CHILD_REPORT_LIMIT');msg=json.loads(line)
                if msg=={'kind':'READY'} and initial is None:
                    initial=peak=private(p._handle);samples=1
                    p.stdin.write('GO\n');p.stdin.flush()
                elif msg.get('kind')=='DONE' and initial is not None:
                    x=private(p._handle);peak=max(peak,x);samples+=1
                    free,_=memory();minimum=min(minimum,free)
                    need(free>=RESERVE and peak-initial<HEADROOM,'FINAL_RESOURCE_LIMIT')
                    report={**msg['row'],'meanUs':msg['meanUs'],'maxUs':msg['maxUs'],'readyPrivateBytes':initial,
                            'sampledPeakPrivateBytes':peak,'sampledIncrementalPrivateBytes':peak-initial,
                            'privateSamples':samples,'minimumAvailableBytes':minimum}
                    p.stdin.write('ACK\n');p.stdin.flush();p.stdin.close()
                    need(p.wait(timeout=3)==0,'CHILD_EXIT')
                    report['wallMs']=round((time.monotonic()-start)*1000)
                    return report
                else: raise Stop('CHILD_PROTOCOL')
            raise Stop('CHILD_TIMEOUT')
        finally:
            if p.poll() is None: p.kill();p.wait(timeout=5)
            if p.stdin and not p.stdin.closed: p.stdin.close()
            p.stdout.close()

def main():
    need(sys.platform=='win32','WINDOWS_REQUIRED')
    need(C.windll.shell32.IsUserAnAdmin()!=0,'ADMIN_REQUIRED')
    need(len(sys.argv)==2 and re.fullmatch('[a-f0-9]{40}',sys.argv[1]),'REVISION_REQUIRED')
    rev=sys.argv[1];root=pathlib.Path.cwd().resolve()
    need(pathlib.Path(git(root,'rev-parse','--show-toplevel').decode().strip()).resolve()==root,'PRIMARY_CLONE_REQUIRED')
    remote=git(root,'remote','get-url','origin').decode().strip()
    need(remote in ('https://github.com/'+REPO+'.git','https://github.com/'+REPO,'git@github.com:'+REPO+'.git'),'REPOSITORY_IDENTITY')
    need(git(root,'rev-parse',rev+'^').decode().strip()==PARENT,'SOURCE_PARENT')
    need(subprocess.run(['git','merge-base','--is-ancestor',rev,'origin/main'],cwd=root,timeout=10,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0,'REVISION_NOT_PUBLISHED')
    need(pathlib.Path(__file__).read_bytes()==git(root,'show',rev+':'+RUNNER),'RUNNER_PIN')
    prior=root/'.academiq-local'/'diagnostics'/'w264'
    expected={'attempt':'w264','elevated':True,'expected':6,'passed':0,'reason':'NODE_LICENCE_MISSING','revision':PARENT,'rows':[],'sessionMode':'concurrent ambient session; no settings changed','sourceParent':PRIOR_PARENT,'sourcePins':len(PINS),'status':'STOP'}
    need(json.loads((prior/'result.json').read_text(encoding='utf-8'))==expected,'PRIOR_STOP_MISMATCH')
    need(json.loads((prior/'started.json').read_text(encoding='utf-8'))=={'revision':PARENT,'pins':PINS,'parent':PRIOR_PARENT},'PRIOR_BINDING_MISMATCH')
    need(not list(prior.glob('pair-*.json')) and not list(prior.glob('*.stderr.log')),'PRIOR_WORKLOAD_EXISTS')
    for rel,h in PINS.items():
        need(blob((prior/'source'/rel).read_bytes())==h,'PRIOR_SOURCE_PIN')
    work=root/'.academiq-local'/'diagnostics'/RUN
    need(not work.exists(),'ATTEMPT_EXISTS')
    need(subprocess.run(['git','check-ignore','-q',str(work.relative_to(root))],cwd=root,timeout=10).returncode==0,'LOCAL_IGNORE')
    work.mkdir(parents=True,exist_ok=False);src=work/'source';src.mkdir()
    result={'status':'STOP','revision':rev,'sourceParent':PARENT,'attempt':RUN,'sourcePins':len(PINS),'passed':0,'expected':6,'rows':[],'elevated':True,'sessionMode':'concurrent ambient session; no settings changed'}
    try:
        save(work/'started.json',{'revision':rev,'pins':PINS,'parent':PARENT})
        for rel,h in PINS.items():
            data=git(root,'show',rev+':'+rel);need(blob(data)==h,'SOURCE_PIN')
            dest=src/rel;dest.parent.mkdir(parents=True,exist_ok=True)
            with dest.open('xb') as out: out.write(data)
        env=dict(os.environ)
        for key in list(env):
            if key.upper() in ('NODE_OPTIONS','NODE_PATH','NODE_EXTRA_CA_CERTS'): del env[key]
        found=shutil.which('node.exe');need(found is not None,'EXISTING_WINDOWS_NODE_NOT_FOUND')
        node=pathlib.Path(found).resolve();need(node.is_file() and node.suffix.lower()=='.exe','NODE_PATH')
        node_hash=sha(node.read_bytes());release=RELEASES.get(node_hash)
        result['nodeSha256']=node_hash
        need(release is not None,'NODE_BINARY_NOT_MATCHED_TO_UPSTREAM')
        result['licenceEvidence']={'method':'exact upstream Windows x64 binary checksum and version-tagged LICENSE','licenceBlob':release['licenceBlob'],'releaseBlob':release['releaseBlob'],'version':release['version']}
        result['retainedPriorStop']='w264'
        available,total=memory();need(available>=RESERVE+HEADROOM,'HEADROOM_PREFLIGHT')
        info=json.loads(call([str(node),'-p','JSON.stringify({version:process.version,platform:process.platform,arch:process.arch})'],src,env=env))
        need(info.get('version')==release['version'] and info.get('platform')=='win32' and info.get('arch')=='x64','NODE_RUNTIME_UNAPPROVED')
        result.update(runtime=info,nodeSha256=node_hash,pythonVersion='.'.join(map(str,sys.version_info[:3])),initialAvailableBytes=available,totalPhysicalBytes=total,logicalProcessors=os.cpu_count())
        need(private(-1)>0,'SAMPLER_SELFTEST');result['selfTests']=1
        overall=time.monotonic()+180
        for k in (1,5,10):
            for v in ('FEASIBLE','OVERLOADED'):
                need(time.monotonic()<overall,'BATCH_DEADLINE')
                b=measure(node,src,env,work,k,v,'BASELINE')
                q=measure(node,src,env,work,k,v,'COMPARISON')
                assess(k,v,b,q)
                row={'modules':k,'variant':v,'repeats':10,'baseline':b,'comparison':q}
                save(work/f'pair-{k}-{v}.json',row);result['rows'].append(row);result['passed']+=1
                print('PASS paired workload',k,v,flush=True)
        result['status']='COMPLETE'
    except Stop as e: result['reason']=str(e)
    except Exception:
        result['reason']='UNEXPECTED_DIAGNOSTIC';(work/'traceback.log').write_text(traceback.format_exc(),encoding='utf-8')
    finally:
        save(work/'result.json',result);print(json.dumps(result,sort_keys=True),flush=True)
    return 0 if result['status']=='COMPLETE' else 1
if __name__=='__main__':
    try: sys.exit(main())
    except Stop as e: print(json.dumps({'status':'STOP','reason':str(e)}));sys.exit(1)
