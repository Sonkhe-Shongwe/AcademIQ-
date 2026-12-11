"""Synthetic regression tests for ADVF local controller; no owner logs or product tests."""
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

from core import DiagnosticError, digest
from local import (RUNTIME, SOURCE, doctor, legacy_import, plan, preflight,
                   registry, run_batch)

NAMES = ['assessment_records', 'sqlite_store', 'storage_guards', 'response_integration',
         'academic_records', 'module_records', 'source_records', 'revision_records',
         'work_lifecycle', 'academic_lifecycle', 'academic_migration_interruption',
         'academic_migration_custody', 'academic_backup', 'academic_activation',
         'private_backup', 'restore_staging', 'file_custody', 'foundation_readiness']
COUNTS = [17,26,20,29,33,30,17,19,16,17,5,10,20,22,22,21,22,15]


def spec(name, count=1, marker='', mask=0o077):
    return {'id': name, 'expected': count, 'marker': marker, 'mask': mask, 'timeout': 2}


def raw_report(n, fail=False):
    rows = [{'passed': True} for _ in range(n-int(fail))]
    if fail:
        rows.append({'passed': False, 'name': 'public directory rejected before file creation',
                     'error': 'Missing expected exception'})
    return json.dumps({'passed': n-int(fail), 'failed': int(fail), 'results': rows})


class LocalTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.reg = {'source': SOURCE, 'pins': {}, 'suites': [spec(n,c,
                    'P2_ASSESSMENT_FOUNDATION_PASSED' if i==0 else '',
                    0o022 if n in ('storage_guards','file_custody') else 0o077)
                    for i,(n,c) in enumerate(zip(NAMES,COUNTS))]}
        self.reg['pins'] = {p: '0'*40 for p in ['tests/portable/'+n+'.test.cjs' for n in NAMES]
                            + ['synthetic/'+str(i) for i in range(19)]}
        self.first, self.second = self.root/'first.log', self.root/'second.log'
        self.first.write_text('\n'.join(['SOURCE_PIN_OK '+p for p in sorted(self.reg['pins'])]+
            ['P2_RUNTIME '+json.dumps(RUNTIME), '===== assessment_records.test.cjs =====']+
            ['PASS synthetic '+str(i) for i in range(17)]+['P2_ASSESSMENT_FOUNDATION_PASSED 17',
            'SUITE_PASSED assessment_records.test.cjs 17','===== sqlite_store.test.cjs =====',
            raw_report(26),'SUITE_PASSED sqlite_store.test.cjs 26','===== storage_guards.test.cjs =====',
            raw_report(20,True),'P2_INTEGRATED_STOP SUITE_FAILED storage_guards.test.cjs','P2_WSL_EXIT 1'])+'\n')
        self.second.write_text('\n'.join(['P2_RETAINED_SOURCE_PINS 37','P2_RUNTIME '+json.dumps(RUNTIME),
            'P2_UMASK_PROOF 077 700','P2_UMASK_PROOF 022 755','P2_PRIOR_SUITES_RETAINED 43',
            '===== storage_guards.test.cjs ===== mask=022',raw_report(20),
            'SUITE_PASSED storage_guards.test.cjs 20','===== response_integration.test.cjs ===== mask=077',
            raw_report(29),'P2_RESUME_STOP PASS_COUNT_MISMATCH response_integration.test.cjs',
            'P2_WSL_EXIT 1'])+'\n')

    def tearDown(self):
        self.tmp.cleanup()

    def test_registry_validation(self):
        p=self.root/'registry.json'
        p.write_text(json.dumps(self.reg))
        self.assertEqual(registry(p),self.reg)
        self.reg['suites'][2]['mask']=0o077
        p.write_text(json.dumps(self.reg))
        with self.assertRaisesRegex(DiagnosticError,'REGISTRY_MASK'):
            registry(p)

    def test_legacy_missing_chain_is_explicit_not_fabricated(self):
        hashes=[digest(self.first),digest(self.second)]
        r=legacy_import(self.first,self.second,self.reg)
        self.assertEqual(r['count'],92)
        self.assertEqual(r['provenance'],'OWNER_PROVENANCE_REQUIRED')
        self.assertFalse(r['chainPresent'])
        self.assertEqual(r['logsSha256'],hashes)
        self.assertEqual([digest(self.first),digest(self.second)],hashes)

    def test_legacy_present_chain_must_match(self):
        original=self.second.read_text()
        self.second.write_text('P2_PRIOR_LOG_VERIFIED '+digest(self.first)+'\n'+original)
        self.assertTrue(legacy_import(self.first,self.second,self.reg)['chainPresent'])
        self.second.write_text('P2_PRIOR_LOG_VERIFIED '+'0'*64+'\n'+original)
        with self.assertRaisesRegex(DiagnosticError,'CHAIN_MISMATCH'):
            legacy_import(self.first,self.second,self.reg)

    def test_legacy_actual_reports_not_summary_only(self):
        self.second.write_text(self.second.read_text().replace(raw_report(29),raw_report(28)))
        with self.assertRaisesRegex(DiagnosticError,'REPORT_MISMATCH'):
            legacy_import(self.first,self.second,self.reg)

    def test_legacy_source_runtime_and_order(self):
        original=self.first.read_text()
        for old,new,code in [('SOURCE_PIN_OK synthetic/0','SOURCE_PIN_OK synthetic/x','SOURCE_MARKERS'),
                             ('v22.16.0','v22.15.0','RUNTIME'),
                             ('===== sqlite_store.test.cjs =====','===== extra.test.cjs =====','SEQUENCE')]:
            self.first.write_text(original.replace(old,new))
            with self.assertRaisesRegex(DiagnosticError,code):
                legacy_import(self.first,self.second,self.reg)

    def test_plan_retained_and_bounds(self):
        p=plan(self.reg['suites'],dict(zip(NAMES[:4],COUNTS[:4])),180)
        self.assertEqual((p['retained'],p['remainingChecks'],len(p['remaining'])),(92,269,14))
        with self.assertRaisesRegex(DiagnosticError,'BUDGET_LIMIT'):
            plan(self.reg['suites'],{},301)
        with self.assertRaisesRegex(DiagnosticError,'RETAINED_COUNT'):
            plan(self.reg['suites'],{'assessment_records':99},60)

    def batch(self, specs, texts, budget=30, max_suites=14, binding=None):
        commands={s['id']:[sys.executable,'-c',t] for s,t in zip(specs,texts)}
        return run_batch(self.root,specs,binding or {'synthetic':1},commands,self.root,
                         dict(os.environ),budget,max_suites)

    def test_batch_checkpoints_and_resumes_without_replay(self):
        specs=[spec('a'),spec('b')]
        texts=['print('+repr(raw_report(1))+')']*2
        first=self.batch(specs,texts,max_suites=1)
        self.assertEqual((first['status'],first['launched']),('BUDGET_CHECKPOINT',1))
        prior=digest(self.root/'a'/'result.json')
        second=self.batch(specs,texts)
        self.assertEqual((second['status'],second['launched']),('COMPLETE',1))
        self.assertEqual(digest(self.root/'a'/'result.json'),prior)
        self.assertEqual(self.batch(specs,texts)['launched'],0)

    def test_count_review_does_not_stop_independent_suite_or_earn_pass(self):
        specs=[spec('a'),spec('b')]
        result=self.batch(specs,['print('+repr(raw_report(2))+')','print('+repr(raw_report(1))+')'])
        self.assertEqual(result['status'],'COUNT_RECONCILIATION_REQUIRED')
        self.assertEqual([x['status'] for x in result['rows']],['COUNT_REVIEW','PASS'])
        self.assertEqual(self.batch(specs,['print('+repr(raw_report(2))+')','print('+repr(raw_report(1))+')'])['status'],
                         'RECONCILIATION_REQUIRED')

    def test_failed_suite_stops_and_never_retries(self):
        specs=[spec('a'),spec('b')]
        texts=['print('+repr(raw_report(1,True))+');raise SystemExit(1)','raise SystemExit(0)']
        result=self.batch(specs,texts)
        self.assertEqual(result['status'],'SUITE_STOP')
        self.assertFalse((self.root/'b').exists())
        self.assertEqual(self.batch(specs,texts)['status'],'RECONCILIATION_REQUIRED')

    def test_budget_refuses_new_launch(self):
        result=self.batch([spec('a')],['raise SystemExit(1)'],budget=6)
        self.assertEqual((result['status'],result['launched']),('BUDGET_CHECKPOINT',0))
        self.assertFalse((self.root/'a').exists())

    def test_changed_binding_invalidates_reuse(self):
        specs=[spec('a')]; texts=['print('+repr(raw_report(1))+')']
        self.batch(specs,texts)
        with self.assertRaisesRegex(DiagnosticError,'BINDING_CHANGED'):
            self.batch(specs,texts,binding={'changed':1})

    def test_preflight_failure_receipt_is_not_overwritten(self):
        with patch('local.doctor',side_effect=DiagnosticError('RUNTIME_MISSING')):
            result=preflight(self.root,self.reg,self.first,self.second,self.root)
        self.assertEqual(result,{'status':'PREFLIGHT_STOP','error':'RUNTIME_MISSING'})
        prior=digest(self.root/'preflight.json')
        with self.assertRaisesRegex(DiagnosticError,'PREFLIGHT_EXISTS'):
            preflight(self.root,self.reg,self.first,self.second,self.root)
        self.assertEqual(digest(self.root/'preflight.json'),prior)

    def test_doctor_binding_and_runtime_refusal(self):
        candidate=self.root/'p2-assessment-001-source'; candidate.mkdir(mode=0o700)
        qa=self.root/'qa'; qa.mkdir(mode=0o700)
        node=self.root/'node-v22.16.0-linux-x64/bin/node'; node.parent.mkdir(parents=True)
        node.write_bytes(b'synthetic'); node.chmod(0o700)
        p=candidate/'source';p.write_bytes(b'abc')
        reg={**self.reg,'pins':{'source':hashlib.sha1(b'blob 3\0abc').hexdigest()}}
        with patch('local.subprocess.check_output',return_value=json.dumps(RUNTIME).encode()):
            self.assertEqual(doctor(self.root,reg)['nodeSha256'],digest(node))
        with patch('local.subprocess.check_output',return_value=b'{}'):
            with self.assertRaisesRegex(DiagnosticError,'RUNTIME_PIN'):
                doctor(self.root,reg)


if __name__=='__main__':
    unittest.main(verbosity=2)
