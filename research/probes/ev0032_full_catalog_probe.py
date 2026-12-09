import hashlib,json,os,platform,shutil,sqlite3,subprocess,sys,tempfile
from pathlib import Path

def digest(data): return hashlib.sha256(data).hexdigest()
def projection(m):
    return '\n'.join('|'.join([t['name'],' '.join(n+':'+('i' if c['type']=='INTEGER' else 't')+('?' if c['nullable'] else '') for n,c in t['columns'].items()),' '.join(t['primaryKey']),';'.join(' '.join(k) for k in t['unique']),';'.join(' '.join(k['columns'])+'>'+k['table']+'>'+' '.join(k['references']) for k in t['foreignKeys'])]) for t in m['tables'])
def connect(p):
    c=sqlite3.connect(p); c.execute('PRAGMA foreign_keys=ON'); return c
if len(sys.argv)>1 and sys.argv[1]=='--crash':
    c=connect(sys.argv[2]);c.execute('BEGIN IMMEDIATE');c.execute("UPDATE assessment SET version=2 WHERE id='A1'");c.execute("INSERT INTO operation_receipt VALUES('W','C1','Edit','digest','{}',1)")
    if sys.argv[3]=='after': c.commit()
    os._exit(17)
path=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[2]/'docs/implementation/A5_PHYSICAL_MODEL.json'
cat=projection(json.loads(path.read_text())) if path.suffix=='.json' else path.read_text().rstrip('\n')
assert digest(cat.encode())=='8dc166c8ebea2a84d3cc5081d33a5f2e9c21be4944ee783d8243af9b9bf366d4'
rows=[s.split('|') for s in cat.splitlines()]; results=[]
def check(n,b): results.append({'name':n,'passed':bool(b)})
def cols(s): return ','.join(s.split())
# Probe-only guards from B2, not a production migration.
guards={'task':['assessment_id IS NULL OR module_id IS NOT NULL','objective_id IS NULL OR module_id IS NOT NULL','remaining_minutes>=0'],'assessment_revision':['weight_bp BETWEEN 0 AND 10000','origin<>\'SOURCE\' OR evidence_id IS NOT NULL'],'study_session':['end_utc_ms>start_utc_ms'],'module_period':['is_home IN (0,1)'],'reminder_intent':["desired_state<>'SCHEDULED' OR trigger_utc_ms IS NOT NULL"],'task_dependency':['predecessor_id<>successor_id']}
with tempfile.TemporaryDirectory() as d:
    root=Path(d);db=root/'store.db';c=connect(db)
    for name,fields,pk,unique,fks in rows:
        parts=[]
        for field in fields.split():
            n,t=field.split(':');parts.append(n+' '+('INTEGER' if t.startswith('i') else 'TEXT')+('' if t.endswith('?') else ' NOT NULL'))
        parts+=['PRIMARY KEY('+cols(pk)+')']+['UNIQUE('+cols(k)+')' for k in unique.split(';') if k]
        for fk in filter(None,fks.split(';')):
            a,b,z=fk.split('>');parts.append('FOREIGN KEY('+cols(a)+') REFERENCES '+b+'('+cols(z)+') ON DELETE RESTRICT')
        parts+=['CHECK('+g+')' for g in guards.get(name,[])];c.execute('CREATE TABLE '+name+'('+','.join(parts)+')')
    c.execute('CREATE UNIQUE INDEX one_home ON module_period(module_id) WHERE is_home=1')
    c.execute("CREATE TRIGGER revision_no_update BEFORE UPDATE ON assessment_revision BEGIN SELECT RAISE(ABORT,'immutable'); END")
    c.execute("CREATE TRIGGER revision_no_delete BEFORE DELETE ON assessment_revision BEGIN SELECT RAISE(ABORT,'immutable'); END")
    check('40 tables materialized',len(c.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall())==40)
    for name,fields,pk,unique,fks in rows:
        expected=sorted((b,tuple(a.split()),tuple(z.split()),'RESTRICT') for a,b,z in (fk.split('>') for fk in filter(None,fks.split(';'))))
        got={}
        for fid,seq,table,src,dst,upd,delete,match in c.execute('PRAGMA foreign_key_list('+name+')'):
            item=got.setdefault(fid,[table,[],[],delete]);item[1].append(src);item[2].append(dst)
        actual=sorted((b,tuple(a),tuple(z),delete) for b,a,z,delete in got.values())
        check('FK metadata '+name,actual==expected)
    check('67 FK constraints',sum(len({r[0] for r in c.execute('PRAGMA foreign_key_list('+t[0]+')')}) for t in rows)==67)
    def insert(t,**kw):
        c.execute('INSERT INTO '+t+'('+','.join(kw)+') VALUES('+','.join('?' for _ in kw)+')',tuple(kw.values()))
    def reject(name,fn):
        c.execute('SAVEPOINT neg');ok=False
        try: fn()
        except sqlite3.IntegrityError: ok=True
        finally: c.execute('ROLLBACK TO neg');c.execute('RELEASE neg')
        check(name,ok)
    insert('workspace',id='W',name='Synthetic',zone='Africa/Johannesburg',version=1)
    for q in ['Q1','Q2']: insert('programme',id=q,workspace_id='W',label=q,archived=0,version=1)
    for p,q in [('P1','Q1'),('P2','Q1'),('P3','Q2')]: insert('academic_period',id=p,workspace_id='W',programme_id=q,label=p,archived=0,version=1)
    for m,q in [('M1','Q1'),('M2','Q1')]: insert('module_instance',id=m,workspace_id='W',programme_id=q,code='CS101',label=m,archived=0,scope_known=0,version=1)
    def membership(p,home): insert('module_period',module_id='M1',period_id=p,programme_id='Q1',workspace_id='W',is_home=home)
    membership('P1',1);membership('P2',0)
    reject('wrong programme membership',lambda:membership('P3',0))
    reject('second home period',lambda:c.execute("UPDATE module_period SET is_home=1 WHERE period_id='P2'"))
    insert('assessment',id='A1',workspace_id='W',module_id='M1',version=1,archived=0)
    def revision(n,weight=None,origin='MANUAL'): insert('assessment_revision',assessment_id='A1',revision_no=n,module_id='M1',workspace_id='W',title='Exam',kind='EXAM',weight_bp=weight,official_time_json='{"kind":"DATE_ONLY","date":"2027-02-01"}',origin=origin,recorded_at_ms=1)
    revision(1);reject('invalid weight',lambda:revision(2,10001));reject('source without evidence',lambda:revision(2,origin='SOURCE'))
    reject('immutable revision update',lambda:c.execute("UPDATE assessment_revision SET title='Changed'"));reject('immutable revision delete',lambda:c.execute('DELETE FROM assessment_revision'))
    def task(m): insert('task',id='T1',workspace_id='W',module_id=m,assessment_id='A1',title='Task',remaining_minutes=60,priority='NORMAL',state='OPEN',target_json='{}',splittable=1,version=1)
    reject('cross module task',lambda:task('M2'));reject('nullable FK bypass',lambda:task(None));task('M1')
    reject('restrict assessment deletion',lambda:c.execute("DELETE FROM assessment WHERE id='A1'"))
    insert('personal_target',assessment_id='A1',workspace_id='W',value_json='{"kind":"DATE_ONLY","date":"2027-01-30"}',version=1)
    check('official and personal dates separate',c.execute('SELECT official_time_json FROM assessment_revision').fetchone()[0]!=c.execute('SELECT value_json FROM personal_target').fetchone()[0])
    c.commit();c.close()
    for mode,expected in [('before',1),('after',2)]:
        child=subprocess.run([sys.executable,__file__,'--crash',str(db),mode],timeout=10)
        c=connect(db);check('process exit '+mode+' commit',child.returncode==17 and c.execute('SELECT version FROM assessment').fetchone()[0]==expected and c.execute('SELECT count(*) FROM operation_receipt').fetchone()[0]==expected-1);c.close()
    c=connect(db);raw=b'Original synthetic blob';blob=root/'blob';stage=root/'staging';stage.write_bytes(raw)
    insert('document_blob',id='B1',workspace_id='W',sha256=digest(raw),byte_length=len(raw),media_type='text/plain',storage_key='B1',state='STAGED');c.commit()
    check('staged blob not available',c.execute('SELECT state FROM document_blob').fetchone()[0]=='STAGED' and not blob.exists())
    os.replace(stage,blob);c.close();c=connect(db)
    check('promoted blob awaiting reconciliation',blob.exists() and c.execute('SELECT state FROM document_blob').fetchone()[0]=='STAGED')
    if digest(blob.read_bytes())==c.execute('SELECT sha256 FROM document_blob').fetchone()[0]: c.execute("UPDATE document_blob SET state='AVAILABLE' WHERE id='B1'");c.commit()
    check('reconcile promoted blob by hash',c.execute('SELECT state FROM document_blob').fetchone()[0]=='AVAILABLE')
    bundle=root/'bundle';bundle.mkdir();backup=connect(bundle/'db');c.backup(backup);backup.close();shutil.copyfile(blob,bundle/'blob')
    manifest={n:digest((bundle/n).read_bytes()) for n in ['db','blob']}
    def verified(p): return all((p/n).is_file() and digest((p/n).read_bytes())==h for n,h in manifest.items())
    check('complete DB/blob bundle verified',verified(bundle));restore=root/'restore';shutil.copytree(bundle,restore)
    rc=connect(restore/'db');check('restored DB integrity and committed IDs',rc.execute('PRAGMA integrity_check').fetchone()==('ok',) and not rc.execute('PRAGMA foreign_key_check').fetchall() and rc.execute('SELECT version FROM assessment').fetchone()[0]==2);rc.close()
    (restore/'blob').write_bytes(b'corrupt');check('corrupt blob restore refused',not verified(restore));(restore/'blob').unlink();check('missing blob restore refused',not verified(restore))
    check('original store unchanged after refused restore',digest(blob.read_bytes())==manifest['blob'] and c.execute('SELECT version FROM assessment').fetchone()[0]==2)
    check('final FK and integrity checks',not c.execute('PRAGMA foreign_key_check').fetchall() and c.execute('PRAGMA integrity_check').fetchone()==('ok',));c.close()
print(json.dumps({'sourceSha256':digest(Path(__file__).read_bytes()),'catalogProjectionSha256':digest(cat.encode()),'environment':{'python':platform.python_version(),'sqlite':sqlite3.sqlite_version,'system':platform.system()},'results':results,'passed':sum(r['passed'] for r in results),'failed':sum(not r['passed'] for r in results)},indent=2))
sys.exit(0 if all(r['passed'] for r in results) else 1)
