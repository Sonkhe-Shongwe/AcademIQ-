"""Exclusive bounded suite receipt adapter. Trusted commands only, no CLI."""
import hashlib
import json
import os
from pathlib import Path
import re

from bounded import capture


class ReceiptError(RuntimeError):
    pass


def require(ok, code):
    if not ok:
        raise ReceiptError(code)


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), ensure_ascii=True).encode()


def hash_bytes(raw):
    return hashlib.sha256(raw).hexdigest()


def private(path):
    require(path.is_absolute() and all(not p.is_symlink() for p in (path,*path.parents)), 'UNSAFE_PATH')
    s = path.stat()
    require(path.is_dir() and s.st_uid == os.getuid() and s.st_mode & 0o777 == 0o700, 'PRIVATE_DIR_REQUIRED')


def read(path, cap):
    require(not path.is_symlink() and path.is_file() and path.stat().st_size <= cap, 'RECEIPT_FILE_INVALID')
    with path.open('rb') as f:
        raw = f.read(cap+1)
    require(len(raw) <= cap, 'RECEIPT_FILE_LIMIT')
    return raw


def publish(path, value):
    stage = path.with_name('.'+path.name+'.stage')
    with stage.open('xb') as f:
        f.write(canonical(value)+b'\n')
        f.flush()
        os.fsync(f.fileno())
    os.link(stage, path)
    fd = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)
    # Preserve staging link. No overwrite or removal of evidence.


def identity(spec, binding, argv, cwd, env, cap):
    require(re.fullmatch('[a-z0-9_]{1,64}', spec['id']) is not None, 'SUITE_ID')
    return {'schema': 2, 'spec': spec, 'binding': hash_bytes(canonical(binding)),
            'execution': hash_bytes(canonical({'argv':argv, 'cwd':str(cwd), 'env':env, 'cap':cap}))}


def proof(captured, raw, spec, parse_report):
    if captured['status'] not in ('PROCESS_COMPLETE','PROCESS_FAILED'):
        return {'status':captured['status'],'passed':None,'failed':None}
    try:
        result = parse_report(raw,spec)
    except (ValueError, RuntimeError, KeyError, TypeError):
        return {'status':'REPORT_INVALID' if captured['exitCode']==0 else 'PROCESS_FAILED','passed':None,'failed':None}
    if captured['exitCode'] != 0 and result['status'] != 'TEST_FAILED':
        result = {**result,'status':'PROCESS_FAILED'}
    return result


def suite(parent, spec, binding, argv, cwd, env, parse_report, cap=2*1024*1024, execute=True):
    """Return a new or reconciled receipt. Interrupted attempts never launch again."""
    private(parent)
    private(cwd)
    require(type(cap) is int and 1 <= cap <= 2*1024*1024, 'CAPTURE_LIMIT')
    start = identity(spec,binding,argv,cwd,env,cap)
    attempt = parent/spec['id']
    if os.path.lexists(attempt):
        private(attempt)
        original = read(attempt/'started.json',65536)
        require(json.loads(original)==start,'EVIDENCE_BINDING_CHANGED')
        result = json.loads(read(attempt/'result.json',65536))
        out, err = [read(attempt/n,cap) for n in ('stdout.log','stderr.log')]
        require(result['startedSha256']==hash_bytes(original) and result['stdoutSha256']==hash_bytes(out) and result['stderrSha256']==hash_bytes(err),'EVIDENCE_HASH_CHANGED')
        captured = result['capture']
        require(captured['stdoutBytes']==len(out) and captured['stderrBytes']==len(err),'EVIDENCE_SIZE_CHANGED')
        require(result['proof']==proof(captured,out,spec,parse_report),'EVIDENCE_RESULT_CHANGED')
        return result, False
    require(execute,'NO_EXISTING_RECEIPT')
    attempt.mkdir(mode=0o700)
    publish(attempt/'started.json',start)
    with (attempt/'stdout.log').open('xb') as out, (attempt/'stderr.log').open('xb') as err:
        captured = capture(argv,cwd,env,spec['mask'],spec['timeout'],out,err,cap)
        for stream in (out,err):
            stream.flush()
            os.fsync(stream.fileno())
    raw, errors = [read(attempt/n,cap) for n in ('stdout.log','stderr.log')]
    result = {'schema':2,'startedSha256':hash_bytes(read(attempt/'started.json',65536)),
              'stdoutSha256':hash_bytes(raw),'stderrSha256':hash_bytes(errors),
              'capture':captured,'proof':proof(captured,raw,spec,parse_report)}
    publish(attempt/'result.json',result)
    return result, True


def public_row(spec, result):
    p,c = result['proof'],result['capture']
    return {'suite':spec['id'],'expected':spec['expected'],'status':p['status'],
            'passed':p['passed'],'failed':p['failed'],'exitCode':c['exitCode'],
            'elapsedMs':c['elapsedMs']}
