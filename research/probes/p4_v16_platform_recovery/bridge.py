import base64, hashlib, json, ntpath, os, re, subprocess, sys
from pathlib import Path
REV='37730c73c216005c43963d673fd7f35d76e69506'
PIN='6bd42316a50399f132f1f7a3deecb0b9867f81ba'
def require(ok, reason):
    if not ok: raise RuntimeError(reason)
def convert(encoded):
    win=base64.b64decode(encoded,validate=True).decode('utf-8')
    require(ntpath.isabs(win) and not '\x00' in win,'WINDOWS_PATH')
    p=subprocess.run(['wslpath','-a','-u',win],capture_output=True,text=True,timeout=10)
    require(p.returncode==0,'WSLPATH_EXIT')
    lines=p.stdout.splitlines()
    require(len(lines)==1 and lines[0].startswith('/'),'WSLPATH_OUTPUT')
    path=Path(lines[0])
    q=subprocess.run(['wslpath','-w',str(path)],capture_output=True,text=True,timeout=10)
    require(q.returncode==0 and len(q.stdout.splitlines())==1 and ntpath.normcase(ntpath.normpath(q.stdout.strip()))==ntpath.normcase(ntpath.normpath(win)),'WSLPATH_ROUNDTRIP')
    require(path.is_file() and not path.is_symlink(),'WSL_FILE_MISSING')
    return path

def run(args):
    require(len(args)==2 and sys.platform=='linux' and os.getuid()!=0,'PRIVATE_WSL_REQUIRED')
    archive,runner=map(convert,args)
    require(archive.parent==runner.parent and archive.name=='source.zip' and runner.name=='run.py' and archive.parent.name=='p4-ane-0407','ATTEMPT_SCOPE')
    data=runner.read_bytes()
    require(hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()==PIN,'RUNNER_PIN')
    root=Path.home()/'.academiq-p1-verification'
    require(not os.path.lexists(root/'qa'/'ane-0407'),'PRIOR_RECOVERY_EXISTS')
    # The pinned recovery runner checks the archive, private runtime, original raw receipts and creates its own exclusive attempt directory before starting tests.
    p=subprocess.run([sys.executable,'-S','-B',str(runner),str(archive),REV],capture_output=True,text=True,timeout=380)
    require(len(p.stdout.splitlines())==1,'RUNNER_OUTPUT')
    result=json.loads(p.stdout)
    require(isinstance(result,dict) and result.get('status') in ('COMPLETE','STOP') and result.get('nativeFixturePassed') is False,'RUNNER_RECEIPT')
    require((p.returncode==0)==(result['status']=='COMPLETE'),'RUNNER_EXIT')
    return {'stage':'RECOVERY_RETURNED','exitCode':p.returncode,'result':result}

if __name__=='__main__':
    try: result=run(sys.argv[1:])
    except Exception as e:
        code=str(e) if isinstance(e,RuntimeError) and re.fullmatch('[A-Z_]{1,80}',str(e)) else type(e).__name__.upper()
        result={'stage':'STOP','exitCode':1,'reason':code}
    print(json.dumps(result,separators=(',',':')),flush=True)
    sys.exit(0 if result['exitCode']==0 else 1)
