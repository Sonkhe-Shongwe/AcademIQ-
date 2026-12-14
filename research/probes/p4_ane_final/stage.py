"""One source-only staging transaction; never launches or compiles a target."""
import hashlib, json, os, re, shutil, subprocess, sys
from pathlib import Path

BASE = '80fed3c8d6a74786020bcde80b71eae8c9566f38'
PREP = '6989f65c1760e799d8f93099a7b8577db841cfbd3ee4fb5b80bb04ee7157645b'
DIR = 'research/probes/p4_ane_full_platform/'
SCOPE = ('src/portable/core','src/portable/workspace','docs/implementation/A5_REQUEST_SCHEMAS.json',DIR.rstrip('/'),'research/probes/p4_ane_auto/driver.cjs','research/probes/p4_ane_startup_recovery/readiness.cjs','research/probes/p4_ane_tray_recovery/admission.cjs','research/probes/p4_ane_auto_recovery/environment.cjs')
NAMES = {'host':'node.exe','observer':'AcademIQ.Observer.exe','custody':'v16_custody_worker.exe','journal':'ane_journal_worker.exe','presenter':'AcademIQ.ANE.exe'}
RECEIPTS = ('source.pins.json','graph.receipt.json','regression.receipt.json','observer-build.receipt.json','rust-build.receipt.json','post-review/graph.receipt.json')
EXPECTED = {'host':'ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c','observer':'1d3e30e1ff7de1a0af54debbb8765751861ac07999e29dc1e6955f46d08a840c','custody':'314b8b222f0ca1bd2a09ee3bdc8d2a1fce4dbd8f4ac760e077f1a98b3d224575','journal':'be5d3acae957153fb2a253d0059ba304c4bdd55dd6e10f2ecdea9811756592b3','presenter':'9178acd78ee8faff6044975fbcbc5791b07698a8d6a3acb6451321ddcc40b7e8'}
CHANGED = {DIR+'target_entry.cjs',DIR+'launch_observed.ps1'}
ADDED = {DIR+'bounded_digest.cjs',DIR+'bounded_digest.test.cjs'}

def need(ok,code):
    if not ok: raise RuntimeError(code)

def plain(p):
    for q in (p,*p.parents):
        s=q.lstat();need(not q.is_symlink() and not getattr(s,'st_file_attributes',0)&0x400,'REPARSE_PATH')

def file(p):
    plain(p);need(p.is_file() and p.stat().st_size<=128*1024*1024,'FILE_SCOPE');return p

def read(p): return file(p).read_bytes()
def sha(b): return hashlib.sha256(b).hexdigest()
def hash_file(p):
    with file(p).open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
def blob(b): return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def write(p,b):
    p.parent.mkdir(parents=True,exist_ok=True);plain(p.parent)
    with p.open('xb') as f: f.write(b);f.flush();os.fsync(f.fileno())
def save(p,v): write(p,json.dumps(v,sort_keys=True).encode())
def copy_pin(src,dst,pin):
    need(hash_file(src)==pin,'RETAINED_PIN');dst.parent.mkdir(parents=True,exist_ok=True);plain(dst.parent)
    with src.open('rb') as a,dst.open('xb') as b: shutil.copyfileobj(a,b,65536);b.flush();os.fsync(b.fileno())
    need(hash_file(dst)==pin and hash_file(src)==pin,'COPY_PIN')
def git(root,*args): return subprocess.check_output(['git','-C',str(root),*args],stderr=subprocess.PIPE,timeout=60)
def inventory(root,rev):
    out={}
    for row in git(root,'ls-tree','-r','-z',rev,'--',*SCOPE).split(b'\0'):
        if not row: continue
        m=re.fullmatch(rb'100644 blob ([a-f0-9]{40})\t([A-Za-z0-9_./-]+)',row);need(m is not None,'SOURCE_ENTRY')
        p=m[2].decode();need(not p.startswith('/') and all(x not in ('','.','..') for x in p.split('/')) and p not in out,'SOURCE_PATH');out[p]=m[1].decode()
    return out

def delta(old,new):
    need(set(new)-set(old)==ADDED and not set(old)-set(new) and {p for p in old if old[p]!=new[p]}==CHANGED,'SOURCE_DELTA')

def validate_outer(o,claim,entry):
    expected={'status':'STOP','reason':'RESOURCE_OR_JOB','failureStage':'HOST_OBSERVE','hostExitObserved':True,'hostExitCode':1,'forced':True,'assignedBeforeResume':True,'limitedToken':True,'totalProcesses':2,'activeProcesses':0,'limitTerminations':0,'samples':4,'jobPeakBytes':212049920,'externalPeakBytes':141574144,'minimumReserveBytes':731291648}
    need(all(type(o.get(k)) is type(v) and o[k]==v for k,v in expected.items()),'OLD_STOP')
    n=o.get('nonce','');need(re.fullmatch('[a-f0-9]{32}',n) and claim.get('nonce')==n and claim.get('hashes')==EXPECTED and re.fullmatch(n+r' [0-9]+',entry),'OLD_NONCE')

