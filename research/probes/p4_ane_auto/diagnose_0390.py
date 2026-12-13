"""EV-0392: read-only allowlisted diagnostic for the consumed EV-0390 attempt."""
import hashlib,json,os,re,sqlite3,stat,sys
from pathlib import Path

def require(ok,code):
    if not ok: raise RuntimeError(code)

def regular(p,limit=8*1024*1024):
    require(p.resolve()==p and not p.is_symlink(),'DIAG_PATH')
    st=p.stat()
    require(stat.S_ISREG(st.st_mode) and st.st_nlink==1 and st.st_size<=limit,'DIAG_FILE')
    return p

def digest(p):
    with regular(p).open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()

def load(p):
    return json.loads(regular(p,65536).read_text(encoding='utf-8-sig'))

def pick(obj,keys):
    return {k:obj.get(k) for k in keys}

def run(win):
    require(sys.platform=='linux' and os.getuid()!=0,'PRIVATE_WSL_REQUIRED')
    require(re.fullmatch(r'/mnt/[a-z]/.*/\.academiq-local/p4-ane-0390/windows-attempt',str(win),re.I) and win.resolve()==win and win.is_dir(),'ATTEMPT_SCOPE')
    root=Path.home()/'.academiq-p1-verification'/'qa'/'ane-0390'
    require(root.resolve()==root and root.is_dir() and root.stat().st_uid==os.getuid() and root.stat().st_mode&0o777==0o700,'PRIVATE_ATTEMPT')
    result=load(root/'result.json');target=result['target']
    require(result['revision']=='3c064c6442f9969908c5d4784c7e92ddd4897edf' and result['status']=='STOP' and target['reason']=='DELIVERY_UNKNOWN' and target['checkpoint']=='TARGET_SECOND_HIDDEN_POPUP' and target['bridgeExitObserved'] is True and target['bridgeForced'] is False and target['childExitObserved'] is True and target['childExitCode']==0,'RECEIPT_SCOPE')
    require(digest(root/'target.stdout')==target['stdoutSha256']=='1efcdac75588b7e6721d4d666a2c463f35b12689b06119e749e9ff1edd6c53b2' and digest(root/'target.stderr')==target['stderrSha256']=='a2571723fa3bfe66bc2417d8cb40db11315e3b1aef50bf98823e84d835d2accb','LOG_HASH')
    prep=load(win/'prepared.json');sup=load(win/'supervisor.receipt.json');compiler=load(win/'compile.monitor.json')
    exe=regular(win/'AcademIQ.ANE.exe')
    require(prep['status']=='PREPARED' and prep['administrator'] is True and digest(exe)==prep['exeHash']==sup['hash'] and sup['session']==prep['session'] and sup['childExitObserved'] is True and sup['childExitCode']==0 and sup['forced'] is False,'BINARY_SETTLEMENT')
    dirs=list(win.glob('tray-*'))
    require(len(dirs)==1 and dirs[0].is_dir() and dirs[0].resolve()==dirs[0] and re.fullmatch('tray-[0-9a-f]{32}',dirs[0].name),'MAILBOX_SCOPE')
    mail=dirs[0];nonce=mail.name[5:];frames={}
    for kind in ('drive','driven','intent','request','reply'):
        values=[]
        for f in sorted(mail.glob(kind+'-*')):
            require(re.fullmatch(kind+r'-[1-4]',f.name),'MAILBOX_NAME')
            raw=regular(f,128).read_text(encoding='ascii')
            n=f.name.split('-')[-1]
            require(raw.startswith(nonce+' '+n+' '),'MAILBOX_IDENTITY')
            value=raw[len(nonce)+1:]
            require(re.fullmatch(r'[1-4] (?:CLOSE_MAIN|REOPEN|EXIT|(?:VISIBLE|HIDDEN) (?:VISIBLE|HIDDEN|EXITED)(?: (?:VISIBLE|HIDDEN|EXITED|UNCONFIRMED))?)',value),'MAILBOX_FRAME')
            values.append(value)
        frames[kind]=values
    dbs=list((root/'source'/'.academiq-local'/'p4-portable').glob('custom-host-*/active/ane-tray-bounded/custom-journal.sqlite'))
    journal={'status':'UNAVAILABLE'}
    if len(dbs)==1:
        db=regular(dbs[0])
        def sidecars():return any(os.path.lexists(str(db)+s) for s in ('-wal','-shm','-journal'))
        if not sidecars():
            before=digest(db)
            conn=sqlite3.connect(db.as_uri()+'?mode=ro&immutable=1',uri=True)
            try:
                conn.execute('PRAGMA query_only=ON')
                attempts=conn.execute('SELECT state, count(*) FROM attempt GROUP BY state ORDER BY state').fetchall()
                settlements=conn.execute('SELECT kind,outcome,count(*) FROM settlement GROUP BY kind,outcome ORDER BY kind,outcome').fetchall()
                require(sum(x[1] for x in attempts)<=2 and all(x[0] in ('ISSUED','PRESENTED','CLOSED','UNKNOWN','FAILED_NO_EFFECT','QUIESCENT') for x in attempts),'JOURNAL_ATTEMPTS')
                require(sum(x[2] for x in settlements)<=4 and all(x[0] in ('STOP','REVIEW') and x[1] in ('PENDING','UNKNOWN','QUIESCENT') for x in settlements),'JOURNAL_SETTLEMENTS')
            finally:conn.close()
            require(not sidecars() and digest(db)==before,'JOURNAL_CHANGED')
            journal={'status':'READ_ONLY_VERIFIED','attemptStates':attempts,'settlements':settlements,'sha256':before}
        else:journal={'status':'SIDECARS_PRESENT_NOT_READ'}
    return {'status':'DIAGNOSTIC_COMPLETE','logHashesVerified':True,'binarySha256':prep['exeHash'],'binaryBytes':exe.stat().st_size,'compiler':pick(compiler,('exitCode','stop','samples','peakBytes','minReserveBytes','executableExists')),'supervisor':pick(sup,('status','reason','shows','closed','childExitObserved','childExitCode','forced','samples','peakCombinedBytes','minimumReserveBytes')),'mailbox':frames,'journal':journal}

if __name__=='__main__':
    try:
        require(len(sys.argv)==2,'ARGUMENTS')
        print(json.dumps(run(Path(sys.argv[1]))),flush=True)
    except Exception as e:
        code=str(e) if isinstance(e,RuntimeError) and re.fullmatch(r'[A-Z_]{1,64}',str(e)) else type(e).__name__.upper()
        print(json.dumps({'status':'DIAGNOSTIC_STOP','reason':code}),flush=True)
