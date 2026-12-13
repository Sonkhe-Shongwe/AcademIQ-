"""EV-0407 recover EV-0406 verified receipts and run only unexecuted suites; no Windows effects."""
import hashlib,json,os,re,signal,stat,subprocess,sys,zipfile
from pathlib import Path,PurePosixPath
CORE='src/portable/core'
CORE_PIN='3a417bde542377ffc577f6f5f56755eb7c26e566'
WORKSPACE='src/portable/workspace'
WORKSPACE_PIN='ac2ef22939f502127332649acca396daa3ed0d7e'
SCHEMA='docs/implementation/A5_REQUEST_SCHEMAS.json'
SCHEMA_PIN='7c2415a2995aa83f135e1a0078a704dffd41d91b'
DIR='research/probes/p4_v16_platform_recovery'
RUNNER=DIR+'/run.py'
PINS={"docs/implementation/A5_REQUEST_SCHEMAS.json":"7c2415a2995aa83f135e1a0078a704dffd41d91b","src/native/p0_store/src/ane_journal_schema.sql":"336d469e15ea2edeb5b6a2d9b214e2dedfe19ae2","tests/portable/ane_platform_workspace_http.test.cjs":"5bce3b96cba05fe51457533139563d29d075b1e1","tests/portable/ane_typed_workspace_http.test.cjs":"ec4c039b9a09787b463140c5bd58766a64100f74","tests/portable/ane_presentation_workspace_http.test.cjs":"431416b3b59cec4c98cd2ab119b91d26d962d0f8","tests/portable/ane_workspace_http.test.cjs":"5ecac26708186619f8017174ffcbbe2e48f8e23f","tests/portable/custom_delivery_http.test.cjs":"b58ae8d24d41751ff235dce96c1087002c44bdcd","tests/portable/custom_windows_http.test.cjs":"c4c7a59a6ae788ba7e7409a074392f8317b07c53","tests/portable/custom_reusable_http.test.cjs":"439b46f7ac90164313f726c240191af1220c0c48","tests/portable/session_reminder_activation.test.cjs":"07e2fd357e9231dd80c5674123d8e0265a95537c","tests/portable/session_reminder_custody.test.cjs":"d46dea1b755249badf1990d99ce596b4e519d4f8","tests/portable/storage_guards.test.cjs":"3b5bb53547e00f908b4625644f0ec59fdfe9084d","tests/portable/file_custody.test.cjs":"de0a2ab9cd20580e45bac0da9fcda72e2f036a9c","tests/portable/private_backup.test.cjs":"85df571e1f59e6f3f7483b468c9f69bd08be286d","tests/portable/restore_staging.test.cjs":"19deeef937675f0d7d500e853e10a4201fb47a1d","tests/portable/academic_activation.test.cjs":"682b620aff50363c8f0a1d379aeeec7b86fbcd42","tests/portable/reminder_workspace_fixture.cjs":"7af2a07e95cc3330e5aa5899193cf68df67d5c53","tests/portable/custom_windows_fixture.cjs":"39cd5cab9d0268fe1bad3aee018f313927679330","tests/portable/ane_owned_journal_worker.fixture.cjs":"44b7977b410eab691687489e8295edd5fc7802b9"}
def require(ok, code):
    if not ok:
        raise RuntimeError(code)


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()


def git_hash(kind, data):
    return hashlib.sha1(kind.encode()+b' '+str(len(data)).encode()+b'\0'+data).hexdigest()


def tree_hash(files):
    dirs, entries = {}, []
    for name, data in files.items():
        first, sep, rest = name.partition('/')
        if sep:
            dirs.setdefault(first,{})[rest]=data
        else:
            entries.append((first,'100644',git_hash('blob',data)))
    entries.extend((name,'40000',tree_hash(children)) for name,children in dirs.items())
    raw=b''.join(mode.encode()+b' '+name.encode()+b'\0'+bytes.fromhex(sha) for name,mode,sha in sorted(entries,key=lambda e:(e[0]+('/' if e[1]=='40000' else '')).encode()))
    return git_hash('tree',raw)



def verify(archive):
    require(archive.is_file() and archive.stat().st_size<=8*1024*1024,'ARCHIVE_LIMIT')
    files={}
    with zipfile.ZipFile(archive) as z:
        info=z.infolist()
        require(len(info)<=400 and sum(i.file_size for i in info)<=16*1024*1024,'ARCHIVE_LIMIT')
        for item in info:
            if item.is_dir():continue
            n=item.filename;p=PurePosixPath(n)
            require(not p.is_absolute() and '..' not in p.parts and '\\' not in n and p.as_posix()==n and not stat.S_ISLNK(item.external_attr>>16) and n not in files,'ARCHIVE_PATH')
            require(n in PINS or n==RUNNER or n.startswith(CORE+'/') or n.startswith(WORKSPACE+'/'),'ARCHIVE_SCOPE')
            files[n]=z.read(item)
    require(tree_hash({p[len(CORE)+1:]:b for p,b in files.items() if p.startswith(CORE+'/')})==CORE_PIN,'CORE_PIN')
    require(tree_hash({p[len(WORKSPACE)+1:]:b for p,b in files.items() if p.startswith(WORKSPACE+'/')})==WORKSPACE_PIN,'WORKSPACE_PIN')
    for p,h in PINS.items():require(git_hash('blob',files.get(p,b''))==h,'SOURCE_PIN')
    require(files.get(RUNNER)==Path(__file__).read_bytes(),'RUNNER_PIN')
    return files

