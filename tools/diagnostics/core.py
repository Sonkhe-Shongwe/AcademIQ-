"""ADVF v1: local synthetic POSIX execution and evidence primitives; no uploads."""
import hashlib
import json
import os
from pathlib import Path
import re
import signal
import sqlite3
import stat
import subprocess
import time


class DiagnosticError(RuntimeError):
    pass


def need(condition, code):
    if not condition:
        raise DiagnosticError(code)


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), ensure_ascii=True).encode()


def fingerprint(value):
    return hashlib.sha256(canonical(value)).hexdigest()


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def plain(path):
    need(path.is_absolute(), 'ABSOLUTE_PATH_REQUIRED')
    for part in (path, *path.parents):
        need(not part.is_symlink(), 'SYMLINK_REFUSED')
        part.lstat()


def private_dir(path):
    plain(path)
    s = path.stat()
    need(os.name == 'posix' and os.getuid() != 0 and path.is_dir() and
         s.st_uid == os.getuid() and stat.S_IMODE(s.st_mode) == 0o700,
         'PRIVATE_NONROOT_DIRECTORY_REQUIRED')


def verify_pins(root, pins):
    private_dir(root)
    need(bool(pins), 'EMPTY_SOURCE_INVENTORY')
    for name, expected in sorted(pins.items()):
        rel = Path(name)
        need(not rel.is_absolute() and '..' not in rel.parts and
             re.fullmatch(r'[0-9a-f]{40}', expected), 'INVALID_SOURCE_PIN')
        p = root / rel
        plain(p)
        need(p.is_file(), 'SOURCE_NOT_FILE')
        data = p.read_bytes()
        got = hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()
        need(got == expected, 'SOURCE_PIN_MISMATCH')
    return fingerprint(pins)


def sync_dir(path):
    fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def write_once(path, value):
    """Exclusive atomic publication; never replace an earlier receipt."""
    temp = path.with_name('.' + path.name + '.staging')
    fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, 'wb') as out:
        out.write(canonical(value) + b'\n')
        out.flush()
        os.fsync(out.fileno())
    os.link(temp, path)
    sync_dir(path.parent)
    temp.unlink()
    sync_dir(path.parent)


def spec_check(spec):
    need(set(spec) == {'id', 'expected', 'marker', 'mask', 'timeout'}, 'INVALID_SPEC')
    need(re.fullmatch(r'[a-z0-9_]{1,64}', spec['id']) is not None and
         type(spec['expected']) is int and spec['expected'] > 0 and
         isinstance(spec['marker'], str) and
         (not spec['marker'] or re.fullmatch(r'[A-Z0-9_]+', spec['marker'])) and
         spec['mask'] in (0o077, 0o022) and type(spec['timeout']) is int and
         1 <= spec['timeout'] <= 300, 'INVALID_SPEC')


def parse_report(raw, spec):
    """A successful process exit alone is not evidence of passing checks."""
    spec_check(spec)
    try:
        lines = raw.decode('utf-8').splitlines()
        marker = spec['marker']
        if marker:
            matches = [line for line in lines if line.startswith(marker + ' ')]
            need(len(matches) == 1 and matches[0][len(marker)+1:].isascii() and
                 matches[0][len(marker)+1:].isdigit(), 'REPORT_INVALID')
            passed = int(matches[0][len(marker)+1:])
            need(sum(line.startswith('PASS ') for line in lines) == passed, 'REPORT_INVALID')
            failed = 0
        else:
            obj = json.loads(raw)
            passed, failed = obj['passed'], obj['failed']
            rows = obj['results']
            need(type(passed) is int and type(failed) is int and passed >= 0 and failed >= 0 and
                 isinstance(rows, list) and len(rows) == passed + failed and
                 all(type(row['passed']) is bool for row in rows) and
                 sum(row['passed'] for row in rows) == passed, 'REPORT_INVALID')
        need(passed + failed > 0, 'REPORT_INVALID')
    except (ValueError, TypeError, KeyError, UnicodeError) as exc:
        raise DiagnosticError('REPORT_INVALID') from exc
    status = 'TEST_FAILED' if failed else 'PASS' if passed == spec['expected'] else 'COUNT_REVIEW'
    return {'status': status, 'passed': passed, 'failed': failed}


