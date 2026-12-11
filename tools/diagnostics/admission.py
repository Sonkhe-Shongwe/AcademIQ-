"""ADVF P2 admission: bind reviewed legacy evidence; never launch product tests."""
import hashlib
import json
import re

RETAINED = {'assessment_records': 17, 'sqlite_store': 26,
            'storage_guards': 20, 'response_integration': 29}
SOURCE = '9b226f8a25d17ccf342dadb48a0d9fbc9a0535be'


class AdmissionError(RuntimeError):
    pass


def require(condition, code):
    if not condition:
        raise AdmissionError(code)


def fingerprint(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(',', ':'),
                                     ensure_ascii=True).encode()).hexdigest()


def admit(receipt, current, registry):
    """Caller supplies existing private receipt and fresh read-only doctor/import.

    EV-0161 records owner attestation, not a recovered machine hash chain.
    No arbitrary commands, filesystem writes, or execution authority here.
    """
    require(receipt == current, 'PREFLIGHT_BINDING_CHANGED')
    require(receipt.get('status') == 'READY_FOR_REVIEW', 'PREFLIGHT_NOT_READY')
    doctor, legacy = receipt['doctor'], receipt['legacy']
    require(doctor.get('status') == 'READY' and doctor.get('source') == SOURCE and
            legacy.get('source') == SOURCE and registry.get('source') == SOURCE,
            'SOURCE_IDENTITY')
    reg_hash = fingerprint(registry)
    pins, suites = registry['pins'], registry['suites']
    require(len(pins) == doctor.get('sourcePins') == 37 and
            doctor.get('sourceFingerprint') == fingerprint(pins) and
            doctor.get('registryFingerprint') == legacy.get('registry') == reg_hash,
            'REGISTRY_BINDING')
    require(doctor.get('runtime') == {'node': 'v22.16.0', 'sqlite': '3.49.1',
                                      'platform': 'linux'}, 'RUNTIME_IDENTITY')
    require(isinstance(doctor.get('nodeSha256'), str) and
            re.fullmatch('[0-9a-f]{64}', doctor['nodeSha256']) and doctor.get('python'),
            'RUNTIME_BINDING')
    logs = legacy.get('logsSha256')
    require(isinstance(logs, list) and len(logs) == 2 and
            all(isinstance(h, str) and re.fullmatch('[0-9a-f]{64}', h) for h in logs),
            'LOG_BINDING')
    require(legacy.get('provenance') == 'OWNER_PROVENANCE_REQUIRED' and
            legacy.get('chainPresent') is False, 'PROVENANCE_MODE')
    expected = {k: {'status': 'PASS', 'passed': n, 'failed': 0}
                for k, n in RETAINED.items()}
    require(legacy.get('candidateRetained') == expected and legacy.get('count') == 92,
            'RETAINED_REPORTS')
    ids = [s['id'] for s in suites]
    require(len(ids) == len(set(ids)) == 18 and ids[:4] == list(RETAINED) and
            all(type(s['expected']) is int and s['expected'] > 0 for s in suites) and
            sum(s['expected'] for s in suites) == 361 and
            all(s['expected'] == RETAINED[s['id']] for s in suites[:4]), 'SUITE_INVENTORY')
    remaining = suites[4:]
    require(len(remaining) == 14 and sum(s['expected'] for s in remaining) == 269,
            'REMAINING_INVENTORY')
    return {'status': 'ADMISSION_PLAN_ONLY', 'source': SOURCE,
            'provenance': 'OWNER_ATTESTED_EV_0161', 'chainPresent': False,
            'binding': fingerprint(receipt), 'retained': 92,
            'remainingChecks': 269, 'remaining': [s['id'] for s in remaining]}
