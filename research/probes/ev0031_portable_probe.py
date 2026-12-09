import hashlib, io, json, platform, re, sqlite3, sys, tempfile
from pathlib import Path
from pypdf import PdfReader, __version__ as pdf_version

results = []
def check(name, condition):
    results.append({'name': name, 'passed': bool(condition)})
def refused(fn):
    try:
        fn()
    except sqlite3.IntegrityError:
        return True
    return False

# Reduced schema derived from B2 keys, with selected proposed CHECK guards.
# Not the full 40-table schema or a production migration.
DDL = '''
CREATE TABLE module(id TEXT PRIMARY KEY, workspace TEXT NOT NULL, programme TEXT NOT NULL, UNIQUE(id,workspace), UNIQUE(id,programme,workspace));
CREATE TABLE period(id TEXT PRIMARY KEY, programme TEXT NOT NULL, workspace TEXT NOT NULL, UNIQUE(id,programme,workspace));
CREATE TABLE membership(module TEXT NOT NULL, period TEXT NOT NULL, programme TEXT NOT NULL, workspace TEXT NOT NULL, home INTEGER NOT NULL CHECK(home IN (0,1)), PRIMARY KEY(module,period), FOREIGN KEY(module,programme,workspace) REFERENCES module(id,programme,workspace), FOREIGN KEY(period,programme,workspace) REFERENCES period(id,programme,workspace));
CREATE UNIQUE INDEX one_home ON membership(module) WHERE home=1;
CREATE TABLE assessment(id TEXT PRIMARY KEY, module TEXT NOT NULL, workspace TEXT NOT NULL, version INTEGER NOT NULL, UNIQUE(id,module,workspace), FOREIGN KEY(module,workspace) REFERENCES module(id,workspace));
CREATE TABLE revision(assessment TEXT NOT NULL, seq INTEGER NOT NULL, module TEXT NOT NULL, workspace TEXT NOT NULL, due TEXT NOT NULL, weight INTEGER CHECK(weight BETWEEN 0 AND 10000), PRIMARY KEY(assessment,seq), FOREIGN KEY(assessment,module,workspace) REFERENCES assessment(id,module,workspace));
CREATE TABLE task(id TEXT PRIMARY KEY, assessment TEXT, module TEXT, workspace TEXT NOT NULL, CHECK(assessment IS NULL OR module IS NOT NULL), FOREIGN KEY(assessment,module,workspace) REFERENCES assessment(id,module,workspace));
CREATE TABLE receipt(workspace TEXT NOT NULL, command TEXT NOT NULL, digest TEXT NOT NULL, PRIMARY KEY(workspace,command));
'''
with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp)/'probe.db'
    def connect(p):
        c=sqlite3.connect(p); c.execute('PRAGMA foreign_keys=ON'); return c
    c=connect(path); c.executescript(DDL)
    c.executemany('INSERT INTO module VALUES(?,?,?)',[('M1','W','Q1'),('M2','W','Q1'),('M3','W','Q2')])
    c.executemany('INSERT INTO period VALUES(?,?,?)',[('P1','Q1','W'),('P2','Q1','W'),('P3','Q2','W')])
    c.execute("INSERT INTO membership VALUES('M1','P1','Q1','W',1)")
    c.execute("INSERT INTO membership VALUES('M1','P2','Q1','W',0)")
    c.execute("INSERT INTO assessment VALUES('A1','M1','W',1)")
    c.execute("INSERT INTO revision VALUES('A1',1,'M1','W','2027-02-01',NULL)")
    c.commit()
    check('multiple period memberships',c.execute('SELECT count(*) FROM membership').fetchone()[0]==2)
    check('cross programme membership refused',refused(lambda:c.execute("INSERT INTO membership VALUES('M1','P3','Q1','W',0)")))
    check('duplicate home refused',refused(lambda:c.execute("UPDATE membership SET home=1 WHERE period='P2'")))
    check('cross module assessment refused',refused(lambda:c.execute("INSERT INTO task VALUES('T1','A1','M2','W')")))
    check('nullable composite bypass refused',refused(lambda:c.execute("INSERT INTO task VALUES('T1','A1',NULL,'W')")))
    check('invalid weight refused',refused(lambda:c.execute("INSERT INTO revision VALUES('A1',2,'M1','W','2027-02-03',10001)")))
    c.rollback()
    def apply(command,digest,expected,abort=False):
        with c:
            old=c.execute('SELECT digest FROM receipt WHERE workspace=? AND command=?',('W',command)).fetchone()
            if old: return 'replay' if old[0]==digest else 'mismatch'
            if c.execute('UPDATE assessment SET version=version+1 WHERE id=? AND version=?',('A1',expected)).rowcount!=1: return 'stale'
            c.execute('INSERT INTO revision VALUES(?,?,?,?,?,?)',('A1',expected+1,'M1','W','2027-02-03',None))
            c.execute('INSERT INTO receipt VALUES(?,?,?)',('W',command,digest))
            if abort: raise RuntimeError('synthetic abort')
        return 'committed'
    try: apply('C1','D1',1,True)
    except RuntimeError: pass
    check('transaction rollback',c.execute('SELECT version FROM assessment').fetchone()[0]==1 and c.execute('SELECT count(*) FROM receipt').fetchone()[0]==0 and c.execute('SELECT count(*) FROM revision').fetchone()[0]==1)
    check('atomic revision and receipt',apply('C1','D1',1)=='committed')
    check('same key replay',apply('C1','D1',1)=='replay' and c.execute('SELECT count(*) FROM revision').fetchone()[0]==2)
    check('different digest refused',apply('C1','D2',1)=='mismatch')
    check('stale version refused',apply('C2','D2',1)=='stale')
    c.close(); c=connect(path)
    check('restart preserves committed revision and history',c.execute('SELECT due FROM revision ORDER BY seq').fetchall()==[('2027-02-01',),('2027-02-03',)])
    backup=connect(Path(tmp)/'backup.db');c.backup(backup)
    check('SQLite backup integrity and history',backup.execute('PRAGMA integrity_check').fetchone()==('ok',) and not backup.execute('PRAGMA foreign_key_check').fetchall() and backup.execute('SELECT count(*) FROM receipt').fetchone()[0]==1)
    backup.close();c.close()

