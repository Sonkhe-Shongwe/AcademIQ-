"""Real HTTP/form/store checks; not browser keyboard evidence."""
import pathlib, subprocess, tempfile, urllib.parse, urllib.request, urllib.error, sqlite3
from html.parser import HTMLParser
ROOT=pathlib.Path(__file__).resolve().parents[2]
SERVER=ROOT/'src/portable/workspace/server.cjs'
class Forms(HTMLParser):
    def __init__(self,html):
        super().__init__();self.forms=[];self.form=None;self.button=False;self.feed(html)
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='form':self.form={'fields':{},'button':''}
        elif self.form is not None and tag=='input' and a.get('type')!='checkbox':self.form['fields'][a['name']]=a.get('value','')
        elif self.form is not None and tag=='button':self.button=True
    def handle_data(self,data):
        if self.button:self.form['button']+=data
    def handle_endtag(self,tag):
        if tag=='button':self.button=False
        if tag=='form':self.forms.append(self.form);self.form=None

def start(folder):
    p=subprocess.Popen(['node',str(SERVER),folder],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    url=p.stdout.readline().strip()
    assert url.startswith('http://127.0.0.1:'),p.stderr.read() if not url else url
    return p,url

def stop(p):
    p.terminate();assert p.wait(timeout=10)==0

def get(url):
    with urllib.request.urlopen(url,timeout=5) as r:return r.status,r.geturl(),r.read().decode()

def post(url,fields,origin=None):
    req=urllib.request.Request(url+'/command',data=urllib.parse.urlencode(fields,doseq=True).encode(),headers={'Origin':origin or url,'Content-Type':'application/x-www-form-urlencoded'})
    try:
        with urllib.request.urlopen(req,timeout=5) as r:return r.status,r.geturl(),r.read().decode()
    except urllib.error.HTTPError as e:return e.code,e.geturl(),e.read().decode()

def form(html,name,**fields):
    matches=[f['fields'] for f in Forms(html).forms if f['button']==name]
    assert len(matches)==1,(name,len(matches))
    return {**matches[0],**fields}

def query(folder,sql,args=()):
    with sqlite3.connect('file:'+str(pathlib.Path(folder)/'workspace.sqlite')+'?mode=ro',uri=True) as d:return d.execute(sql,args).fetchall()

passed=0
def check(name,result):
    global passed
    assert result,name
    passed+=1;print('PASS',name,flush=True)

with tempfile.TemporaryDirectory(prefix='aq-http-') as folder:
    p,url=start(folder)
    try:
        status,_,html=get(url)
        check('actual initial empty workspace and labelled form',status==200 and 'Programme name' in html and not query(folder,'SELECT id FROM programme'))
        stale=form(html,'Create programme',label='Stale')
        status,programme,html=post(url,form(html,'Create programme',label='Computing'))
        q=query(folder,'SELECT id FROM programme')[0][0]
        check('programme form dispatch and durable row',status==200 and 'programme='+q in programme and '<h1>Computing</h1>' in html)
        check('stale signed form rejected',post(url,stale)[0]==400 and len(query(folder,'SELECT id FROM programme'))==1)
        for name,start_date,end_date in [('Year','2027-01-01','2027-12-31'),('Semester 1','2027-01-01','2027-06-30'),('Semester 2','2027-04-01','2027-08-31')]:
            status,_,html=post(url,form(html,'Create period',label=name,startDate=start_date,endDate=end_date));assert status==200
        periods=dict(query(folder,'SELECT label,id FROM academic_period'))
        check('overlapping and year periods persisted',len(periods)==3)
        status,_,html=post(url,form(html,'Register module',label='Year module',code='CS101',homePeriodId=periods['Year'],additionalPeriodIds=[periods['Semester 1'],periods['Semester 2']]))
        assert status==200
        status,_,html=post(url,form(html,'Register module',label='Repeat module',code='CS101',homePeriodId=periods['Semester 2']))
        modules=dict(query(folder,'SELECT label,id FROM module_instance'));m,n=modules['Year module'],modules['Repeat module']
        check('repeat code distinct IDs and exact memberships',status==200 and m!=n and query(folder,'SELECT count(*),sum(is_home) FROM module_period WHERE module_id=?',(m,))==[(3,1)])
        first=url+'/?module='+m;second=url+'/?module='+n
        check('year module appears in each period view',all('module='+m in get(url+'/?period='+i)[2] for i in periods.values()))
        _,_,html=get(first)
        status,_,html=post(url,form(html,'Save module',label='Renamed'))
        check('rename via form retains module identity',status==200 and query(folder,'SELECT label FROM module_instance WHERE id=?',(m,))==[('Renamed',)])
        status,_,html=post(url,form(html,'Register logical source',title='<Synthetic> shared'));s=query(folder,'SELECT id FROM academic_source')[0][0]
        status,_,html=post(url,form(html,'Associate source',sourceId=s))
        check('registered source linked and escaped',status==200 and '&lt;Synthetic&gt; shared (DOCUMENT)' in html and '<Synthetic>' not in html)
        _,_,other=get(second)
        check('unassociated source not in other module source list','&lt;Synthetic&gt; shared (DOCUMENT)' not in other)
        status,_,other=post(url,form(other,'Associate source',sourceId=s))
        check('shared source uses single logical ID',status==200 and query(folder,'SELECT count(*) FROM academic_source')==[(1,)] and query(folder,'SELECT count(*) FROM source_association')==[(2,)])
        _,_,html=get(first)
        archive=form(html,'Archive module',confirmed='yes')
        forged={**archive,'ticket':archive['ticket'][:-1]+('0' if archive['ticket'][-1]!='0' else '1')}
        check('tampered signed form rejected',post(url,forged)[0]==400 and query(folder,'SELECT archived FROM module_instance WHERE id=?',(m,))==[(0,)])
        check('cross-origin POST rejected',post(url,archive,'http://example.invalid')[0]==403)
        check('archive needs explicit confirmation',post(url,form(html,'Archive module'))[0]==400)
        status,_,html=post(url,archive)
        check('archive transaction and active period suppression',status==200 and 'Renamed (Archived)' in html and all('module='+m not in get(url+'/?period='+i)[2] for i in periods.values()))
        check('other module remains active',query(folder,'SELECT archived FROM module_instance WHERE id=?',(n,))==[(0,)])
        stop(p);p,url=start(folder);first=url+'/?module='+m
        _,_,html=get(first)
        check('actual process restart retains archive and identity','Renamed (Archived)' in html and m in html)
        status,_,html=post(url,form(html,'Restore module'))
        check('restore preserves source identity and history',status==200 and '<h1>Renamed</h1>' in html and '&lt;Synthetic&gt; shared (DOCUMENT)' in html and 'RestoreAcademicRecord' in html)
        check('all successful writes have atomic receipts and events',query(folder,'SELECT count(*) FROM operation_receipt')==query(folder,'SELECT count(*) FROM domain_event'))
        check('database integrity and referential consistency',query(folder,'PRAGMA integrity_check')==[('ok',)] and query(folder,'PRAGMA foreign_key_check')==[])
        print('P1_M05_HTTP_SLICE_PASSED',passed,flush=True)
    finally:stop(p)