def private(p):
    require(p.is_dir() and not p.is_symlink() and p.stat().st_uid==os.getuid() and p.stat().st_mode&0o777==0o700,'PRIVATE_DIR')

def save(p,data):
    with p.open('x') as f:
        f.write(json.dumps(data,indent=2)+'\n');f.flush();os.fsync(f.fileno())

ORIGINAL='0f79e1e51a0ecd1fd7f4554738c311ed29671e1c'
NAMES={"session_reminder_custody.test.cjs":["exact v15 migration prefix and direct upgrade rejection","sealed v16 upgrade preserves every existing row, custody and original bytes","sealed v16 restore stage is exact and rejects legacy profile","wrong prior digest, duplicate operation and wrong profile fail closed","adversarial v15 SESSION history cannot be legitimized by upgrade","resealed altered prior-row lineage fails upgrade receipt validation","interruption before complete marker leaves prior intact and never resumes by replay","working copy replays old receipt, admits SESSION and preserves uncertain operation","actual v16 retirement, backup and restore preserve history and unknown registration","resealed invalid retirement lineage and tampered file fail closed"],"storage_guards.test.cjs":["valid private directory opens and restarts","relative database path refused","noncanonical path refused","public directory rejected before file creation","symlinked directory rejected","symlink ancestor rejected even when immediate directory private","database symlink refused without touching target","dangling database symlink refused without creating target","hard-linked database refused","group-writable database refused","dangling WAL symlink refused before database creation","SHM symlink refused","rollback journal symlink refused","added column rejected despite unchanged migration ledger","missing index rejected despite valid ledger","unexpected trigger rejected","unexpected table rejected","drifted v1 fails before migration or backup","valid v1 migration preserves private backup and records","competing writer blocks migration without partial upgrade; retry after release succeeds"],"file_custody.test.cjs":["prepare persists scoped intent and private staged bytes","wrong workspace rejected before directory creation","reject unsafe operation ID and wrong expected digest","empty and oversized inputs rejected before writes","same prepared operation replay is idempotent and mismatch refused","restart promotes verified staged object and records one attempt","completed replay does not repeat promotion","same bytes deduplicated while keeping separate receipts","corrupt stage becomes UNKNOWN and is retained","tampered manifest becomes UNKNOWN with stage preserved","missing staged input is not inferred successful from existing blob","unregistered stage is reported and not overwritten","destination conflict retained without overwrite","destination symlink not followed or overwritten","abrupt exit after link reconciles exact two-name inode","issued receipt with missing destination retries only after observation","issued receipt after promotion and stage cleanup reconciles without repeat","completed blob tampering detected on prepare replay","unknown state terminal and no arbitrary transition","private root rejects shared mode and symlink","recovery scans prepared rows and preserves unknowns and orphans","custody-only writes do not alter workspace version or domain receipts"],"private_backup.test.cjs":["consistent backup with deduplicated blob and pending stage","read-only validation checks exact same digest","backup database contains durable receipts and pending intent","all bundle files and directory are private","existing backup ID cannot overwrite prior verified bundle","wrong workspace validation refused","missing completion marker never accepted","tampered completion marker refused","tampered blob refused","missing pending stage refused","tampered custody manifest refused","forged manifest plus marker cannot omit referenced file","forged manifest plus marker cannot add path traversal","unexpected file refused","symlink file rejected without reading target","schema drift rejected even if outer digest updated","orphan source blocks backup without deletion","missing live blob blocks backup without changing receipt","issued state blocks completion without mutating operation","abrupt process exit before completion marker leaves unaccepted bundle","unknown custody blocks completion and remains untouched","snapshot lease prevents reentrant workspace transaction"],"restore_staging.test.cjs":["verified bundle reconstructs separate DB and custody directories","restored DB retains prepared and reconciled states","second generation independently verified and differs","existing generation never overwritten","wrong workspace and unsafe generation refused","same or nested backup and restore roots refused","incomplete backup rejected before generation creation","tampered restored blob fails validation","unexpected restored custody file rejected","symlinked restored directory rejected","actual interruption before restore ready marker leaves unselectable generation","no selection without explicit confirmation","initial selection uses verified generation and durable commit","wrong target digest and stale prior rejected","actual crash before journal rename preserves prior selection","changed pending intent cannot be replayed with a different generation","actual crash after journal rename selects complete new generation","same committed operation replay does not append duplicate","corrupt selected generation fails closed without silently selecting old","journal gap fails closed","original live data and backup bytes remain unchanged"],"academic_activation.test.cjs":["empty controller and explicit confirmation required","second process and second controller cannot acquire active lease","initial writable copy preserves sealed data and suppresses restored reminder","restored document bytes and revision identity remain intact","real writable command and same-epoch replay return durable receipt","explicit review advances generation, never native delivery","current activation replay leaves live mutations unchanged","reentrant activation refused during admitted transaction","restart reopens actual writable state and exact receipt","stale selection and wrong digest leave current untouched","child exit before journal rename reopens complete old writable epoch","child exit after journal rename reopens complete new writable epoch","old writable state backed up and old sealed generations unchanged","old epoch rejected even for historical receipt and stale reads","restored archived task history survives and explicit module restore does not schedule","restore older snapshot advances high water rather than reusing generations","current epoch remains writable and original source never changed","missing current active binding fails closed without fallback","current active corrupted blob blocks reopen without altering sealed backup","all historical backups and source databases retain verified custody","active database missing its activation receipt is not admitted","old-only reminder survives in external high water when absent from intermediate epoch"]}
PRIOR=[('ane_platform_workspace_http.test.cjs',4),('ane_typed_workspace_http.test.cjs',3),('ane_presentation_workspace_http.test.cjs',3),('ane_workspace_http.test.cjs',4),('custom_delivery_http.test.cjs',4),('custom_windows_http.test.cjs',5),('custom_reusable_http.test.cjs',3),('session_reminder_activation.test.cjs',9),('session_reminder_custody.test.cjs',1)]
REMAIN=['storage_guards.test.cjs','file_custody.test.cjs','private_backup.test.cjs','restore_staging.test.cjs','academic_activation.test.cjs']