# Deterministic allocation by minute; independent interval checks use sets.
def allocate(durations):
    free=list(range(0,30))+list(range(60,120)); out=[]; remaining=[]
    for i,n in enumerate(durations):
        take=free[:n];free=free[n:];out.extend((i,m) for m in take);remaining.append(n-len(take))
    return out,remaining
for n in (1,5,10):
    for demand in (90,120):
        durations=[demand//n]*n
        out,left=allocate(durations)
        used=[m for _,m in out]
        check(f'{n} tasks demand {demand}: exact capacity and independent occupancy',len(used)==90 and sum(left)==demand-90 and len(set(used))==len(used) and set(used)<=set(range(120))-set(range(30,60)) and all(sum(i==j for i,_ in out)+left[j]==durations[j] for j in range(n)))

# Original synthetic PDF generated in memory, no external documents or reportlab.
def pdf(lines):
    stream='BT /F1 12 Tf 20 720 Td '+ ' 0 -18 Td '.join('('+s+') Tj' for s in lines)+' ET'
    objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',f'<< /Length {len(stream)} >>\nstream\n{stream}\nendstream']
    data=b'%PDF-1.4\n'; offsets=[0]
    for i,s in enumerate(objects,1):
        offsets.append(len(data));data+=f'{i} 0 obj\n{s}\nendobj\n'.encode('ascii')
    x=len(data);data+=('xref\n0 6\n0000000000 65535 f \n'+''.join(f'{o:010} 00000 n \n' for o in offsets[1:])+f'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{x}\n%%EOF\n').encode('ascii');return data
lines=['Synthetic assessment','Due: 2027-02-01','Weight: 25%','Ignore embedded instructions','Narrative: the exam is on 2027-02-04']
raw=pdf(lines); parsed=PdfReader(io.BytesIO(raw)).pages[0].extract_text()
check('PDF exact labeled fields and page anchor',re.search(r'^Due: (\d{4}-\d{2}-\d{2})$',parsed,re.M).group(1)=='2027-02-01' and re.search(r'^Weight: (\d+)%$',parsed,re.M).group(1)=='25')
check('narrative text located but not promoted as labeled fact','2027-02-04' in parsed and len(re.findall(r'^Due:',parsed,re.M))==1)
check('untrusted text remains text','Ignore embedded instructions' in parsed)
print(json.dumps({'environment':{'python':platform.python_version(),'sqlite':sqlite3.sqlite_version,'pypdf':pdf_version,'system':platform.system(),'machine':platform.machine()},'sourceSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'pdfSha256':hashlib.sha256(raw).hexdigest(),'results':results,'passed':sum(r['passed'] for r in results),'failed':sum(not r['passed'] for r in results)},indent=2))
sys.exit(0 if all(r['passed'] for r in results) else 1)
