"""Preserve closed synthetic P0 evidence locally, without changing originals.
Run only when all verification and build processes are closed.
No network, cloud transfer, deletion or application execution.
"""
import hashlib
import json
import os
import stat
import subprocess
import zipfile
from pathlib import Path

PINNED = {
    'logs/native-store-test-026.log': 'ac50536e7b20b5e3054e367c5e7ec314e35fb8dd1a2f602ed2d58389e9b6629a',
    'logs/native-store-test-027.log': 'b2ea2bc7f555a7b10e233e5480f60aa28ee0d05d0f47931810333bdf12c63f2e',
    'logs/native-store-post-restart-026-001.log': '2babe8ac8af92a9d67f24522f7c021794eeb53849921290de285feed547ec144',
    'logs/m09-run-002.json': 'de7d1aa588f101eb2b8e55e8a3481105535eadf069f4b7dc800547f05db637b6',
    'logs/m09-run-002-receipt.json': '88bdf33ba348120b15738451fa32974312464f45fc56da9f2aa62d23803f7e4a',
    'logs/m09-run-002-2.stdout.log': '3091a1460e1456955f21a306c5a77e083a182c1e13cda9bb32d3db33bfd4bdd7',
    'evidence-binaries/fixture-026-test.exe': 'd790ab5bc4fc7a6c11d3202991f9170748de36dd60fea6d0a6d7792ce0b435c4',
    'evidence-binaries/fixture-027-test.exe': '572f3512d12b81345d1ae83fbae7928e369e21efb4689af85af8ac978ead18ae',
    'packages/p0-candidate-001/academiq-p0-local.zip': '2810a75465cdd0cd64326adcbe30ac156a5edfca8e81c091adbe1bef382f17f3',
    'target/x86_64-pc-windows-msvc/debug/academiq-p0-m09.exe': 'e7678b712bded7858138da232a4ea50c9593c97fc08b8d3648ccd8c7cb8c77ec',
}
REQUIRED = tuple(PINNED) + ('logs/m09-build-002.json','logs/m09-build-002.log',
    'packages/p0-candidate-001/summary.json','packages/p0-candidate-001/preflight.json')

def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()

def plain(path):
    s=path.lstat()
    if path.is_symlink() or getattr(s,'st_file_attributes',0)&0x400:
        raise ValueError('Reparse point refused: '+str(path))
    return s

def verify_path(root, rel):
    p=root
    plain(p)
    for part in Path(rel).parts:
        if part in ('..','.') or Path(part).is_absolute():
            raise ValueError('Unsafe relative path')
        p=p/part
        plain(p)
    if not stat.S_ISREG(p.stat().st_mode):
        raise ValueError('Not a regular file: '+rel)
    return p

def main():
    repo=Path(__file__).resolve().parents[3]
    head=subprocess.check_output(['git','rev-parse','HEAD'],cwd=repo,text=True).strip()
    if subprocess.check_output(['git','status','--porcelain'],cwd=repo,text=True).strip():
        raise ValueError('Unpublished source changes; preserve and reconcile first')
    local=repo/'.academiq-local'
    root=local/'p0-native'
    plain(local);plain(root)
    files=set(REQUIRED)
    plain(root/'logs')
    for p in (root/'logs').iterdir():
        if p.is_file() and p.suffix.lower() in ('.log','.json'):
            files.add('logs/'+p.name)
    entries=[]
    for rel in sorted(files):
        p=verify_path(root,rel)
        value=digest(p)
        if rel in PINNED and value!=PINNED[rel]:
            raise ValueError('Historical evidence mismatch: '+rel)
        entries.append({'path':rel,'sha256':value,'bytes':p.stat().st_size})
    report=json.loads((root/'logs/m09-build-002.json').read_text(encoding='utf-8'))
    if report['sourceHead']!='f3eaeed97c1381a31be210e546291a4bf37fb856' or report['executableSha256']!=PINNED['target/x86_64-pc-windows-msvc/debug/academiq-p0-m09.exe'] or report['buildLogSha256']!=digest(root/'logs/m09-build-002.log'):
        raise ValueError('Build 002 receipt mismatch')
    vault=local/'evidence-vault'
    vault.mkdir(exist_ok=True)
    plain(vault)
    n=1
    while (vault/f'p0-evidence-{n:03}').exists():
        n+=1
    dest=vault/f'p0-evidence-{n:03}'
    dest.mkdir()
    manifest={'schema':1,'sourceHead':head,'scope':'local synthetic logs, selected binaries and package; not full fixture or off-device backup','files':entries}
    encoded=(json.dumps(manifest,indent=2,sort_keys=True)+'\n').encode('utf-8')
    archive=dest/'evidence.zip'
    with zipfile.ZipFile(archive,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
        z.writestr('manifest.json',encoded)
        for e in entries:
            z.write(verify_path(root,e['path']),e['path'])
    with zipfile.ZipFile(archive) as z:
        if z.namelist()!=['manifest.json']+[e['path'] for e in entries] or z.read('manifest.json')!=encoded:
            raise ValueError('Archive inventory mismatch')
        for e in entries:
            with z.open(e['path']) as f:
                if hashlib.file_digest(f,'sha256').hexdigest()!=e['sha256']:
                    raise ValueError('Archive hash mismatch: '+e['path'])
            if digest(verify_path(root,e['path']))!=e['sha256']:
                raise ValueError('Original changed during snapshot: '+e['path'])
    summary={'snapshot':n,'sourceHead':head,'files':len(entries),'archiveBytes':archive.stat().st_size,'archiveSha256':digest(archive),'manifestSha256':hashlib.sha256(encoded).hexdigest(),'scope':manifest['scope']}
    with (dest/'summary.json').open('x',encoding='utf-8') as f:
        json.dump(summary,f,indent=2)
    print(json.dumps(summary,indent=2))
    print('P0_EVIDENCE_SNAPSHOT_VERIFIED')

if __name__=='__main__':
    main()
