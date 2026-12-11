import subprocess
import unittest
from unittest.mock import Mock
import run_bridge as r


def result(n=14):
    rows=[dict(suite=s,expected=c,status='PASS',passed=c,failed=0,exitCode=0,elapsedMs=1)
          for s,c in r.SUITES[:n]]
    count=sum(x['passed'] for x in rows)
    return dict(status='COMPLETE' if n==14 else 'BUDGET_CHECKPOINT',launched=n,
                passed=count,retained=92,remainingChecks=269-count,rows=rows)


def proc(n=37,code=0):
    return subprocess.CompletedProcess([],code,b'',f'Ran {n} tests in 1s\n\nOK\n'.encode())


class RunBridgeTests(unittest.TestCase):
    def test_complete(self):
        self.assertEqual(r.validate(result())['selfTests'],37)

    def test_checkpoint(self):
        self.assertEqual(r.validate(result(2))['remainingChecks'],206)

    def test_reject_wrong_count(self):
        data=result();data['rows'][0]['passed']=34
        with self.assertRaisesRegex(r.Stop,'ROW_PASS'): r.validate(data)

    def test_reject_order(self):
        data=result();data['rows'][0],data['rows'][1]=data['rows'][1],data['rows'][0]
        with self.assertRaisesRegex(r.Stop,'ROW_IDENTITY'): r.validate(data)

    def test_reject_extra_field(self):
        data=result();data['rows'][0]['private']='secret'
        with self.assertRaisesRegex(r.Stop,'ROW_SCHEMA'): r.validate(data)

    def test_failed_selftest_never_runs(self):
        run=Mock(return_value=result())
        for p in (proc(36),proc(code=1)):
            with self.assertRaisesRegex(r.Stop,'SELFTEST_FAILED'): r.run_checked(p,run)
        run.assert_not_called()

    def test_pass_selftest_runs_once(self):
        run=Mock(return_value=result())
        self.assertEqual(r.run_checked(proc(),run)['passed'],269)
        run.assert_called_once_with()

    def test_count_review(self):
        data=result(1);data['rows'][0].update(status='COUNT_REVIEW',passed=34)
        data.update(status='COUNT_REVIEW_REQUIRED',passed=0,remainingChecks=269)
        self.assertEqual(r.validate(data)['status'],'COUNT_REVIEW_REQUIRED')

    def test_failure_stop(self):
        data=result(1);data['rows'][0].update(status='TIMEOUT',passed=None,failed=None,exitCode=-9)
        data.update(status='SUITE_STOP',passed=0,remainingChecks=269)
        self.assertEqual(r.validate(data)['status'],'SUITE_STOP')

if __name__=='__main__': unittest.main()
