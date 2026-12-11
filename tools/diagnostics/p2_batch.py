"""Fixed P2 batch candidate; library only pending Windows host admission.
No arbitrary shell, uploads, dependency setup, or live academic data.
"""
import fcntl
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import sys
import time

TOOL_PINS = {
    'core.py': '62c6f2f30bb186e10bdcf05eb1fb6092163d681c',
    'local.py': '8431ec356fa90e923560617b3755dea12a872184',
    'admission.py': '92d81adb2e04c0a3d6cc70c297bb04ba9198f6ac',
    'bounded.py': 'f88c83ca41049bfb160d9a4a81a1fdd875b91b32',
    'suite_receipt.py': '4a75aa3f5d7ea9d153fad550f16b29f3d6ebcf03',
    'p2_registry.json': '8053e389f0f8e7d1643ad3b3eb554887ab757070',
}
RUN = 'p2-batch-0163'
CAP = 2*1024*1024


def verify_tools(directory):
    """Before importing project modules; host must separately pin this runner."""
    for name, expected in TOOL_PINS.items():
        p = directory/name
        if any(q.is_symlink() for q in (p,*p.parents)) or not p.is_file():
            raise RuntimeError('TOOL_PATH')
        raw = p.read_bytes()
        if hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest() != expected:
            raise RuntimeError('TOOL_PIN')


def exact_snapshot(source, target, pins, create):
    from core import private_dir, verify_pins, need
    verify_pins(source, pins)
    if create:
        target.mkdir(mode=0o700)
        for name in sorted(pins):
            p = target/name
            # pathlib parents=True uses default mode for intermediate directories.
            for parent in reversed(p.parents):
                if parent != target and target in parent.parents:
                    parent.mkdir(mode=0o700, exist_ok=True)
                    private_dir(parent)
            with p.open('xb') as out:
                out.write((source/name).read_bytes())
                out.flush()
                os.fsync(out.fileno())
    private_dir(target)
    observed = set()
    for p in target.rglob('*'):
        need(not p.is_symlink(), 'SNAPSHOT_SYMLINK')
        if p.is_dir():
            private_dir(p)
        else:
            need(p.is_file(), 'SNAPSHOT_SPECIAL_FILE')
            observed.add(p.relative_to(target).as_posix())
    need(observed == set(pins), 'SNAPSHOT_INVENTORY')
    return verify_pins(target, pins)


def batch(work, source, node, specs, binding, budget, mode, recheck):
    """Internal trusted adapter. Fixed Node argv and real core report parser."""
    from core import private_dir, spec_check, need, parse_report
    from suite_receipt import suite, public_row
    private_dir(work)
    private_dir(source)
    need(mode in ('run','status') and type(budget) is int and 1 <= budget <= 300, 'BATCH_ARGUMENTS')
    for spec in specs:
        spec_check(spec)
    ids = [s['id'] for s in specs]
    need(len(ids) == len(set(ids)), 'SUITE_INVENTORY')
    attempts, fixtures = work/'attempts', work/'fixtures'
    private_dir(attempts)
    private_dir(fixtures)
    need(all(p.name in ids and p.is_dir() and not p.is_symlink()
             for parent in (attempts,fixtures) for p in parent.iterdir()), 'BATCH_INVENTORY')
    present = {p.name for p in attempts.iterdir()}
    need(present == {p.name for p in fixtures.iterdir()}, 'INTERRUPTED_FIXTURE_OR_ATTEMPT')
    need(present == set(ids[:len(present)]), 'NONSEQUENTIAL_ATTEMPT')
    deadline = time.monotonic()+budget
    rows = []
    launched = 0
    reason = 'COMPLETE'
    for spec in specs:
        sid = spec['id']
        attempt, fixture = attempts/sid, fixtures/sid
        exists = os.path.lexists(attempt)
        need(exists == os.path.lexists(fixture), 'INTERRUPTED_FIXTURE_OR_ATTEMPT')
        if not exists:
            if mode == 'status':
                reason = 'PENDING'
                break
            if time.monotonic()+spec['timeout']+5 > deadline:
                reason = 'BUDGET_CHECKPOINT'
                break
        recheck()
        if not exists:
            if time.monotonic()+spec['timeout']+5 > deadline:
                reason = 'BUDGET_CHECKPOINT'
                break
            fixture.mkdir(mode=0o700)
        private_dir(fixture)
        argv = [str(node), str(source/'tests/portable'/(sid+'.test.cjs'))]
        env = {'PATH':str(node.parent)+':/usr/bin:/bin','HOME':str(fixture),
               'LANG':'C.UTF-8','TZ':'UTC','TMPDIR':str(fixture),'ACADEMIQ_QA_ROOT':str(fixture)}
        result, new = suite(attempts,spec,binding,argv,source,env,parse_report,CAP,mode=='run')
        recheck()
        launched += int(new)
        rows.append(public_row(spec,result))
        if result['proof']['status'] != 'PASS':
            reason = 'COUNT_REVIEW_REQUIRED' if result['proof']['status']=='COUNT_REVIEW' else 'SUITE_STOP'
            break
    # A later attempt behind a gap/stop is inconsistent, never silently hidden.
    need(all(p.name in {r['suite'] for r in rows} for p in attempts.iterdir()), 'NONSEQUENTIAL_ATTEMPT')
    passed = sum(r['passed'] for r in rows if r['status']=='PASS')
    return {'status':reason,'launched':launched,'passed':passed,'rows':rows}


