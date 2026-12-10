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
        # Remaining M05 controls, using only real HTTP forms and trusted fixture setup.
        import re
        programme=url+'/?programme='+q
        _,_,html=get(programme)
        status,_,html=post(url,form(html,'Save programme',label='Computing updated',institution='Synthetic Institute',qualification='BSc'))
        check('programme edit preserves ID and optional metadata',status==200 and query(folder,'SELECT label,institution,qualification FROM programme WHERE id=?',(q,))==[('Computing updated','Synthetic Institute','BSc')])
        yr=url+'/?period='+periods['Year'];_,_,html=get(yr)
        status,_,html=post(url,form(html,'Save period',label='Academic year',zone='Africa/Johannesburg'))
        check('period edit keeps dates and identity',status==200 and query(folder,'SELECT label,start_date,end_date,zone FROM academic_period WHERE id=?',(periods['Year'],))==[('Academic year','2027-01-01','2027-12-31','Africa/Johannesburg')])
        _,_,html=get(first);status,_,html=post(url,form(html,'Save module',label='Renamed',creditsMilli='12000',startDate='2027-01-01',endDate='2027-12-31',scopeKnown='yes'))
        check('module metadata persisted',status==200 and query(folder,'SELECT credits_milli,start_date,end_date,scope_known FROM module_instance WHERE id=?',(m,))==[(12000,'2027-01-01','2027-12-31',1)])
        status,_,html=post(url,form(html,'Save memberships',homePeriodId=periods['Semester 1'],additionalPeriodIds=[periods['Year']]))
        check('membership edit retains ID and updates exact home',status==200 and query(folder,'SELECT period_id,is_home FROM module_period WHERE module_id=? ORDER BY is_home DESC',(m,))==[(periods['Semester 1'],1),(periods['Year'],0)])
        check('removed membership absent from period navigation','module='+m not in get(url+'/?period='+periods['Semester 2'])[2])
        check('active descendant archive is visibly blocked','Archive blocked' in get(programme)[2] and 'Archive blocked' in get(yr)[2])
        # Create a different programme/period, then exercise safe lifecycle and scope rejection.
        _,_,html=get(url);status,otherProgramme,html=post(url,form(html,'Create programme',label='Other programme'));assert status==200
        q2=query(folder,"SELECT id FROM programme WHERE label='Other programme'")[0][0]
        status,_,html=post(url,form(html,'Create period',label='Other period'));assert status==200
        p2=query(folder,"SELECT id FROM academic_period WHERE programme_id=?",(q2,))[0][0];otherPeriod=url+'/?period='+p2
        _,_,html=get(first)
        check('foreign programme membership refused',post(url,form(html,'Save memberships',homePeriodId=p2))[0]==400 and query(folder,'SELECT count(*) FROM module_period WHERE module_id=?',(m,))==[(2,)])
        _,_,html=get(otherPeriod);status,_,html=post(url,form(html,'Archive period',confirmed='yes'));assert status==200
        _,_,html=get(otherProgramme);status,_,html=post(url,form(html,'Archive programme',confirmed='yes'))
        check('programme and period archive through reviewed forms',status==200 and query(folder,'SELECT archived FROM programme WHERE id=?',(q2,))==[(1,)] and query(folder,'SELECT archived FROM academic_period WHERE id=?',(p2,))==[(1,)])
        _,_,html=get(otherPeriod);check('restore requires active ancestor',post(url,form(html,'Restore period'))[0]==400)
        _,_,html=get(otherProgramme);assert post(url,form(html,'Restore programme'))[0]==200
        _,_,html=get(otherPeriod);status,_,html=post(url,form(html,'Restore period'))
        check('parent-first restore preserves both IDs',status==200 and query(folder,'SELECT archived FROM academic_period WHERE id=?',(p2,))==[(0,)])
        # Work and desired reminders, not OS notifications.
        _,_,html=get(first);assert post(url,form(html,'Create task',title='Completed work'))[0]==200
        t=query(folder,"SELECT id FROM task WHERE title='Completed work'")[0][0];taskUrl=first+'&task='+t
        _,_,html=get(taskUrl);assert post(url,form(html,'Complete task'))[0]==200
        _,_,html=get(first);assert post(url,form(html,'Create task',title='Pending work',date='2027-12-31'))[0]==200
        u=query(folder,"SELECT id FROM task WHERE title='Pending work'")[0][0];pendingUrl=first+'&task='+u
        _,_,html=get(pendingUrl);status,_,html=post(url,form(html,'Create reminder',trigger='2099-01-01T12:00:00Z',enabled='yes'))
        r=query(folder,'SELECT id FROM reminder_rule WHERE task_id=?',(u,))[0][0];ruleUrl=pendingUrl+'&rule='+r
        check('task and explicit UTC reminder forms persist',status==200 and query(folder,'SELECT desired_state,native_ref FROM reminder_intent WHERE rule_id=?',(r,))==[('SCHEDULED',None)])
        _,_,html=get(taskUrl);check('completed history displayed with no completion mutation', 'Task history: Completed work' in html and '<li>COMPLETE</li>' in html and 'Complete task</button>' not in html)
        _,_,html=get(first);assert post(url,form(html,'Archive module',confirmed='yes'))[0]==200
        _,_,html=get(ruleUrl);check('archived task history and cancelled desired intent visible','Active work and reminders suppressed.' in html and 'Generation 2 · CANCELLED' in html and 'Save reminder review</button>' not in html)
        stop(p);p,url=start(folder);first=url+'/?module='+m;pendingUrl=first+'&task='+u;ruleUrl=pendingUrl+'&rule='+r
        _,_,html=get(first);assert post(url,form(html,'Restore module'))[0]==200
        _,_,html=get(ruleUrl);check('restore exposes reminder review but not automatic scheduling','Disabled; review required' in html and 'Generation 2 · CANCELLED' in html)
        status,_,html=post(url,form(html,'Save reminder review',trigger='2099-02-01T12:00:00Z',enabled='yes'))
        check('review creates third generation and retains previous',status==200 and query(folder,'SELECT generation,desired_state,native_ref FROM reminder_intent WHERE rule_id=? ORDER BY generation',(r,))==[(1,'SCHEDULED',None),(2,'CANCELLED',None),(3,'SCHEDULED',None)])
        def rejected_get(u):
            try:get(u);return False
            except urllib.error.HTTPError as e:return e.code==400
        check('task details cannot cross module scope',rejected_get(url+'/?module='+n+'&task='+u))
        # Real custody/revision setup, synthetic candidate rows; no browser import shortcut.
        stop(p)
        fixture=ROOT/'tests/portable/workspace_fixture.cjs'
        subprocess.run(['node',str(fixture),folder,s,m,n],check=True,capture_output=True,text=True)
        p,url=start(folder);first=url+'/?module='+m;second=url+'/?module='+n
        a=get(first+'&source='+s)[2];b=get(second+'&source='+s)[2]
        check('scoped revision display and distinct candidate facts','fixture-M1' in a and 'fixture-M2' not in a and 'fixture-M2' in b and 'fixture-M1' not in b and 'Source revisions' in a and query(folder,'SELECT count(*),count(DISTINCT blob_id) FROM source_revision')==[(2,1)])
        _,_,html=get(first);assert post(url,form(html,'Register logical source',title='Not associated'))[0]==200
        sid=query(folder,"SELECT id FROM academic_source WHERE title='Not associated'")[0][0]
        check('unassociated revision route refused',rejected_get(first+'&source='+sid))
        # 1/5/10 fixtures and pagination: use the other programme to avoid global truncation.
        otherProgramme=url+'/?programme='+q2;_,_,html=get(otherProgramme)
        for label in ['One','Five','Ten','Paged']:
            status,_,html=post(url,form(html,'Create period',label=label));assert status==200
        for label,count in [('One',1),('Five',5),('Ten',10),('Paged',21)]:
            pid=query(folder,'SELECT id FROM academic_period WHERE programme_id=? AND label=?',(q2,label))[0][0]
            for j in range(count):
                status,_,html=post(url,form(html,'Register module',label=label+' '+str(j),code='CS101',homePeriodId=pid));assert status==200
            view=url+'/?period='+pid;page=get(view)[2];ids=re.findall(r'href="/\?module=([^"&]+)"',page)
            if count<=20:check(label+' exact module view count',len(ids)==count and len(set(ids))==count)
            else:
                match=re.search(r'href="([^"]+)">Next modules page',page);assert match
                nextPage=get(url+match.group(1).replace('&amp;','&'))[2];otherIds=re.findall(r'href="/\?module=([^"&]+)"',nextPage)
                check('paged period view exact distinct total',len(ids)==20 and len(otherIds)==1 and len(set(ids+otherIds))==21 and 'More available.' in page and 'More available.' not in nextPage)
        check('final integrity and only deduplication receipt lacks event',query(folder,'PRAGMA integrity_check')==[('ok',)] and not query(folder,'PRAGMA foreign_key_check') and query(folder,'SELECT command_id FROM operation_receipt EXCEPT SELECT command_id FROM domain_event')==[('fixture-1',)] and not query(folder,'SELECT command_id FROM domain_event EXCEPT SELECT command_id FROM operation_receipt'))
        print('P1_M05_HTTP_EXPANDED_PASSED',passed,flush=True)
    finally:stop(p)
