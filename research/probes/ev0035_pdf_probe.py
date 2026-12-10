import hashlib, io, json, platform, subprocess, sys, tempfile, re, time
from pathlib import Path
from importlib.metadata import version
from reportlab.pdfgen import canvas
from PIL import Image
import pdfplumber
from pypdf import PdfReader

# Fixed original synthetic expectations, separate from candidate extraction.
GOLD = [['A1','2027-02-01','25%',0],['A2','TBA','',0],['B1','2027-04-20','12.5%',1]]
def fixtures(root):
    p=root/'table.pdf'; c=canvas.Canvas(str(p),invariant=1)
    c.drawString(72,760,'Synthetic academic schedule - printed page 5')
    xs=[72,190,340,460]; ys=[710,680,650,620]
    for x in xs: c.line(x,ys[-1],x,ys[0])
    for y in ys: c.line(xs[0],y,xs[-1],y)
    for i,row in enumerate([['Assessment','Due','Weight'],['A1','2027-02-01','25%'],['A2','TBA','']]):
        for j,v in enumerate(row): c.drawString(xs[j]+8,ys[i]-20,v)
    c.showPage(); c.drawString(72,760,'Project B1 must be submitted by 20 April 2027.')
    c.drawString(72,735,'Weight: 12.5%'); c.save()
    image=root/'raster.png'; Image.new('RGB',(80,40),(20,90,150)).save(image)
    c=canvas.Canvas(str(root/'image.pdf'),invariant=1); c.drawImage(str(image),72,600,240,120); c.save()
    (root/'broken.pdf').write_bytes(b'%PDF-1.4\ninvalid objects\n')
    (root/'oversize.pdf').write_bytes(b'x'*65537)
    return p

def worker(raw):
    if len(raw)>65536:return {'status':'LIMIT','rows':[]}
    try:
        reader=PdfReader(io.BytesIO(raw),strict=True)
        if len(reader.pages)>8:return {'status':'LIMIT','rows':[]}
        texts=[p.extract_text() or '' for p in reader.pages]
        if not any(t.strip() for t in texts):return {'status':'UNSUPPORTED_NO_TEXT','rows':[]}
        rows=[]; anchors=[]
        with pdfplumber.open(io.BytesIO(raw)) as pdf:
            for i,p in enumerate(pdf.pages):
                for table in p.find_tables():
                    cells=table.extract()
                    if cells and cells[0]==['Assessment','Due','Weight']:
                        for r in cells[1:]:
                            if len(r)==3 and re.fullmatch(r'[A-Z]\d+',r[0] or ''):
                                rows.append([*[(v or '') for v in r],i]); anchors.append([i,list(table.bbox)])
        for i,text in enumerate(texts):
            n=re.search(r'^Project ([A-Z]\d+) must be submitted by (\d+) April (\d{4})\.$',text,re.M)
            w=re.search(r'^Weight: (\d+(?:\.\d+)?%)$',text,re.M)
            if n and w: rows.append([n[1],f'{n[3]}-04-{int(n[2]):02d}',w[1],i])
        return {'status':'REVIEW_REQUIRED','rows':rows,'anchors':anchors,'confirmed':False}
    except Exception:return {'status':'INVALID_PDF','rows':[]}

if len(sys.argv)>1 and sys.argv[1]=='--worker':
    print(json.dumps(worker(sys.stdin.buffer.read(65537)))); sys.exit(0)
if len(sys.argv)>1 and sys.argv[1]=='--stall':
    time.sleep(30); sys.exit(0)

results=[]
def check(name,ok):results.append({'name':name,'passed':bool(ok)})
def run(raw):
    p=subprocess.run([sys.executable,__file__,'--worker'],input=raw,capture_output=True,timeout=10,check=True)
    return json.loads(p.stdout)
with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp); p=fixtures(root); raw=p.read_bytes(); got=run(raw)
    check('actual PDF table first row',GOLD[0] in got['rows'])
    check('actual PDF table missing weight',GOLD[1] in got['rows'])
    check('actual second page narrative',GOLD[2] in got['rows'])
    check('exact gold rows no extras',sorted(got['rows'])==sorted(GOLD))
    check('table bounding boxes on page zero',len(got['anchors'])==2 and all(a[0]==0 and a[1][0]<a[1][2] and a[1][1]<a[1][3] for a in got['anchors']))
    check('printed label not page index',got['rows'][0][-1]==0 and 'printed page 5' in PdfReader(io.BytesIO(raw)).pages[0].extract_text())
    check('candidates not confirmed',got['status']=='REVIEW_REQUIRED' and got['confirmed'] is False)
    check('image XObject actually embedded',len(PdfReader(str(root/'image.pdf')).pages[0].images)==1)
    check('actual image-only PDF unsupported',run((root/'image.pdf').read_bytes())=={'status':'UNSUPPORTED_NO_TEXT','rows':[]})
    check('malformed PDF refused',run((root/'broken.pdf').read_bytes())=={'status':'INVALID_PDF','rows':[]})
    check('oversized bytes refused',run((root/'oversize.pdf').read_bytes())=={'status':'LIMIT','rows':[]})
    c=canvas.Canvas(str(root/'pages.pdf'),invariant=1)
    for i in range(9):c.drawString(72,700,'Synthetic');c.showPage()
    c.save();check('page limit refused',run((root/'pages.pdf').read_bytes())=={'status':'LIMIT','rows':[]})
    child=subprocess.Popen([sys.executable,__file__,'--stall'],stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    try:child.communicate(timeout=0.2); timed=False
    except subprocess.TimeoutExpired:timed=True;child.kill();child.communicate()
    check('synthetic stalled worker killed and reaped',timed and child.poll() is not None)
    child=subprocess.Popen([sys.executable,__file__,'--stall'],stdout=subprocess.PIPE,stderr=subprocess.PIPE);child.terminate();child.communicate(timeout=5)
    check('synthetic cancellation reaps worker',child.poll() is not None)
    files={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(root.glob('*.pdf'))}
    print(json.dumps({'sourceSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'environment':{'python':platform.python_version(),'system':platform.system(),**{n:version(n) for n in ['pypdf','pdfplumber','reportlab','Pillow']}},'fixtureHashes':files,'gold':GOLD,'observed':got,'results':results,'passed':sum(x['passed'] for x in results),'failed':sum(not x['passed'] for x in results)},indent=2))
sys.exit(0 if all(x['passed'] for x in results) else 1)
