import io, json, tarfile, tempfile, unittest, zipfile
from pathlib import Path
from audit_dependencies import audit, REGISTRY, ROOT, file_sha

class AuditTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name); self.cache=self.root/'registry'/'cache'/'test'; self.cache.mkdir(parents=True)
        self.lock=self.root/'Cargo.lock'; self.meta=self.root/'metadata.json'
        self.out=self.root/'audit.json'; self.zip=self.root/'texts.zip'
        self.pkgs=[{'name':ROOT,'version':'0.1.0','source':None,'id':'root'}]
        self.lines=['version = 4','[[package]]',f'name = "{ROOT}"','version = "0.1.0"']
        for name,version in [('tauri','2.13.0'),('tauri-build','2.8.0')]:
            archive=self.cache/f'{name}-{version}.crate'
            with tarfile.open(archive,'w:gz') as t:
                data=b'Original synthetic license fixture only'; m=tarfile.TarInfo(f'{name}-{version}/LICENSE'); m.size=len(data); t.addfile(m,io.BytesIO(data))
            self.lines += ['[[package]]',f'name = "{name}"',f'version = "{version}"',f'source = "{REGISTRY}"',f'checksum = "{file_sha(archive)}"']
            self.pkgs.append({'name':name,'version':version,'source':REGISTRY,'id':name,'license':'MIT','license_file':None,'targets':[{'kind':['lib']}]})
        self.lock.write_text('\n'.join(self.lines))
        self.meta.write_text(json.dumps({'packages':self.pkgs,'resolve':{'root':'root','nodes':[{'id':p['id']} for p in self.pkgs]}}))
    def run_audit(self): return audit(self.lock,self.meta,self.root,self.out,self.zip)
    def test_valid_archive_and_deduplicated_texts(self):
        r=self.run_audit(); self.assertEqual(r['selectedRegistryPackages'],2); self.assertEqual(r['distinctLicenseTexts'],1); self.assertTrue(r['reviewRequired']); self.assertEqual(len(zipfile.ZipFile(self.zip).namelist()),1)
    def test_tampered_archive(self):
        (self.cache/'tauri-2.13.0.crate').write_bytes(b'tampered'); self.assertRaisesRegex(ValueError,'mismatched archive',self.run_audit)
    def test_unapproved_registry(self):
        self.lock.write_text(self.lock.read_text().replace(REGISTRY,'registry+https://invalid.example')); self.assertRaisesRegex(ValueError,'Unexpected dependency origin',self.run_audit)
    def test_unselected_direct_pin(self):
        m=json.loads(self.meta.read_text()); m['resolve']['nodes'].pop(); self.meta.write_text(json.dumps(m)); self.assertRaisesRegex(ValueError,'Direct pin not selected',self.run_audit)
    def test_missing_archive(self):
        (self.cache/'tauri-build-2.8.0.crate').unlink(); self.assertRaisesRegex(ValueError,'Missing or mismatched',self.run_audit)
    def test_output_no_overwrite(self):
        self.run_audit(); self.assertRaises(FileExistsError,self.run_audit)

if __name__=='__main__': unittest.main(verbosity=2)
