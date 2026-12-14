# EV-0411 | Recover existing corrected regression results (read-only)

Latest EV-0410 invocation STOP ATTEMPT_EXISTS; earlier outcome unknown. Do not rerun finish.py or delete any existing directory. Run only this read-only inspection in Administrator PowerShell and return JSON. No Git fetch or new test launch is needed. Prior [handoff](https://github.com/Sonkhe-Shongwe/AcademIQ-/blob/875de7b19b3817795fcd768d399eaea00ebf80c0/docs/implementation/P4_V16_PLATFORM_VERIFICATION_HANDOFF.md) retained.

```powershell
$py = @'
import hashlib, json, os
from pathlib import Path
root = Path.home()/'.academiq-p1-verification'/'qa'/'ane-0410'
def read(p):
    if not p.is_file() or p.is_symlink() or p.stat().st_size > 2097152: return None
    try: return json.loads(p.read_text())
    except (ValueError, OSError): return None
def digest(p):
    if not p.is_file() or p.is_symlink() or p.stat().st_size > 2097152: return None
    with p.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
if not root.is_dir() or root.is_symlink():
    print(json.dumps({'attemptExists':False}))
else:
    b = read(root/'binding.json')
    v = read(root/'result.json')
    suites = []
    for n in ('storage_guards','file_custody','private_backup','restore_staging','academic_activation'):
        n += '.test.cjs'
        q = read(root/(n+'.result.json'))
        item = {'suite':n,'started':(root/(n+'.start.json')).is_file(),'receipt':q}
        if isinstance(q,dict):
            item['logHashesMatch'] = all(digest(root/(n+'.'+e)) == q.get(e+'Sha256') and bool(q.get(e+'Sha256')) for e in ('stdout','stderr'))
        suites.append(item)
    observed = 0
    for p in Path('/proc').iterdir():
        if not p.name.isdigit(): continue
        try:
            cwd = os.readlink(p/'cwd')
            if p.stat().st_uid == os.getuid() and (cwd == str(root) or cwd.startswith(str(root)+'/')): observed += 1
        except OSError: pass
    keys = ('original','recovery','core','workspace','patchPins','nodeSha256','priorResultSha256','diagnosis')
    print(json.dumps({'attemptExists':True,'binding':{k:b.get(k) for k in keys} if isinstance(b,dict) else None,'result':v,'resultSha256':digest(root/'result.json'),'suites':suites,'suiteProcessesObserved':observed},separators=(',',':')))
'@
$payload = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($py))
wsl.exe -d Ubuntu-24.04 --exec python3 -S -B -c "import base64;exec(base64.b64decode('$payload'))"
```

If result is absent, preserve partial receipts. An observed process count of zero is not proof of settlement.
