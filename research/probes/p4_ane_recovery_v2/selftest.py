"""No-effect fixture verification of recovery manifest and prior-evidence admission."""
import copy, json, pathlib, tempfile, unittest
import run as gate

MANIFEST=copy.deepcopy(gate.PRIOR_RESULT)
NAMES=tuple(s['suite'] for s in MANIFEST['suites'])

def write(p,v): p.write_text(json.dumps(v))

class Gate(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.root=pathlib.Path(self.temp.name)
        self.prior=self.root/'qa'/'ane-0372';self.prior.mkdir(parents=True,mode=0o700)
        self.old=self.root/'p4-ane-0372';self.old.mkdir();self.windows=self.old/'windows-attempt';self.windows.mkdir()
        self.archive=self.root/'p4-ane-0377'/'source.zip'
        self.files={'fixture.txt':b'unchanged'};self.node_hash='a'*64;self.runtime={'node':'v22.16.0','sqlite':'3.49.1','platform':'linux'}
        self.manifest=copy.deepcopy(MANIFEST)
        for s in self.manifest['suites']:
            n=s['suite']; p=self.prior/(n+'.stdout');p.write_bytes(n.encode());s['stdoutSha256']=gate.digest(p)
            (self.prior/(n+'.stderr')).write_bytes(b'');write(self.prior/(n+'.result.json'),s)
        self.addCleanup(setattr,gate,'PRIOR_RESULT',gate.PRIOR_RESULT)
        self.addCleanup(setattr,gate,'PRIOR_PINS',gate.PRIOR_PINS)
        gate.PRIOR_RESULT=self.manifest;gate.PRIOR_PINS={'fixture.txt':gate.git_hash('blob',self.files['fixture.txt'])}
        (self.old/'source.zip').write_bytes(b'fixture archive');(self.windows/'compile.stdout').write_text('CS0246 HashSet')
        write(self.prior/'result.json',self.manifest)
        write(self.prior/'binding.json',{'revision':self.manifest['revision'],'core':gate.CORE_PIN,'workspace':gate.WORKSPACE_PIN,'pins':gate.PRIOR_PINS,'nodeSha256':self.node_hash,'runtime':self.runtime,'archiveSha256':gate.digest(self.old/'source.zip')})
        write(self.old/'receipt.json',{'exitCode':1,'result':self.manifest,'ownerObservedPopupCount':None})
    def run_gate(self): return gate.check_prior(self.root,self.archive,self.node_hash,self.runtime,self.files)
    def test_actual_manifest(self): gate.check_manifest(MANIFEST)
    def test_valid_fixture(self): self.assertEqual(self.run_gate()['verifiedChecks'],44)
    def test_malformed_hash(self):
        gate.PRIOR_RESULT['suites'][-1]['stdoutSha256']='a'*62
        with self.assertRaisesRegex(RuntimeError,'MANIFEST_HASH'):self.run_gate()
    def test_bad_result(self):
        write(self.prior/'result.json',{})
        with self.assertRaisesRegex(RuntimeError,'PRIOR_RESULT_MISMATCH'):self.run_gate()
    def test_bad_suite(self):
        write(self.prior/(NAMES[-1]+'.result.json'),{})
        with self.assertRaisesRegex(RuntimeError,'PRIOR_SUITE_MISMATCH'):self.run_gate()
    def test_changed_log(self):
        (self.prior/(NAMES[-1]+'.stdout')).write_bytes(b'changed')
        with self.assertRaisesRegex(RuntimeError,'PRIOR_LOG_MISMATCH'):self.run_gate()
    def test_display_marker(self):
        (self.prior/'target.stdout').touch()
        with self.assertRaisesRegex(RuntimeError,'PRIOR_DISPLAY_UNCERTAIN'):self.run_gate()
    def test_changed_archive(self):
        (self.old/'source.zip').write_bytes(b'changed')
        with self.assertRaisesRegex(RuntimeError,'PRIOR_ARCHIVE_MISMATCH'):self.run_gate()
    def test_owner_receipt(self):
        write(self.old/'receipt.json',{})
        with self.assertRaisesRegex(RuntimeError,'PRIOR_OWNER_RECEIPT'):self.run_gate()
    def test_executable_marker(self):
        (self.windows/'AcademIQ.ANE.exe').touch()
        with self.assertRaisesRegex(RuntimeError,'PRIOR_WINDOWS_EFFECT_UNCERTAIN'):self.run_gate()
    def test_changed_input(self):
        self.files['fixture.txt']=b'changed'
        with self.assertRaisesRegex(RuntimeError,'REUSED_INPUT_CHANGED'):self.run_gate()
    def test_changed_binding(self):
        self.node_hash='b'*64
        with self.assertRaisesRegex(RuntimeError,'PRIOR_BINDING_MISMATCH'):self.run_gate()

if __name__=='__main__': unittest.main(verbosity=2)
