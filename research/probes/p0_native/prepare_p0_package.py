"""Local-only P0 package preparation. Called by verified M09 runner.
No installation, compiler invocation, network, registry writes or executable launch.
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

EXE_SHA = 'e7678b712bded7858138da232a4ea50c9593c97fc08b8d3648ccd8c7cb8c77ec'
BUILD_HEAD = 'f3eaeed97c1381a31be210e546291a4bf37fb856'
PILOT_HEAD = '3095bec0bb54e1f0a9a28e542704e88f25884ad6'
PILOT = {
    'm09-run-002.json': 'de7d1aa588f101eb2b8e55e8a3481105535eadf069f4b7dc800547f05db637b6',
    'm09-run-002-receipt.json': '88bdf33ba348120b15738451fa32974312464f45fc56da9f2aa62d23803f7e4a',
    'm09-run-002-2.stdout.log': '3091a1460e1456955f21a306c5a77e083a182c1e13cda9bb32d3db33bfd4bdd7'
}

def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()

def safe_child(parent, name):
    path = parent / name
    if path.is_symlink() or path.resolve().parent != parent.resolve():
        raise ValueError('Unexpected package location')
    return path

def inventory():
    # Discover, do not invoke, install or trust a compiler simply by its name.
    # Paths stay in the local receipt only.
    found = {}
    candidates = []
    for name in ('makensis.exe', 'cargo-tauri.exe', 'candle.exe', 'light.exe', 'wix.exe'):
        path = shutil.which(name)
        if path:
            candidates.append((name, Path(path)))
    for envname in ('ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'):
        root = os.environ.get(envname)
        if root:
            for relative in ('NSIS/makensis.exe', 'tauri/NSIS/makensis.exe'):
                p = Path(root) / relative
                if p.is_file():
                    candidates.append(('makensis.exe', p))
    for name, path in candidates:
        p = path.resolve(strict=True)
        found[str(p).casefold()] = {'name': name, 'path': str(p), 'sha256': digest(p), 'bytes': p.stat().st_size}
    return list(found.values())

def webview_inventory():
    import winreg
    # Microsoft EdgeUpdate client registry, read-only. Enumerate name/version
    # without exposing machine identifiers or other registry values.
    rows = []
    for hive, label in ((winreg.HKEY_LOCAL_MACHINE, 'machine'), (winreg.HKEY_CURRENT_USER, 'user')):
        for view in (winreg.KEY_WOW64_32KEY, winreg.KEY_WOW64_64KEY):
            try:
                root = winreg.OpenKey(hive, r'SOFTWARE\Microsoft\EdgeUpdate\Clients', 0, winreg.KEY_READ | view)
            except FileNotFoundError:
                continue
            with root:
                for i in range(winreg.QueryInfoKey(root)[0]):
                    try:
                        with winreg.OpenKey(root, winreg.EnumKey(root, i)) as key:
                            name = winreg.QueryValueEx(key, 'name')[0]
                            if 'webview2' in str(name).lower():
                                version = str(winreg.QueryValueEx(key, 'pv')[0])
                                if version != '0.0.0.0':
                                    rows.append({'scope': label, 'version': version, 'registryView': view})
                    except (FileNotFoundError, OSError):
                        continue
    return rows

def prepare(repo, probe, exe, report, head, selected, records):
    if sys.platform != 'win32':
        raise ValueError('Windows target required')
    if report['sourceHead'] != BUILD_HEAD or report['executableSha256'] != EXE_SHA or digest(exe) != EXE_SHA:
        raise ValueError('Exact integrated build 002 required')
    logs = probe / 'logs'
    for name, wanted in PILOT.items():
        if digest(logs / name) != wanted:
            raise ValueError('Pilot evidence differs: ' + name)
    final = json.loads((logs / 'm09-run-002-receipt.json').read_text(encoding='utf-8-sig'))
    measured = json.loads((logs / 'm09-run-002.json').read_text(encoding='utf-8-sig'))
    if final['sourceHead'] != PILOT_HEAD or final['buildSourceHead'] != BUILD_HEAD or final['build'] != 2 or final['fixture'] != 2 or final['executableSha256'] != EXE_SHA or final['measurementsSha256'] != PILOT['m09-run-002.json']:
        raise ValueError('Pilot identity differs')
    if len(measured['runs']) != 2 or not all(x['journeyPassed'] is True and x['exitCode'] == 0 and x['remainingObservedProcesses'] == 0 and len(x['checks']) == 13 and all(v is True for v in x['checks'].values()) for x in measured['runs']):
        raise ValueError('Pilot pass incomplete')
    if len(final['databases']) != 3 or not all(x['integrity'] is True for x in final['databases']):
        raise ValueError('Pilot database receipt incomplete')
    if not (probe / 'integrated/fixtures/m09-002').is_dir():
        raise ValueError('Prior pilot fixture missing')
    # The existing tauri config has bundle.active=false. Do not silently turn
    # on the bundler: it can acquire installer tooling and runtimes.
    config = json.loads(subprocess.check_output(['git','show','HEAD:src/native/p0_desktop/tauri.conf.json'],cwd=repo))
    if config['bundle']['active'] is not False or config['identifier'] != 'org.academiq.p0integrated':
        raise ValueError('Unexpected application packaging configuration')
    compiler_inventory = inventory()
    webviews = webview_inventory()
    # Read-only target inventory; no registry changes and no network probe.
    root = safe_child(probe, 'packages')
    root.mkdir(exist_ok=True)
    if root.resolve().parent != probe.resolve():
        raise ValueError('Package root escaped workspace')
    n = 1
    while (root / f'p0-candidate-{n:03}').exists():
        n += 1
    candidate = safe_child(root, f'p0-candidate-{n:03}')
    candidate.mkdir()
    # Private local debug executable with embedded assets; never a release or
    # redistribution artifact. No browser/runtime installer bundled.
    manifest = {
        'schema': 1, 'scope': 'private local synthetic P0 package; not an installer or release',
        'applicationIdentity': config['identifier'], 'applicationVersion': config['version'],
        'buildSourceHead': BUILD_HEAD, 'preparationHead': head, 'build': 2,
        'executable': 'academiq-p0-m09.exe', 'executableSha256': EXE_SHA,
        'buildLogSha256': report['buildLogSha256'], 'lockSha256': report['lockSha256'],
        'sourcePins': report['sourcePins'], 'pilot': PILOT,
        'selectedDependencies': [{'name': k[0], 'version': k[1], 'checksum': records[k], 'features': selected[k]} for k in sorted(selected)],
        'requiresExistingWebView2': True, 'redistributionApproved': False,
        'installerExecuted': False,
        'candidateThresholds': {'openPrivateBytesMax':350000000,'additionalSpecialistPrivateBytesExclusiveMax':500000000,'availableBytesMin':500000000,'heavyJobsMax':1,'ownerReviewed':False}
    }
    encoded = (json.dumps(manifest, indent=2, sort_keys=True)+'\n').encode('utf-8')
    archive = candidate / 'academiq-p0-local.zip'
    with zipfile.ZipFile(archive, 'x', compression=zipfile.ZIP_DEFLATED, compresslevel=3) as z:
        z.writestr('manifest.json', encoded)
        z.write(exe, 'academiq-p0-m09.exe')
    with zipfile.ZipFile(archive) as z:
        if z.namelist() != ['manifest.json','academiq-p0-m09.exe'] or z.read('manifest.json') != encoded or z.testzip() is not None:
            raise ValueError('Package archive verification failed')
        with z.open('academiq-p0-m09.exe') as f:
            if hashlib.file_digest(f,'sha256').hexdigest() != EXE_SHA:
                raise ValueError('Packaged executable differs')
    if digest(exe) != EXE_SHA:
        raise ValueError('Original executable changed')
    data = {'candidate':n,'sourceHead':head,'buildSourceHead':BUILD_HEAD,
            'packageSha256':digest(archive),'packageBytes':archive.stat().st_size,
            'manifestSha256':hashlib.sha256(encoded).hexdigest(),
            'executableSha256':EXE_SHA,'selectedRegistryPackages':len(selected),
            'installerToolCandidates':compiler_inventory,'webview2Inventory':webviews,
            'installerCompiled':False,'installerExecuted':False,
            'redistributionApproved':False,'thresholdsOwnerReviewed':False}
    with (candidate/'preflight.json').open('x',encoding='utf-8') as f:
        json.dump(data,f,indent=2)
    # Public-safe summary omits user paths; raw inventory remains local.
    summary = dict(data)
    summary['installerToolCandidates'] = [{k:v for k,v in row.items() if k!='path'} for row in compiler_inventory]
    with (candidate/'summary.json').open('x',encoding='utf-8') as f:
        json.dump(summary,f,indent=2)
    print(json.dumps(summary,indent=2))
    print(f'P0_LOCAL_PACKAGE_PREPARED CANDIDATE={n} SELECTED={len(selected)}')
    print('No installer compiled or executed. Preserve package and summary; tool rights and install authority require reconciliation.')

if __name__ == '__main__':
    raise SystemExit('Use integrate_m09.py --prepare-package 2 for exact build verification.')