def run_suite(parent, attempt_id, spec, binding, argv, cwd, env):
    """Trusted adapter supplies reviewed argv and binding; no arbitrary user command CLI."""
    private_dir(parent)
    private_dir(cwd)
    spec_check(spec)
    need(re.fullmatch(r'[a-z0-9_-]{1,80}', attempt_id), 'INVALID_ATTEMPT_ID')
    need(isinstance(argv, list) and argv and all(isinstance(x, str) for x in argv) and
         Path(argv[0]).is_absolute(), 'INVALID_COMMAND')
    attempt = parent / attempt_id
    attempt.mkdir(mode=0o700)
    start = {'schema': 1, 'spec': spec, 'binding': fingerprint(binding),
             'command': fingerprint(argv)}
    write_once(attempt / 'started.json', start)
    begun = time.monotonic()
    exit_code = None
    status = 'EXECUTION_ERROR'
    observed = {'passed': None, 'failed': None}
    with (attempt / 'stdout.log').open('xb') as out, (attempt / 'stderr.log').open('xb') as err:
        try:
            proc = subprocess.Popen(argv, cwd=cwd, env=env, stdout=out, stderr=err,
                                    start_new_session=True, umask=spec['mask'])
            try:
                exit_code = proc.wait(timeout=spec['timeout'])
                status = 'PROCESS_COMPLETE' if exit_code == 0 else 'PROCESS_FAILED'
            except subprocess.TimeoutExpired:
                os.killpg(proc.pid, signal.SIGKILL)
                exit_code = proc.wait()
                status = 'TIMEOUT'
        except OSError as exc:
            err.write((type(exc).__name__ + '\n').encode())
        for stream in (out, err):
            stream.flush()
            os.fsync(stream.fileno())
    if status in ('PROCESS_COMPLETE', 'PROCESS_FAILED'):
        try:
            observed = parse_report((attempt / 'stdout.log').read_bytes(), spec)
            status = observed['status'] if exit_code == 0 else (
                'TEST_FAILED' if observed['failed'] else 'PROCESS_FAILED')
        except DiagnosticError:
            if exit_code == 0:
                status = 'REPORT_INVALID'
    result = {'schema': 1, 'startedSha256': digest(attempt / 'started.json'),
              'status': status, 'passed': observed['passed'], 'failed': observed['failed'],
              'exitCode': exit_code, 'elapsedMs': int((time.monotonic()-begun)*1000),
              'stdoutSha256': digest(attempt / 'stdout.log'),
              'stderrSha256': digest(attempt / 'stderr.log')}
    write_once(attempt / 'result.json', result)
    return result


def reconcile(attempt, spec, binding, argv):
    """Never silently replay an incomplete, changed or failed attempt."""
    private_dir(attempt)
    for name in ('started.json', 'result.json', 'stdout.log', 'stderr.log'):
        p = attempt / name
        need(not p.is_symlink(), 'SYMLINK_REFUSED')
        need(p.is_file(), 'INTERRUPTED_OR_MISSING_EVIDENCE')
    start = json.loads((attempt / 'started.json').read_bytes())
    need(start == {'schema': 1, 'spec': spec, 'binding': fingerprint(binding),
                   'command': fingerprint(argv)}, 'EVIDENCE_BINDING_CHANGED')
    result = json.loads((attempt / 'result.json').read_bytes())
    need(result['startedSha256'] == digest(attempt / 'started.json') and
         result['stdoutSha256'] == digest(attempt / 'stdout.log') and
         result['stderrSha256'] == digest(attempt / 'stderr.log'), 'EVIDENCE_HASH_CHANGED')
    if result['status'] == 'PASS':
        proof = parse_report((attempt / 'stdout.log').read_bytes(), spec)
        need(result['exitCode'] == 0 and proof == {'status': 'PASS', 'passed': result['passed'],
             'failed': result['failed']}, 'EVIDENCE_RESULT_CHANGED')
    return result


def report(spec, result):
    """Allowlisted draft, not a publication or acceptance decision."""
    spec_check(spec)
    need(result['status'] in {'PASS', 'COUNT_REVIEW', 'TEST_FAILED', 'PROCESS_FAILED',
         'REPORT_INVALID', 'TIMEOUT', 'EXECUTION_ERROR'}, 'INVALID_RESULT_STATUS')
    fields = ('status', 'passed', 'failed', 'exitCode', 'elapsedMs')
    need(all(result[k] is None or type(result[k]) is int for k in fields[1:]), 'INVALID_RESULT_FIELD')
    return {'suite': spec['id'], 'expected': spec['expected'], **{k: result[k] for k in fields}}


def inspect_closed_sqlite(path, query):
    """Only a closed, exclusive synthetic DB with no WAL/SHM/journal may be read."""
    plain(path)
    need(path.is_file(), 'DATABASE_NOT_FILE')
    sidecars = [Path(str(path) + s) for s in ('-wal', '-shm', '-journal')]
    need(not any(os.path.lexists(p) for p in sidecars), 'DATABASE_SIDECAR_PRESENT')
    before = digest(path)
    db = sqlite3.connect(path.as_uri() + '?mode=ro&immutable=1', uri=True)
    try:
        db.execute('PRAGMA query_only=ON')
        return query(db)
    finally:
        db.close()
        need(not any(os.path.lexists(p) for p in sidecars) and digest(path) == before,
             'DATABASE_READBACK_MUTATION')
