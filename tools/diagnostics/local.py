"""ADVF: bounded POSIX batch controller and legacy evidence importer.
No network, arbitrary shell, or automatic publication. Windows host bridge separate.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time

from core import (DiagnosticError, digest, fingerprint, need, parse_report,
                  plain, private_dir, reconcile, report, run_suite, spec_check,
                  verify_pins, write_once)

RUNTIME = {'node': 'v22.16.0', 'sqlite': '3.49.1', 'platform': 'linux'}
SOURCE = '9b226f8a25d17ccf342dadb48a0d9fbc9a0535be'
MAX_LOG = 2 * 1024 * 1024


def registry(path):
    plain(path)
    data = json.loads(path.read_bytes())
    need(set(data) == {'source', 'pins', 'suites'} and data['source'] == SOURCE,
         'REGISTRY_SCHEMA')
    pins, specs = data['pins'], data['suites']
    need(len(pins) == 37 and len(specs) == 18 and sum(s['expected'] for s in specs) == 361,
         'REGISTRY_INVENTORY')
    ids = []
    for s in specs:
        spec_check(s)
        ids.append(s['id'])
        need('tests/portable/' + s['id'] + '.test.cjs' in pins, 'REGISTRY_TEST_PIN')
        need(s['mask'] == (0o022 if s['id'] in ('storage_guards', 'file_custody') else 0o077),
             'REGISTRY_MASK')
    need(len(set(ids)) == len(ids) and ids[:4] == ['assessment_records', 'sqlite_store',
         'storage_guards', 'response_integration'], 'REGISTRY_ORDER')
    return data


def log_bytes(path):
    plain(path)
    need(path.is_file() and path.stat().st_size <= MAX_LOG, 'LEGACY_LOG_SIZE')
    raw = path.read_bytes()
    need(len(raw) <= MAX_LOG, 'LEGACY_LOG_SIZE')
    return raw


def legacy_import(first, second, reg):
    """Reparse original reports, not just console summaries. No invented hash chain."""
    a, b = log_bytes(first), log_bytes(second)
    x, y = [v.decode('utf-8-sig').splitlines() for v in (a, b)]
    h1, h2 = [hashlib.sha256(v).hexdigest() for v in (a, b)]
    specs = reg['suites'][:4]
    names = [s['id'] + '.test.cjs' for s in specs]
    need([l for l in x if l.startswith('SOURCE_PIN_OK ')] ==
         ['SOURCE_PIN_OK ' + p for p in sorted(reg['pins'])], 'LEGACY_SOURCE_MARKERS')
    for lines in (x, y):
        records = [json.loads(l[len('P2_RUNTIME '):]) for l in lines if l.startswith('P2_RUNTIME ')]
        need(records == [RUNTIME], 'LEGACY_RUNTIME')
        need(lines and lines[-1] == 'P2_WSL_EXIT 1', 'LEGACY_EXIT')
    heads = ['===== ' + n + ' =====' for n in names]
    first_heads = heads[:3]
    second_heads = [heads[2] + ' mask=022', heads[3] + ' mask=077']
    need([l for l in x if l.startswith('===== ')] == first_heads and
         [l for l in y if l.startswith('===== ')] == second_heads, 'LEGACY_SEQUENCE')
    need([l for l in x if l.startswith('SUITE_PASSED ')] ==
         ['SUITE_PASSED ' + names[0] + ' 17', 'SUITE_PASSED ' + names[1] + ' 26'] and
         [l for l in y if l.startswith('SUITE_PASSED ')] == ['SUITE_PASSED ' + names[2] + ' 20'],
         'LEGACY_PASS_MARKERS')
    need('P2_INTEGRATED_STOP SUITE_FAILED storage_guards.test.cjs' in x and
         'P2_RESUME_STOP PASS_COUNT_MISMATCH response_integration.test.cjs' in y and
         all(l in y for l in ('P2_RETAINED_SOURCE_PINS 37', 'P2_PRIOR_SUITES_RETAINED 43',
                             'P2_UMASK_PROOF 077 700', 'P2_UMASK_PROOF 022 755')), 'LEGACY_STOP')
    chain = [l for l in y if l.startswith('P2_PRIOR_LOG_VERIFIED ')]
    need(not chain or chain == ['P2_PRIOR_LOG_VERIFIED ' + h1], 'LEGACY_CHAIN_MISMATCH')

    def section(lines, headings, i):
        start = lines.index(headings[i]) + 1
        end = lines.index(headings[i+1]) if i+1 < len(headings) else len(lines)
        return '\n'.join(lines[start:end]).strip()

    def proof(lines, headings, i, spec):
        body = section(lines, headings, i)
        if spec['marker']:
            return parse_report(body.encode(), spec), None
        obj, _ = json.JSONDecoder().raw_decode(body)
        return parse_report(json.dumps(obj).encode(), spec), obj

    results = [proof(x, first_heads, i, specs[i])[0] for i in range(2)]
    failed, obj = proof(x, first_heads, 2, specs[2])
    errors = [row for row in obj['results'] if row['passed'] is False]
    need(failed == {'status': 'TEST_FAILED', 'passed': 19, 'failed': 1} and len(errors) == 1 and
         errors[0]['name'] == 'public directory rejected before file creation' and
         'Missing expected exception' in errors[0]['error'], 'LEGACY_FAILURE_MISMATCH')
    results += [proof(y, second_heads, i, specs[i+2])[0] for i in range(2)]
    need(all(result == {'status': 'PASS', 'passed': spec['expected'], 'failed': 0}
             for spec, result in zip(specs, results)), 'LEGACY_REPORT_MISMATCH')
    need(log_bytes(first) == a and log_bytes(second) == b, 'LEGACY_LOG_CHANGED')
    return {'schema': 1, 'source': reg['source'], 'registry': fingerprint(reg),
            'logsSha256': [h1, h2], 'chainPresent': bool(chain),
            'provenance': 'CHAIN_PRESENT' if chain else 'OWNER_PROVENANCE_REQUIRED',
            'candidateRetained': dict(zip([s['id'] for s in specs], results)), 'count': 92}


def runtime_env(node, qa):
    return {'PATH': str(node.parent) + ':/usr/bin:/bin', 'HOME': str(Path.home()),
            'LANG': 'C.UTF-8', 'TZ': 'UTC', 'TMPDIR': str(qa), 'ACADEMIQ_QA_ROOT': str(qa)}


def doctor(root, reg):
    private_dir(root)
    candidate, qa = root/'p2-assessment-001-source', root/'qa'
    private_dir(qa)
    source = verify_pins(candidate, reg['pins'])
    node = root/'node-v22.16.0-linux-x64/bin/node'
    plain(node)
    need(node.is_file() and os.access(node, os.X_OK), 'RUNTIME_MISSING')
    need(shutil.disk_usage(qa).free >= 256 * 1024 * 1024, 'DISK_RESERVE')
    raw = subprocess.check_output([str(node), '-p',
        'JSON.stringify({node:process.version,sqlite:process.versions.sqlite,platform:process.platform})'],
        cwd=candidate, env=runtime_env(node, qa), timeout=10)
    need(json.loads(raw) == RUNTIME, 'RUNTIME_PIN')
    return {'status': 'READY', 'source': reg['source'], 'sourcePins': len(reg['pins']),
            'sourceFingerprint': source, 'registryFingerprint': fingerprint(reg),
            'runtime': RUNTIME, 'nodeSha256': digest(node), 'python': sys.version.split()[0]}


def plan(specs, retained, budget, max_suites=14):
    """Conservative selection: all unproven suites, fixed order and full source binding."""
    need(type(budget) is int and 1 <= budget <= 300 and type(max_suites) is int and
         1 <= max_suites <= 18, 'BUDGET_LIMIT')
    ids = [s['id'] for s in specs]
    need(set(retained) <= set(ids) and all(retained[k] == next(s['expected'] for s in specs
         if s['id'] == k) for k in retained), 'RETAINED_COUNT')
    return {'retained': sum(retained.values()), 'remaining': [s['id'] for s in specs
            if s['id'] not in retained], 'remainingChecks': sum(s['expected'] for s in specs
            if s['id'] not in retained), 'budgetSeconds': budget, 'maxSuites': max_suites}


def run_batch(parent, specs, binding, commands, cwd, env, budget, max_suites=14):
    """Trusted adapter API. Reuse only exact PASS receipts; never retry failed/unknown IDs.
    Budget covers suite scheduling; reserve five seconds for receipt IO between suites.
    """
    private_dir(parent)
    plan(specs, {}, budget, max_suites)
    need(len({s['id'] for s in specs}) == len(specs) and set(commands) == {s['id'] for s in specs},
         'BATCH_INVENTORY')
    end = time.monotonic() + budget
    rows = []
    launched = 0
    reason = 'COMPLETE'
    for spec in specs:
        spec_check(spec)
        attempt = parent/spec['id']
        argv = commands[spec['id']]
        if os.path.lexists(attempt):
            result = reconcile(attempt, spec, binding, argv)
            if result['status'] != 'PASS':
                rows.append(report(spec, result))
                reason = 'RECONCILIATION_REQUIRED'
                break
        else:
            if launched >= max_suites or time.monotonic() + spec['timeout'] + 5 > end:
                reason = 'BUDGET_CHECKPOINT'
                break
            result = run_suite(parent, spec['id'], spec, binding, argv, cwd, env)
            launched += 1
        rows.append(report(spec, result))
        if result['status'] not in ('PASS', 'COUNT_REVIEW'):
            reason = 'SUITE_STOP'
            break
    if reason == 'COMPLETE' and any(row['status'] != 'PASS' for row in rows):
        reason = 'COUNT_RECONCILIATION_REQUIRED'
    return {'status': reason, 'launched': launched, 'rows': rows}


def preflight(root, reg, first, second, receipt_dir):
    """Create one private immutable-in-practice preflight receipt, even on known failures."""
    private_dir(receipt_dir)
    need(not os.path.lexists(receipt_dir/'preflight.json'), 'PREFLIGHT_EXISTS')
    try:
        result = {'status': 'READY_FOR_REVIEW', 'doctor': doctor(root, reg),
                  'legacy': legacy_import(first, second, reg)}
    except Exception as exc:
        result = {'status': 'PREFLIGHT_STOP', 'error': str(exc) if isinstance(exc, DiagnosticError)
                  else type(exc).__name__}
    write_once(receipt_dir/'preflight.json', result)
    return result


def main():
    parser = argparse.ArgumentParser(description='ADVF POSIX preflight candidate; no product execution CLI')
    parser.add_argument('command', choices=('doctor', 'plan', 'preflight'))
    parser.add_argument('--registry', type=Path, required=True)
    parser.add_argument('--first', type=Path)
    parser.add_argument('--second', type=Path)
    parser.add_argument('--receipt-dir', type=Path)
    args = parser.parse_args()
    os.umask(0o077)
    try:
        reg = registry(args.registry)
        root = Path.home()/'.academiq-p1-verification'
        if args.command == 'doctor':
            result = doctor(root, reg)
        elif args.command == 'plan':
            # No legacy credit until provenance has been reconciled.
            result = plan(reg['suites'], {}, 180)
        else:
            need(all(p is not None for p in (args.first, args.second, args.receipt_dir)), 'PREFLIGHT_ARGUMENTS')
            # Only new, pre-created private receipt directories within approved companion.
            private_dir(root)
            need(args.receipt_dir.parent == root/'diagnostics', 'PREFLIGHT_CUSTODY')
            private_dir(args.receipt_dir.parent)
            result = preflight(root, reg, args.first, args.second, args.receipt_dir)
        print(json.dumps(result, sort_keys=True))
        return 1 if result.get('status') == 'PREFLIGHT_STOP' else 0
    except Exception as exc:
        print(json.dumps({'status': 'STOP', 'error': str(exc) if isinstance(exc, DiagnosticError)
                          else type(exc).__name__}, sort_keys=True))
        return 1


if __name__ == '__main__':
    sys.exit(main())