def counts(text):
    out={}
    for k in ('tests','pass','fail','cancelled','skipped','todo'):
        m=re.findall(r'^# '+k+r' (\d+)$',text,re.M)
        out[k]=int(m[0]) if len(m)==1 else None
    return out

def passed(n):
    return {'tests':n,'pass':n,'fail':0,'cancelled':0,'skipped':0,'todo':0}

def marker(text,name,tag,tap=False):
    lines=text.splitlines()
    prefix='# ' if tap else ''
    actual=[l[len(prefix)+5:] for l in lines if l.startswith(prefix+'PASS ')]
    end=[l for l in lines if l.startswith(prefix+tag+' ')]
    return actual==NAMES[name] and end==[prefix+tag+' '+str(len(NAMES[name]))]

def legacy(text,name):
    if name=='academic_activation.test.cjs':
        return marker(text,name,'P1_ACADEMIC_ACTIVATION_PASSED')
    try:
        v=json.loads(text)
        return (v['runtime']=='v22.16.0' and v['sqlite']=='3.49.1' and v['platform']=='linux'
            and v['passed']==len(NAMES[name]) and v['failed']==0
            and [r['name'] for r in v['results']]==NAMES[name]
            and all(r['passed'] is True for r in v['results']))
    except (ValueError,TypeError,KeyError):
        return False

def recover(old,node_hash):
    private(old)
    binding=json.loads((old/'binding.json').read_text())
    require(binding['revision']==ORIGINAL and binding['core']==CORE_PIN and binding['workspace']==WORKSPACE_PIN and binding['pins']==PINS and binding['nodeSha256']==node_hash,'PRIOR_BINDING')
    receipt=json.loads((old/'result.json').read_text())
    require(receipt['revision']==ORIGINAL and receipt['status']=='STOP' and receipt['nativeFixturePassed'] is False and len(receipt['suites'])==len(PRIOR),'PRIOR_RECEIPT')
    retained=[]
    for i,(name,n) in enumerate(PRIOR):
        r=receipt['suites'][i]
        require(r['suite']==name and r['exitCode']==0 and r['counts']==passed(n) and r['status']==('STOP' if i==8 else 'PASS'),'PRIOR_COUNTS')
        require(json.loads((old/(name+'.result.json')).read_text())==r,'PRIOR_SUITE_RECEIPT')
        stdout=old/(name+'.stdout');stderr=old/(name+'.stderr')
        require(stdout.is_file() and stderr.is_file() and not stdout.is_symlink() and not stderr.is_symlink() and stdout.stat().st_size<=2*1024*1024 and stderr.stat().st_size<=2*1024*1024,'PRIOR_LOG')
        require(digest(stdout)==r['stdoutSha256'] and digest(stderr)==r['stderrSha256'],'PRIOR_LOG_HASH')
        text=stdout.read_text()
        require(counts(text)==passed(n),'PRIOR_TAP')
        if i==8:
            require(marker(text,name,'P4_SESSION_CUSTODY_CHECKS_PASSED',True),'PRIOR_CUSTODY_MARKERS')
            n=len(NAMES[name])
        retained.append({'suite':name,'status':'PASS','checks':n,'source':'RETAINED','stdoutSha256':r['stdoutSha256'],'stderrSha256':r['stderrSha256']})
    return retained

