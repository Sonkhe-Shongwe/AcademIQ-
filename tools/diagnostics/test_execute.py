"""Full execute() synthetic companion integration; no product source or owner logs."""
import fcntl
import hashlib
import json
import os
from pathlib import Path
import shutil
import tempfile
import unittest
from unittest.mock import patch
import p2_batch as runner
import local
from core import DiagnosticError
from admission import AdmissionError, RETAINED

HERE = Path(__file__).absolute().parent
NODE = Path(shutil.which('node')).resolve()


def blob(raw):
    return hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()


def report(n, bad=False):
    rows = [{'passed': True} for _ in range(n)]
    if bad:
        rows.append({'passed': False, 'name': 'public directory rejected before file creation',
                     'error': 'Missing expected exception'})
    return json.dumps({'passed': n, 'failed': int(bad), 'results': rows})


class ExecuteTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.home = Path(self.temp.name)
        self.root = self.home/'.academiq-p1-verification'
        self.root.mkdir(mode=0o700)
        self.tools = self.root/'diagnostics/runner-0163'
        self.receipts = self.root/'diagnostics/preflight-0158'
        for p in (self.root/'diagnostics', self.tools, self.receipts, self.root/'qa'):
            p.mkdir(mode=0o700)
        for name in (*runner.TOOL_PINS, 'p2_batch.py'):
            if name != 'p2_registry.json':
                shutil.copyfile(HERE/name, self.tools/name)
        self.candidate = self.root/'p2-assessment-001-source'
        self.candidate.mkdir(mode=0o700)
        (self.candidate/'tests').mkdir(mode=0o700)
        (self.candidate/'tests/portable').mkdir(mode=0o700)
        self.specs = [dict(id=k, expected=n, marker='DONE' if i==0 else '',
                           mask=18 if k=='storage_guards' else 63, timeout=2)
                      for i,(k,n) in enumerate(RETAINED.items())]
        self.specs += [dict(id='pending'+str(i), expected=19 if i<13 else 22,
                            marker='', mask=63, timeout=2) for i in range(14)]
        pins = {}
        for i,s in enumerate(self.specs):
            rel='tests/portable/'+s['id']+'.test.cjs'
            code='process.exit(97);' if i<4 else 'console.log('+json.dumps(report(s['expected']))+');'
            p=self.candidate/rel
            p.write_text(code)
            pins[rel]=blob(p.read_bytes())
        for i in range(19):
            rel='synthetic'+str(i)+'.json'
            (self.candidate/rel).write_text('{}')
            pins[rel]=blob(b'{}')
        self.reg={'source':local.SOURCE,'pins':pins,'suites':self.specs}
        regfile=self.tools/'p2_registry.json'
        regfile.write_text(json.dumps(self.reg))
        self.node=self.root/'node-v22.16.0-linux-x64/bin/node'
        self.node.parent.parent.mkdir(mode=0o700)
        self.node.parent.mkdir(mode=0o700)
        # Use the actual existing Node executable, not a version stub.
        shutil.copy2(NODE,self.node)
        self.repo=self.home/'repo'
        self.repo.mkdir(mode=0o700)
        self.prior=[]
        for n in ('0153','0154'):
            p=self.repo/'.academiq-local/p2-portable'/('handoff-'+n)/'verification.log'
            p.parent.mkdir(parents=True,mode=0o700)
            self.prior.append(p)
        runtime='P2_RUNTIME '+json.dumps(local.RUNTIME)
        x=['SOURCE_PIN_OK '+p for p in sorted(pins)]+[runtime,
            '===== assessment_records.test.cjs =====',*['PASS item']*17,'DONE 17',
            'SUITE_PASSED assessment_records.test.cjs 17','===== sqlite_store.test.cjs =====',
            report(26),'SUITE_PASSED sqlite_store.test.cjs 26','===== storage_guards.test.cjs =====',
            report(19,True),'P2_INTEGRATED_STOP SUITE_FAILED storage_guards.test.cjs','P2_WSL_EXIT 1']
        y=[runtime,'P2_RETAINED_SOURCE_PINS 37','P2_PRIOR_SUITES_RETAINED 43',
           'P2_UMASK_PROOF 077 700','P2_UMASK_PROOF 022 755',
           '===== storage_guards.test.cjs ===== mask=022',report(20),'SUITE_PASSED storage_guards.test.cjs 20',
           '===== response_integration.test.cjs ===== mask=077',report(29),
           'P2_RESUME_STOP PASS_COUNT_MISMATCH response_integration.test.cjs','P2_WSL_EXIT 1']
        for p,lines in zip(self.prior,(x,y)):
            p.write_text('\n'.join(lines)+'\n')
        self.work=self.root/'qa'/runner.RUN
        # Only the fixture registry pin differs; all five Python dependencies are exact.
        for obj,name,value in ((Path,'home',lambda:self.home),(runner,'__file__',str(self.tools/'p2_batch.py')),
                               (runner,'TOOL_PINS',{**runner.TOOL_PINS,'p2_registry.json':blob(regfile.read_bytes())})):
            mock=patch.object(obj,name,value)
            mock.start();self.addCleanup(mock.stop)
        receipt={'status':'READY_FOR_REVIEW','doctor':local.doctor(self.root,self.reg),
                 'legacy':local.legacy_import(*self.prior,self.reg)}
        (self.receipts/'preflight.json').write_text(json.dumps(receipt))

    def test_status_no_creation(self):
        result=runner.execute(self.repo,'status',1)
        self.assertEqual((result['status'],result['retained'],result['remainingChecks'],result['launched']),('PENDING',92,269,0))
        self.assertFalse(self.work.exists())

    def test_run_budget_and_status(self):
        result=runner.execute(self.repo,'run',1)
        self.assertEqual((result['status'],result['launched']),('BUDGET_CHECKPOINT',0))
        self.assertEqual(runner.execute(self.repo,'status',1)['status'],'PENDING')
        self.assertEqual(list((self.work/'attempts').iterdir()),[])

    def test_changed_legacy(self):
        p=self.prior[1]
        p.write_bytes(p.read_bytes().replace(b'P2_WSL_EXIT 1',b'\nP2_WSL_EXIT 1'))
        with self.assertRaisesRegex(AdmissionError,'PREFLIGHT_BINDING_CHANGED'):
            runner.execute(self.repo,'status',1)
        self.assertFalse(self.work.exists())

    def test_tool_pin_refusal(self):
        p=self.tools/'core.py';p.write_bytes(p.read_bytes()+b'\n')
        with self.assertRaisesRegex(RuntimeError,'TOOL_PIN'):
            runner.execute(self.repo,'status',1)

    def test_lock_refusal(self):
        runner.execute(self.repo,'run',1)
        with (self.work/'lock').open('rb') as lock:
            fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
            with self.assertRaises(BlockingIOError):
                runner.execute(self.repo,'status',1)

    def test_full_synthetic_execution_and_reuse(self):
        r=runner.execute(self.repo,'run',120)
        self.assertEqual((r['status'],r['launched'],r['passed'],r['remainingChecks']),('COMPLETE',14,269,0))
        self.assertEqual([x['suite'] for x in r['rows']],[s['id'] for s in self.specs[4:]])
        again=runner.execute(self.repo,'status',120)
        self.assertEqual((again['status'],again['launched'],again['passed']),('COMPLETE',0,269))
        self.assertEqual(again['rows'],r['rows'])

if __name__=='__main__':
    unittest.main()
