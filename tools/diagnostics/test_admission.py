import copy
import unittest
from admission import admit, AdmissionError, fingerprint, RETAINED, SOURCE


class AdmissionTests(unittest.TestCase):
    def setUp(self):
        self.reg = {'source': SOURCE, 'pins': {str(i): 'a'*40 for i in range(37)},
                    'suites': [{'id': k, 'expected': n} for k, n in RETAINED.items()] +
                    [{'id': 'pending'+str(i), 'expected': 19 if i < 13 else 22}
                     for i in range(14)]}
        self.receipt = {'status': 'READY_FOR_REVIEW', 'doctor': {
            'status': 'READY', 'source': SOURCE, 'sourcePins': 37,
            'sourceFingerprint': fingerprint(self.reg['pins']),
            'registryFingerprint': fingerprint(self.reg), 'runtime': {
                'node': 'v22.16.0', 'sqlite': '3.49.1', 'platform': 'linux'},
            'nodeSha256': 'a'*64, 'python': '3.12.3'}, 'legacy': {
            'source': SOURCE, 'registry': fingerprint(self.reg), 'count': 92,
            'logsSha256': ['b'*64, 'c'*64], 'chainPresent': False,
            'provenance': 'OWNER_PROVENANCE_REQUIRED', 'candidateRetained': {
                k: {'status': 'PASS', 'passed': n, 'failed': 0} for k, n in RETAINED.items()}}}

    def test_plan_excludes_retained(self):
        p = admit(self.receipt, copy.deepcopy(self.receipt), self.reg)
        self.assertEqual((p['retained'], p['remainingChecks'], len(p['remaining'])), (92, 269, 14))
        self.assertFalse(set(p['remaining']) & set(RETAINED))
        self.assertFalse(p['chainPresent'])
        self.assertEqual(p['status'], 'ADMISSION_PLAN_ONLY')

    def test_changed_log(self):
        current = copy.deepcopy(self.receipt)
        current['legacy']['logsSha256'][0] = 'd'*64
        with self.assertRaisesRegex(AdmissionError, 'PREFLIGHT_BINDING_CHANGED'):
            admit(self.receipt, current, self.reg)

    def test_changed_runtime(self):
        current = copy.deepcopy(self.receipt)
        current['doctor']['nodeSha256'] = 'f'*64
        with self.assertRaisesRegex(AdmissionError, 'PREFLIGHT_BINDING_CHANGED'):
            admit(self.receipt, current, self.reg)

    def test_changed_registry(self):
        self.reg['pins']['0'] = 'b'*40
        with self.assertRaisesRegex(AdmissionError, 'REGISTRY_BINDING'):
            admit(self.receipt, self.receipt, self.reg)

    def test_fabricated_chain(self):
        self.receipt['legacy']['chainPresent'] = True
        with self.assertRaisesRegex(AdmissionError, 'PROVENANCE_MODE'):
            admit(self.receipt, self.receipt, self.reg)

    def test_failed_retained(self):
        self.receipt['legacy']['candidateRetained']['sqlite_store']['failed'] = 1
        with self.assertRaisesRegex(AdmissionError, 'RETAINED_REPORTS'):
            admit(self.receipt, self.receipt, self.reg)

    def test_bad_count(self):
        self.receipt['legacy']['count'] = 91
        with self.assertRaisesRegex(AdmissionError, 'RETAINED_REPORTS'):
            admit(self.receipt, self.receipt, self.reg)

    def test_duplicate_suite(self):
        self.reg['suites'][-1]['id'] = self.reg['suites'][-2]['id']
        h = fingerprint(self.reg)
        self.receipt['doctor']['registryFingerprint'] = self.receipt['legacy']['registry'] = h
        with self.assertRaisesRegex(AdmissionError, 'SUITE_INVENTORY'):
            admit(self.receipt, self.receipt, self.reg)


if __name__ == '__main__':
    unittest.main()
