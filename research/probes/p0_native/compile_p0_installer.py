"""Compile private P0 installer only; never execute installer or application."""
import hashlib
import json
import os
import stat
import subprocess
import sys
import zipfile
from pathlib import Path, PurePosixPath

ARCHIVE = 'ba63dffc4410ee89193e1cb5a41989991bd77c61068da17e3156d136b7b0b3d8'
COMPILER = '65343c225ec88393cc4453b0963caf63f763f42f48cb55736d51893ff2e29d4a'
PACKAGE = '2810a75465cdd0cd64326adcbe30ac156a5edfca8e81c091adbe1bef382f17f3'
PAYLOAD = 'e7678b712bded7858138da232a4ea50c9593c97fc08b8d3648ccd8c7cb8c77ec'
MANIFEST = '38219af54c4d85a0105401529c04de00e703f33e37c6e8aff408c5dd11b629e5'
TEMPLATE_BLOB = '289b34c03dadf5857861119d18d10fc7a3c35a67'
LICENSES = {
    '5a0e23d50459dd45efe7e03fad862abd76deae8bc007148d24be7f5b5e2ecc7c',
    '5ab8e53598d27d3d06eda02ac0b42d462e9ff6f81ca406273004ebf53cd9ad42',
    'c762b5c6f3baf0e034794926cdb11e7e7df7a042dc1cf9a4fd60e5366f10e508',
    '36608f72902ac188e45eab9bf6f673df72dd76f871f61d0c6d60592dfc15461c',
    '326e587f36ca58e14bd09cca153f9e69f1c5ed701189aa47d2d0627af7e16280',
}

def digest(p):
    with p.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()

def verify(p, wanted):
    if digest(p) != wanted:
        raise ValueError('Hash mismatch: ' + p.name)

def plain(p):
    for a in (p, *p.parents):
        st = a.lstat()
        if a.is_symlink() or getattr(st, 'st_file_attributes', 0) & 0x400:
            raise ValueError('Reparse point refused: ' + a.name)

def git(repo, *args):
    return subprocess.check_output(['git', *args], cwd=repo, text=True).strip()

def extract(z, target):
    seen = set()
    if sum(i.file_size for i in z.infolist()) > 100_000_000:
        raise ValueError('Unexpected expanded archive size')
    for i in z.infolist():
        n = i.filename
        p = PurePosixPath(n)
        k = n.rstrip('/').casefold()
        if not p.parts or p.is_absolute() or any(x in ('..', '.') or ':' in x or x.endswith((' ', '.')) for x in p.parts) or '\\' in n or k in seen or stat.S_ISLNK(i.external_attr >> 16):
            raise ValueError('Unsafe archive member')
        seen.add(k)
        dest = target.joinpath(*p.parts)
        if i.is_dir():
            dest.mkdir(parents=True, exist_ok=True)
        else:
            dest.parent.mkdir(parents=True, exist_ok=True)
            with z.open(i) as src, dest.open('xb') as out:
                while chunk := src.read(1024 * 1024):
                    out.write(chunk)

