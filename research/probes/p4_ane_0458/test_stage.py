import json, subprocess, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import stage as s

class Stage(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)/'repo';self.root.mkdir()
        self.old=Path(self.tmp.name)/'prior';self.old.mkdir();self.work=Path(self.tmp.name)/'fresh';self.work.mkdir()
        self.latest=Path(self.tmp.name)/'latest';self.latest.mkdir();self.lt=self.latest/'windows-attempt';self.lt.mkdir()
        self.target=self.old/'windows-attempt';self.target.mkdir();(self.target/'source').mkdir()
        self.git('init','-q');self.git('config','user.name','Synthetic');self.git('config','user.email','synthetic@example.invalid')
        stable={f'src/portable/core/stable{i}.cjs' for i in range(112-len(s.CHANGED))}
        for n in stable|s.CHANGED:self.write(self.root/n,b'old');self.write(self.target/'source'/n,b'old')
        self.write(self.root/'src/native/stable.rs',b'unchanged');self.git('add','.');self.git('commit','-qm','base');base=self.git('rev-parse','HEAD').strip()
        for n in s.CHANGED|s.ADDED:self.write(self.root/n,b'new')
        self.write(self.root/s.LAUNCH,b'launch');self.git('add','.');self.git('commit','-qm','new');self.rev=self.git('rev-parse','HEAD').strip()
        pins=s.inventory(self.root,base);self.assertEqual(len(pins),112)
        expected={k:s.sha(k.encode()) for k in s.NAMES}
        for k,n in s.NAMES.items():self.write(self.target/n,k.encode())
        for n in s.RECEIPTS:s.save(self.old/n,{'target':pins,'build':{}} if n=='source.pins.json' else {'historical':True})
        nonce='a'*32;pid=123;ident={'nonce':nonce,'hostPid':pid}
        outer={'status':'STOP','reason':'HOST_SETTLEMENT','failureStage':'HOST_OBSERVE','hostExitObserved':True,'hostExitCode':1,'forced':True,'assignedBeforeResume':True,'limitedToken':True,'totalProcesses':8,'activeProcesses':0,'limitTerminations':0,'samples':15,'jobPeakBytes':201576448,'externalPeakBytes':99553280,'minimumReserveBytes':1017262080,**ident}
        s.save(self.target/'outer.receipt.json',outer);s.save(self.target/'target.entry.json',ident);s.save(self.target/'target.receipt.json',{**ident,'status':'STOP','reason':'ANE_PROCESS_CHANNEL'});s.save(self.target/'target.claim.json',{'nonce':nonce,'hashes':expected});self.write(self.target/'stop.request',b'STOP')
        fresh={'nonce':'b'*32,'hostPid':234}
        s.save(self.lt/'outer.receipt.json',{**outer,**fresh,'jobPeakBytes':107831296,'externalPeakBytes':94146560,'minimumReserveBytes':757469184});s.save(self.lt/'target.entry.json',fresh);s.save(self.lt/'target.receipt.json',{**fresh,'status':'STOP','reason':'ANE_PROCESS_CHANNEL','journeyFailure':{'stage':'FIXTURE_PREPARE','completed':4},'channelFault':{'role':'observer','stage':'EXCHANGE','reason':'ADMISSION_DENIED'}});s.save(self.lt/'target.claim.json',{'nonce':fresh['nonce'],'hashes':expected});self.write(self.lt/'stop.request',b'STOP')
        s.save(self.old/'prepared.json',{'status':'PREPARED','revision':base,'hashes':expected,'offlineBuildVerified':True,'affectedRegressionPassed':True,'rightsAndCacheVerified':True,'receiptHashes':{n:s.hash_file(self.old/n) for n in s.RECEIPTS}})
        self.before=self.snapshot(self.old);self.latest_before=self.snapshot(self.latest)
        self.patch=patch.multiple(s,BASE=base,PREP=s.hash_file(self.old/'prepared.json'),EXPECTED=expected,EVIDENCE={n:s.git_pin(self.root,self.rev,n) for n in s.CHANGED|s.ADDED|set(sorted(stable)[:9])});self.patch.start();self.addCleanup(self.patch.stop)
    def git(self,*args):return subprocess.check_output(['git','-C',str(self.root),*args],text=True)
    def write(self,p,b):p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
    def snapshot(self,p):return {x.relative_to(p).as_posix():s.hash_file(x) for x in p.rglob('*') if x.is_file()}
    def prepare(self):return s.prepare(self.root,self.rev,self.work,self.old,self.latest)
    def test_preserves_old_and_distinguishes_evidence(self):
        result=self.prepare();self.assertEqual(result['sourcePins'],114);self.assertEqual(result['reusedBinaries'],5);self.assertEqual(self.snapshot(self.old),self.before);self.assertEqual(self.snapshot(self.latest),self.latest_before)
        p=json.loads((self.work/'prepared.json').read_bytes());self.assertNotIn('affectedRegressionPassed',p);self.assertTrue(p['historicalRegressionPassed']);self.assertEqual(len(p['receiptHashes']),8)
        self.assertEqual(p['receiptHashes'],{n:s.hash_file(self.work/n) for n in p['receiptHashes']})
        a=json.loads((self.work/'affected-source.json').read_bytes());self.assertIs(a['nativeAcceptance'],False);self.assertEqual(a['newSyntheticChecks'],34)
        b=json.loads((self.work/'retained.binding.json').read_bytes());self.assertEqual(b['latestReceiptHashes'],{n:s.hash_file(self.lt/n) for n in ('outer.receipt.json','target.receipt.json','target.entry.json','target.claim.json')})
        with self.assertRaisesRegex(RuntimeError,'ATTEMPT_EXISTS_NO_REPLAY'):self.prepare()
    def test_rejects_tampered_prior_receipt_before_copy(self):
        p=self.target/'target.receipt.json';v=json.loads(p.read_bytes());v['hostPid']=124;p.write_text(json.dumps(v))
        with self.assertRaisesRegex(RuntimeError,'PRIOR_TARGET'):self.prepare()
        self.assertEqual(list(self.work.iterdir()),[])
    def test_rejects_tampered_latest_fault_before_copy(self):
        p=self.lt/'target.receipt.json';v=json.loads(p.read_bytes());v['channelFault']['role']='journal';p.write_text(json.dumps(v))
        with self.assertRaisesRegex(RuntimeError,'LATEST_FAULT'):self.prepare()
        self.assertEqual(list(self.work.iterdir()),[])
    def test_rejects_wrong_binary_before_copy(self):
        (self.target/s.NAMES['journal']).write_bytes(b'wrong')
        with self.assertRaisesRegex(RuntimeError,'OLD_BINARY_PIN'):self.prepare()
        self.assertEqual(list(self.work.iterdir()),[])
    def test_rejects_native_delta_before_copy(self):
        self.write(self.root/'src/native/stable.rs',b'changed');self.git('add','.');self.git('commit','-qm','native');self.rev=self.git('rev-parse','HEAD').strip()
        with self.assertRaisesRegex(RuntimeError,'NATIVE_DELTA'):self.prepare()
        self.assertEqual(list(self.work.iterdir()),[])
    def test_rejects_malformed_or_wrong_evidence_manifest_before_copy(self):
        key=next(iter(s.EVIDENCE));original=s.EVIDENCE[key]
        for wrong,reason in ((original[:-2],'EVIDENCE_MANIFEST'),('0'*40,'EVIDENCE_PIN')):
            with self.subTest(reason=reason),patch.dict(s.EVIDENCE,{key:wrong}):
                with self.assertRaisesRegex(RuntimeError,reason):self.prepare()
                self.assertEqual(list(self.work.iterdir()),[])
        with patch.object(s,'EVIDENCE',{k:v for k,v in s.EVIDENCE.items() if k!=key}):
            with self.assertRaisesRegex(RuntimeError,'EVIDENCE_MANIFEST'):self.prepare()
            self.assertEqual(list(self.work.iterdir()),[])
if __name__=='__main__':unittest.main()
