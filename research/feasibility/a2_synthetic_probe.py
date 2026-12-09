import io, json, sqlite3, time, statistics, platform, tempfile
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.platypus import Table, TableStyle
from reportlab.lib import colors
from reportlab.lib.utils import ImageReader
from PIL import Image, ImageDraw
from pypdf import PdfReader
import pdfplumber
import fitz
from importlib.metadata import version

# Entirely synthetic documents; no academic source material.
buf=io.BytesIO(); c=canvas.Canvas(buf)
c.drawString(72,740,'Module: SYN-101');c.drawString(72,710,'Assignment A: 2027-03-15');c.drawString(72,680,'Objective: Model relationships');c.showPage()
rows=[['Assessment','Due date','Weight'],['Project B','2027-04-20','30%'],['Exam C','TBA','70%']]
t=Table(rows,colWidths=[140,120,80]);t.setStyle(TableStyle([('GRID',(0,0),(-1,-1),1,colors.black)]));t.wrapOn(c,400,500);t.drawOn(c,72,650);c.showPage()
im=Image.new('RGB',(700,100),'white');ImageDraw.Draw(im).text((12,20),'Image-only deadline 2027-05-10',fill='black');c.drawImage(ImageReader(im),72,650,width=350,height=50);c.showPage();c.save();pdf=buf.getvalue()
def pyp(): return [p.extract_text() or '' for p in PdfReader(io.BytesIO(pdf)).pages]
def plumber():
 with pdfplumber.open(io.BytesIO(pdf)) as d: return [p.extract_text() or '' for p in d.pages]
def mup():
 with fitz.open(stream=pdf,filetype='pdf') as d: return [p.get_text() for p in d]
results={}
for name,fn in [('pypdf',pyp),('pdfplumber',plumber),('PyMuPDF',mup)]:
 times=[]
 for _ in range(5):
  start=time.perf_counter();pages=fn();times.append((time.perf_counter()-start)*1000)
 results[name]={'version':version(name),'pages':len(pages),'text_facts':sum(x in pages[i] for i,x in [(0,'SYN-101'),(0,'2027-03-15'),(0,'Model relationships'),(1,'Project B'),(1,'2027-04-20'),(1,'30%'),(1,'Exam C'),(1,'TBA'),(1,'70%')]),'image_page_empty':not pages[2].strip(),'median_ms':round(statistics.median(times),2)}
with pdfplumber.open(io.BytesIO(pdf)) as d: table_ok=d.pages[1].extract_table()==rows
# First-fit earliest-deadline, divisible unit slots; no optimality claim.
def schedule(tasks,slots,locked=()):
 free=sorted(set(slots)-set(locked));plan=[];short={}
 for name,need,deadline in sorted(tasks,key=lambda t:(t[2],t[0])):
  take=[s for s in free if s<deadline][:need];plan.extend((name,s) for s in take);free=[s for s in free if s not in take]
  if len(take)<need:short[name]=need-len(take)
 return plan,short
p,s=schedule([('A',2,4),('B',2,6)],range(6),[1]);assert len(p)==4 and not s and len({v for _,v in p})==4 and 1 not in [v for _,v in p]
p2,s2=schedule([('A',3,2),('B',1,6)],range(6));assert s2=={'A':1}
p3,s3=schedule([('A',2,5)],range(6),[0,2]);assert all(v not in [0,2] and v<5 for _,v in p3) and not s3
# SQLite primitive checks, not app recovery.
with tempfile.TemporaryDirectory() as tmp:
 db=sqlite3.connect(Path(tmp)/'source.db');db.execute('PRAGMA foreign_keys=ON');db.executescript('CREATE TABLE module(id INTEGER PRIMARY KEY); CREATE TABLE task(id INTEGER PRIMARY KEY, module INTEGER REFERENCES module(id), due TEXT); INSERT INTO module VALUES(1); INSERT INTO task VALUES(1,1,"2027-03-15");');db.commit()
 try:
  with db:
   db.execute('UPDATE task SET due="2027-03-22" WHERE id=1');db.execute('INSERT INTO task VALUES(2,999,"2027-04-20")')
 except sqlite3.IntegrityError: pass
 assert db.execute('SELECT due FROM task').fetchone()==('2027-03-15',)
 backup=sqlite3.connect(Path(tmp)/'backup.db');db.backup(backup);assert backup.execute('SELECT * FROM task').fetchall()==[(1,1,'2027-03-15')];assert backup.execute('PRAGMA integrity_check').fetchone()==('ok',);backup.close();db.close()
print(json.dumps({'environment':platform.platform(),'python':platform.python_version(),'sqlite':sqlite3.sqlite_version,'fixture_bytes':len(pdf),'parser_results':results,'table_exact':table_ok,'scheduler_checks':3,'sqlite_checks':3},indent=2))