def main(root,rev,work):
    import ctypes
    need(sys.platform=='win32' and sys.maxsize>2**32 and ctypes.windll.shell32.IsUserAnAdmin(),'WINDOWS_ADMIN')
    need(re.fullmatch('[a-f0-9]{40}',rev) and Path(git(root,'rev-parse','--show-toplevel').decode().strip()).resolve()==root,'REVISION_ROOT')
    need(git(root,'remote','get-url','origin').decode().strip() in ('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git'),'REPOSITORY')
    git(root,'merge-base','--is-ancestor',rev,'origin/main')
    need(work==root/'.academiq-local/p4-ane-final/.academiq-local/p4-ane-0434','RECOVERY_SCOPE');plain(work);need(not any(work.iterdir()),'ATTEMPT_EXISTS_NO_REPLAY')
    old=root/'.academiq-local/p4-ane-0434';ot=old/'windows-attempt';plain(ot)
    pbytes=read(old/'prepared.json');need(sha(pbytes)==PREP,'PREPARED_PIN');p=json.loads(pbytes)
    need(p['status']=='PREPARED' and p['revision']==BASE and p['hashes']==EXPECTED and all(p[k] is True for k in ('offlineBuildVerified','affectedRegressionPassed','rightsAndCacheVerified')),'PREPARED_BINDING')
    need(set(p['receiptHashes'])==set(RECEIPTS),'RECEIPT_SCOPE')
    retained={n:read(old/n) for n in RECEIPTS};need(all(sha(b)==p['receiptHashes'][n] for n,b in retained.items()),'RECEIPT_PIN')
    validate_outer(json.loads(read(ot/'outer.receipt.json')),json.loads(read(ot/'target.claim.json')),read(ot/'outer.entry').decode('ascii'))
    need(not os.path.lexists(old/'public.receipt.json') and (ot/'stop.request').is_file(),'OLD_STOP_CUSTODY')
    oldpins=inventory(root,BASE);pins=inventory(root,rev);delta(oldpins,pins)
    previous=json.loads(retained['source.pins.json']);need(previous['target']==oldpins,'OLD_SOURCE_PINS')
    need({q.relative_to(ot/'source').as_posix() for q in (ot/'source').rglob('*') if q.is_file()}==set(oldpins),'OLD_SOURCE_INVENTORY')
    for n,h in oldpins.items():need(blob(read(ot/'source'/n))==h,'OLD_SOURCE_PIN')
    for k,n in NAMES.items():need(hash_file(ot/n)==EXPECTED[k],'OLD_BINARY_PIN')
    dest=work/'windows-attempt';dest.mkdir();(dest/'tmp').mkdir();src=dest/'source';src.mkdir()
    for n,h in pins.items():
        data=git(root,'cat-file','blob',h) if n in CHANGED|ADDED else read(ot/'source'/n)
        need(blob(data)==h,'SOURCE_PIN');write(src/n,data)
    for k,n in NAMES.items():copy_pin(ot/n,dest/n,EXPECTED[k])
    for n,b in retained.items():
        if n!='source.pins.json':write(work/n,b)
    save(work/'source.pins.json',{'target':pins,'build':previous['build']})
    save(work/'retained.binding.json',{'revision':BASE,'preparedSha256':PREP,'historicalTarget':'RESOURCE_OR_JOB','retainedReceiptHashes':p['receiptHashes'],'outerReceiptSha256':hash_file(ot/'outer.receipt.json')})
    need(hash_file(old/'prepared.json')==PREP and all(hash_file(old/n)==p['receiptHashes'][n] for n in RECEIPTS),'OLD_EVIDENCE_CHANGED')
    p.update(revision=rev,retainedPreparedSha256=PREP,receiptHashes={n:hash_file(work/n) for n in RECEIPTS})
    save(work/'prepared.json',p)
    return {'status':'PREPARED','revision':rev,'retainedRegressionChecks':68,'reusedBinaries':5,'sourcePins':len(pins),'preparedSha256':hash_file(work/'prepared.json')}

if __name__=='__main__':
    try:
        need(len(sys.argv)==4,'ARGUMENTS');print(json.dumps(main(Path(sys.argv[1]).resolve(),sys.argv[2],Path(sys.argv[3])),sort_keys=True))
    except Exception as e:
        print(json.dumps({'status':'STOP','reason':str(e) if isinstance(e,RuntimeError) and re.fullmatch('[A-Z_]{1,64}',str(e)) else type(e).__name__.upper()}));sys.exit(1)