def main():
    if sys.platform != 'win32':
        raise ValueError('Windows target required')
    repo = Path(__file__).resolve().parents[3]
    if git(repo, 'branch', '--show-current') != 'main' or git(repo, 'status', '--porcelain'):
        raise ValueError('Clean main required; preserve unpublished work')
    head = git(repo, 'rev-parse', 'HEAD')
    if head != git(repo, 'rev-parse', 'origin/main'):
        raise ValueError('Synchronize verified main first')
    template = repo / 'research/probes/p0_native/p0_acceptance.nsi'
    if git(repo, 'hash-object', '--path=research/probes/p0_native/p0_acceptance.nsi', str(template)) != TEMPLATE_BLOB:
        raise ValueError('Installer template differs')
    subprocess.run([sys.executable, str(repo/'docs/continuation/validate_state.py')], cwd=repo, check=True)
    probe = repo / '.academiq-local/p0-native'
    archive = probe / 'tools/nsis-3.13-retry-002/nsis-3.13.zip'
    package = probe / 'packages/p0-candidate-001/academiq-p0-local.zip'
    for p in (archive, package, template):
        plain(p)
    verify(archive, ARCHIVE)
    verify(package, PACKAGE)
    work = probe / 'installer-candidates'
    work.mkdir(exist_ok=True)
    plain(work)
    n = 1
    while (work / f'compile-{n:03}').exists():
        n += 1
    dest = work / f'compile-{n:03}'
    dest.mkdir()
    tools = dest / 'nsis'
    tools.mkdir()
    with zipfile.ZipFile(archive) as z:
        extract(z, tools)
    compilers = [p for p in tools.rglob('makensis.exe') if digest(p) == COMPILER]
    if len(compilers) != 1 or compilers[0].stat().st_size != 468992:
        raise ValueError('Exact compiler not uniquely identified')
    compiler = compilers[0]
    licenses = [{'name': p.relative_to(tools).as_posix(), 'sha256': digest(p)} for p in tools.rglob('*') if p.is_file() and any(t in p.name.lower() for t in ('license','copying','copyright'))]
    if not LICENSES.issubset({x['sha256'] for x in licenses}):
        raise ValueError('Recorded license inventory differs')
    roots = [p for p in compiler.parents if p.is_relative_to(tools) and (p/'Stubs').is_dir() and (p/'Include').is_dir()]
    if len(roots) != 1:
        raise ValueError('NSIS data root ambiguous')
    payload = dest/'academiq-p0-m09.exe'
    with zipfile.ZipFile(package) as z:
        if z.namelist() != ['manifest.json','academiq-p0-m09.exe'] or hashlib.sha256(z.read('manifest.json')).hexdigest() != MANIFEST:
            raise ValueError('Package manifest mismatch')
        with payload.open('xb') as f:
            f.write(z.read('academiq-p0-m09.exe'))
    verify(payload, PAYLOAD)
    install = dest/'installed'
    output = dest/'academiq-p0-setup.exe'
    env = os.environ.copy()
    env['NSISDIR'] = str(roots[0])
    env['NSISCONFDIR'] = str(roots[0])
    env['TEMP'] = env['TMP'] = str(dest/'temp')
    (dest/'temp').mkdir()
    cmd = [str(compiler), '/NOCONFIG', '/V4', '/WX', '/NOCD',
           '/DP0_INSTALL_ROOT='+str(install), '/DP0_PAYLOAD='+str(payload),
           '/DP0_OUTPUT='+str(output), str(template)]
    with (dest/'compile.log').open('xb') as log:
        result = subprocess.run(cmd, cwd=dest, env=env, stdout=log, stderr=subprocess.STDOUT, timeout=180)
    if result.returncode or not output.is_file() or output.stat().st_size < 1024 or install.exists():
        raise ValueError('Compile failed; preserve compile.log; installer was not run')
    with output.open('rb') as f:
        if f.read(2) != b'MZ':
            raise ValueError('Output is not a PE candidate')
    verify(archive, ARCHIVE)
    verify(package, PACKAGE)
    verify(payload, PAYLOAD)
    verify(compiler, COMPILER)
    if git(repo, 'rev-parse', 'HEAD') != head or git(repo, 'status', '--porcelain'):
        raise ValueError('Source changed during compile')
    summary = {'candidate':n,'sourceHead':head,'compilerSha256':COMPILER,
               'archiveSha256':ARCHIVE,'packageSha256':PACKAGE,'payloadSha256':PAYLOAD,
               'templateBlob':TEMPLATE_BLOB,'licenses':licenses,'exitCode':result.returncode,
               'installerBytes':output.stat().st_size,'installerSha256':digest(output),
               'compileLogSha256':digest(dest/'compile.log'),'installerExecuted':False,
               'redistributionApproved':False}
    with (dest/'summary.json').open('x',encoding='utf-8') as f:
        json.dump(summary,f,indent=2)
    print(json.dumps(summary,indent=2))
    print('P0_INSTALLER_COMPILED')

if __name__ == '__main__':
    main()