def execute(repo, mode='status', budget=180):
    """Future host calls this only after exact staging and owner-local admission.
    Uses the fixed existing private companion and legacy logs; no preflight replay.
    """
    os.umask(0o077)
    tools = Path(__file__).absolute().parent
    verify_tools(tools)
    from core import private_dir, plain, need, digest, fingerprint, write_once, verify_pins
    from local import registry, doctor, legacy_import
    from admission import admit
    from suite_receipt import read
    need(sys.platform=='linux' and os.getuid()!=0, 'LINUX_NONROOT_REQUIRED')
    need(mode in ('status','run') and type(budget) is int and 1<=budget<=300, 'BATCH_ARGUMENTS')
    root = Path.home()/'.academiq-p1-verification'
    diagnostics = root/'diagnostics'
    for p in (root,diagnostics,tools,diagnostics/'preflight-0158',root/'qa'):
        private_dir(p)
    need(tools==diagnostics/'runner-0163', 'RUNNER_LOCATION')
    plain(repo)
    reg = registry(tools/'p2_registry.json')
    prior = [repo/'.academiq-local/p2-portable'/('handoff-'+n)/'verification.log' for n in ('0153','0154')]
    receipt = json.loads(read(diagnostics/'preflight-0158/preflight.json',65536))
    def fresh():
        return {'status':'READY_FOR_REVIEW','doctor':doctor(root,reg),'legacy':legacy_import(*prior,reg)}
    admission = admit(receipt,fresh(),reg)
    candidate = root/'p2-assessment-001-source'
    node = root/'node-v22.16.0-linux-x64/bin/node'
    work = root/'qa'/RUN
    runtime = {'node':digest(node),'python':digest(Path(sys.executable).resolve()),
               'pythonVersion':sys.version,'kernel':platform.release(),'machine':platform.machine()}
    binding = {'admission':admission,'runtime':runtime,'toolPins':TOOL_PINS,
               'runner':digest(Path(__file__)),'registry':fingerprint(reg)}
    if not os.path.lexists(work):
        if mode=='status':
            return {'status':'PENDING','retained':92,'remainingChecks':269,'launched':0,'passed':0,'rows':[]}
        work.mkdir(mode=0o700)
        with (work/'lock').open('xb'):
            pass
        created = True
    else:
        created = False
    private_dir(work)
    plain(work/'lock')
    with (work/'lock').open('rb') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        source = work/'source'
        if created:
            exact_snapshot(candidate,source,reg['pins'],True)
            (work/'attempts').mkdir(mode=0o700)
            (work/'fixtures').mkdir(mode=0o700)
            write_once(work/'binding.json',binding)
        else:
            need(json.loads(read(work/'binding.json',65536))==binding,'BATCH_BINDING_CHANGED')
            exact_snapshot(candidate,source,reg['pins'],False)
        need(shutil.disk_usage(work).free >= 256*1024*1024,'DISK_RESERVE')
        def recheck():
            verify_tools(tools)
            need(digest(node)==runtime['node'] and digest(Path(sys.executable).resolve())==runtime['python'] and digest(Path(__file__))==binding['runner'],'RUNTIME_OR_RUNNER_CHANGED')
            exact_snapshot(candidate,source,reg['pins'],False)
            need(legacy_import(*prior,reg)==receipt['legacy'],'LEGACY_LOG_CHANGED')
        result = batch(work,source,node,reg['suites'][4:],binding,budget,mode,recheck)
        need(fresh()==receipt,'PREFLIGHT_BINDING_CHANGED')
        return {**result,'retained':92,'remainingChecks':269-result['passed']}