def suite(node,source,work,env,name):
    n=len(NAMES[name])
    save(work/(name+'.start.json'),{'suite':name,'expected':n})
    stdout=work/(name+'.stdout');stderr=work/(name+'.stderr')
    with stdout.open('xb') as out,stderr.open('xb') as err:
        child=subprocess.Popen([str(node),str(source/'tests/portable'/name)],cwd=source,env=env,stdout=out,stderr=err,start_new_session=True)
        try:code=child.wait(timeout=60)
        except subprocess.TimeoutExpired:
            os.killpg(child.pid,signal.SIGTERM)
            try:child.wait(timeout=5)
            except subprocess.TimeoutExpired:os.killpg(child.pid,signal.SIGKILL);child.wait(timeout=5)
            code=124
    ok=code==0 and stdout.stat().st_size<=2*1024*1024 and legacy(stdout.read_text(errors='replace'),name)
    result={'suite':name,'status':'PASS' if ok else 'STOP','exitCode':code,'checks':n if ok else None,'source':'NEW','stdoutSha256':digest(stdout),'stderrSha256':digest(stderr)}
    save(work/(name+'.result.json'),result)
    return result

def run(archive,revision):
    require(sys.platform=='linux' and os.getuid()!=0 and re.fullmatch(r'[0-9a-f]{40}',revision),'PRIVATE_WSL_REQUIRED')
    os.umask(0o077)
    root=Path.home()/'.academiq-p1-verification';private(root);private(root/'qa')
    work=root/'qa'/'ane-0407';require(not os.path.lexists(work),'ATTEMPT_EXISTS')
    files=verify(archive)
    node=root/'node-v22.16.0-linux-x64/bin/node'
    expected_node=json.loads((root/'diagnostics/preflight-0158/preflight.json').read_text())['doctor']['nodeSha256']
    require(digest(node)==expected_node and os.access(node,os.X_OK),'RUNTIME_PIN')
    retained=recover(root/'qa'/'ane-0406',expected_node)
    require(sum(r['checks'] for r in retained)==45,'RETAINED_TOTAL')
    work.mkdir(mode=0o700);source=work/'source';source.mkdir(mode=0o700)
    for name,data in files.items():
        p=source/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
    for n in ('h','t','fixtures'):(work/n).mkdir(mode=0o700)
    env={'PATH':str(node.parent)+':/usr/bin:/bin','HOME':str(work/'h'),'TMPDIR':str(work/'t'),'AQ_SYNTHETIC_ROOT':str(work/'fixtures'),'LANG':'C.UTF-8','TZ':'UTC'}
    runtime=json.loads(subprocess.check_output([str(node),'-p','JSON.stringify({node:process.version,sqlite:process.versions.sqlite,platform:process.platform})'],env=env,timeout=10))
    require(runtime=={'node':'v22.16.0','sqlite':'3.49.1','platform':'linux'},'RUNTIME_VERSION')
    save(work/'binding.json',{'revision':revision,'original':ORIGINAL,'core':CORE_PIN,'workspace':WORKSPACE_PIN,'pins':PINS,'archiveSha256':digest(archive),'nodeSha256':expected_node,'runtime':runtime,'retained':retained})
    results=[]
    for name in REMAIN:
        r=suite(node,source,work,env,name);results.append(r)
        if r['status']!='PASS':break
    new=sum(r['checks'] or 0 for r in results)
    status='COMPLETE' if len(results)==5 and new==107 and all(r['status']=='PASS' for r in results) else 'STOP'
    result={'status':status,'revision':revision,'original':ORIGINAL,'retainedChecks':45,'newChecks':new,'totalChecks':45+new,'retainedSuites':retained,'suites':results,'nativeFixturePassed':False}
    save(work/'result.json',result)
    return result

if __name__=='__main__':
    try:
        require(len(sys.argv)==3,'ARGUMENTS')
        result=run(Path(sys.argv[1]),sys.argv[2])
    except Exception as exc:
        code=str(exc) if isinstance(exc,RuntimeError) and re.fullmatch('[A-Z_]{1,80}',str(exc)) else type(exc).__name__.upper()
        result={'status':'STOP','reason':code,'nativeFixturePassed':False}
    print(json.dumps(result),flush=True)
    sys.exit(0 if result['status']=='COMPLETE' else 1)
