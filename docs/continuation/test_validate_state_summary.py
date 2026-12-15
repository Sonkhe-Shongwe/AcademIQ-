"""Synthetic, no-write checks for the continuation validator CLI modes."""
import contextlib
import copy
import hashlib
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
import validate_state as v


def seal(s):
    s['integrity']['canonicalSha256'] = hashlib.sha256(json.dumps(
        {k: x for k, x in s.items() if k != 'integrity'}, sort_keys=True,
        separators=(',', ':'), ensure_ascii=True).encode()).hexdigest()


class StartupTests(unittest.TestCase):
    def setUp(self):
        pkg = {'id': 'A6', 'title': 'fixture', 'status': 'in_progress'}
        self.state = {
            'repositoryIdentity': {'id': 'academiq-1489848071', 'remoteUrl': 'https://github.com/Sonkhe-Shongwe/AcademIQ-.git', 'defaultBranch': 'main', 'visibility': 'public'},
            'currentPhase': {'id': 'A6', 'status': 'in_progress'}, 'activePackage': pkg,
            'phases': [{'id': 'A6', 'status': 'in_progress', 'packages': [pkg]}],
            'authorization': {'authorizedPhases': ['A6'], 'nextAuthorizedPackage': {'id': 'A6', 'phase': 'A6', 'title': 'fixture', 'authorizationRequired': True, 'prerequisites': ['scope required'] * 100}, 'approvalRequiredFor': ['target effects']},
            'requirementsAndAcceptance': {'specRefs': ['AGENTS.md'], 'acceptanceCriteriaRef': None},
            'architectureAndDecisions': {'architectureRef': None, 'decisionRegisterRef': None},
            'historicalContextRefs': [], 'artifacts': [], 'existingGovernance': {'preservedFiles': ['AGENTS.md']},
            'verification': {'status': 'pending', 'evidenceSummary': 'STOP', 'unexecutedChecks': ['acceptance'], 'sourceRevision': {'sourceTreeSha256': '0' * 64}},
            'blockers': [{'id': 'blocker'}], 'interruptedOperation': {'operationId': 'EV-fixture'},
            'nextAuthorizedAction': 'inspect only', 'branchOwnership': {'ownerAgent': 'unassigned'},
            'integrity': {'canonicalSha256': ''},
        }
        seal(self.state)

    def invoke(self, *args):
        # Minimal synthetic schema; no repository files or local workspaces are changed.
        def read(path, **kwargs):
            if path.name == 'state.schema.json':
                return '{"type":"object","required":["authorization"]}'
            if path.name == 'CONTINUATION_STATE.json':
                return json.dumps(self.state)
            raise AssertionError('unexpected read')
        out = io.StringIO()
        with patch.object(Path, 'read_text', read), patch.object(Path, 'is_file', lambda p: p.name == 'AGENTS.md'), patch.object(sys, 'argv', ['validate_state.py', *args]), contextlib.redirect_stdout(out):
            code = v.main()
        return code, json.loads(out.getvalue())

    def test_summary_preserves_routing(self):
        before = copy.deepcopy(self.state)
        code, out = self.invoke('--startup-summary')
        self.assertEqual(code, 0)
        self.assertTrue(out['valid'] and out['summaryOnly'])
        for key in ('blockers', 'interruptedOperation', 'nextAuthorizedAction', 'branchOwnership'):
            self.assertEqual(out[key], before[key])
        self.assertTrue(out['authorization']['nextAuthorizedPackage']['authorizationRequired'])
        self.assertEqual(out['authorization']['approvalRequiredFor'], ['target effects'])
        self.assertEqual(out['authorization']['prerequisiteCount'], 100)
        self.assertNotIn('prerequisites', out['authorization']['nextAuthorizedPackage'])
        self.assertEqual(self.state, before)

    def test_full_startup(self):
        code, out = self.invoke('--startup')
        self.assertEqual(code, 0)
        self.assertEqual(out['authorization'], self.state['authorization'])
        self.assertNotIn('summaryOnly', out)

    def test_default(self):
        code, out = self.invoke()
        self.assertEqual(code, 0)
        self.assertEqual(set(out), {'valid', 'scope'})

    def test_digest_failure(self):
        self.state['nextAuthorizedAction'] = 'tampered'
        code, out = self.invoke('--startup-summary')
        self.assertEqual(code, 1)
        self.assertFalse(out['valid'])
        self.assertNotIn('summaryOnly', out)

    def test_missing_reference(self):
        self.state['requirementsAndAcceptance']['specRefs'] = ['missing.md']
        seal(self.state)
        code, out = self.invoke('--startup-summary')
        self.assertEqual(code, 1)
        self.assertFalse(out['valid'])

    def test_schema_failure(self):
        del self.state['authorization']
        seal(self.state)
        code, out = self.invoke('--startup-summary')
        self.assertEqual(code, 1)
        self.assertFalse(out['valid'])

    def test_modes_exclusive(self):
        with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as e:
            self.invoke('--startup', '--startup-summary')
        self.assertEqual(e.exception.code, 2)


if __name__ == '__main__':
    unittest.main(verbosity=2)
