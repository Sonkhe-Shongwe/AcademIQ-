"""Synthetic P2-M05 FX-09 overview browser journey, using existing permitted Chromium."""
import os, pathlib, subprocess, tempfile
from playwright.sync_api import sync_playwright

ROOT=pathlib.Path(__file__).resolve().parents[2]
SERVER=ROOT/'src/portable/workspace/server.cjs'
passed=0

def check(name, ok):
    global passed
    assert ok, name
    passed+=1
    print('PASS',name,flush=True)

def start(folder):
    p=subprocess.Popen(['node',str(SERVER),folder,'--dependencies'],
                       stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    url=p.stdout.readline().strip()
    if not url.startswith('http://127.0.0.1:'):
        p.terminate()
        p.wait(timeout=10)
        raise RuntimeError('SERVER_START')
    return p,url

def stop(p):
    if p is not None and p.poll() is None:
        p.terminate()
        assert p.wait(timeout=10)==0

def focus(page, locator):
    element=locator.element_handle(timeout=5000)
    for _ in range(160):
        if element.evaluate('(e)=>e===document.activeElement'):
            return
        page.keyboard.press('Tab')
    raise AssertionError('KEYBOARD_REACHABILITY')

def button(page,name):
    return page.get_by_role('button',name=name,exact=True)

def form(page,name):
    return page.locator('form').filter(has=button(page,name))

def type_text(page, label, value, action=None):
    target=(form(page,action) if action else page).get_by_label(label,exact=True)
    focus(page,target)
    page.keyboard.press('Control+a')
    page.keyboard.type(value)

def press(page, role, name):
    focus(page,page.get_by_role(role,name=name,exact=True))
    with page.expect_navigation(wait_until='load',timeout=10000):
        page.keyboard.press('Enter')

def confirm(page,action,label):
    focus(page,form(page,action).get_by_label(label,exact=True))
    page.keyboard.press('Space')
    press(page,'button',action)

def section(page,title):
    return page.locator('section').filter(has=page.get_by_role('heading',name=title,exact=True))

def value(page,title,text):
    return section(page,'Task: '+title).get_by_text(text,exact=True).count()==1

def select_field(page,action,label,name):
    # Nested SELECT options are included in Playwright label matching.
    # Scope by the stable field name, verify the visible associated label,
    # and keep real Tab/keyboard input rather than programmatic selection.
    field=form(page,action).locator('select[name="'+name+'"]')
    assert field.count()==1, 'SELECT_FIELD_UNIQUE'
    assert field.evaluate("(e)=>Array.from(e.labels).map(l=>Array.from(l.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim())")==[label], 'SELECT_LABEL'
    return field

def choice(page,action,label,index,expected):
    field=select_field(page,action,label,'taskPriority')
    focus(page,field)
    page.keyboard.press('Home')
    for _ in range(index):
        page.keyboard.press('ArrowDown')
    assert field.input_value()==expected

def create(page,title,minutes,priority=2,split=False):
    action='Create task'
    type_text(page,'Task title',title,action)
    type_text(page,'Remaining minutes',str(minutes),action)
    choice(page,action,'Priority',priority,['LOW','NORMAL','HIGH','URGENT'][priority])
    if split:
        focus(page,form(page,action).get_by_label('Allow workload splitting',exact=True))
        page.keyboard.press('Space')
    press(page,'button',action)

from datetime import datetime, timezone, timedelta
FIXTURE_DAY=datetime.now(timezone.utc).date()
def stable_day():
    assert datetime.now(timezone.utc).date()==FIXTURE_DAY, 'FIXTURE_DAY_ROLLOVER'

def dated_task(page,title,offset=None):
    type_text(page,'Task title',title,'Create task')
    type_text(page,'Remaining minutes','30','Create task')
    if offset is not None:
        field=form(page,'Create task').get_by_label('Task target date (optional)',exact=True)
        focus(page,field)
        field.fill((FIXTURE_DAY+timedelta(days=offset)).isoformat())
    press(page,'button','Create task')

def overview(page):
    press(page,'link','Today & Overview')

with tempfile.TemporaryDirectory(prefix='aq-overview-browser-',dir=os.environ['ACADEMIQ_QA_ROOT']) as folder, sync_playwright() as pw:
    proc=None
    browser=None
    try:
        proc,url=start(folder)
        browser=pw.chromium.launch(executable_path=os.environ['ACADEMIQ_CHROMIUM'])
        page=browser.new_page(viewport={'width':1280,'height':800})
        page.set_default_timeout(5000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url+'/?work=1')
        overview(page)
        check('keyboard overview empty state',page.get_by_role('heading',name='Today & Overview',exact=True).count()==1 and page.get_by_text('Outstanding records: 0',exact=True).count()==1)
        for title,offset in [('Past task',-1),('Today task',0),('Future task',1),('Unknown task',None)]:
            page.goto(url+'/?work=1')
            dated_task(page,title,offset)
        overview(page)
        stable_day()
        check('correct triage groups and unknown follow-up',all(section(page,group).get_by_role('link',name=title,exact=True).count()==1 for group,title in [('Overdue','Past task'),('Today','Today task'),('Upcoming','Future task'),('Requires follow-up','Unknown task')]) and section(page,'Overdue').get_by_role('link',name='Unknown task',exact=True).count()==0)
        press(page,'link','Past task')
        press(page,'button','Complete task')
        overview(page)
        check('keyboard completion removes outstanding item',page.get_by_role('link',name='Past task',exact=True).count()==0)
        press(page,'link','Programmes')
        type_text(page,'Programme name','Synthetic programme')
        press(page,'button','Create programme')
        type_text(page,'Period name','Year')
        press(page,'button','Create period')
        type_text(page,'Module name','Synthetic module')
        press(page,'button','Register module')
        press(page,'link','Synthetic module')
        type_text(page,'Assessment title','Unknown assessment','Register assessment')
        # Assessment kind is a text input in the adopted manual form.
        kind=form(page,'Register assessment').locator('[name="assessmentKind"]')
        focus(page,kind)
        page.keyboard.press('Control+a')
        page.keyboard.type('Assignment')
        press(page,'button','Register assessment')
        overview(page)
        check('assessment link and independent status visible',section(page,'Requires follow-up').get_by_role('link',name='Unknown assessment',exact=True).count()==1 and section(page,'Requires follow-up').get_by_text('PENDING',exact=True).count()==1)
        press(page,'link','Unknown assessment')
        check('keyboard assessment detail reached',page.get_by_role('heading',name='Assessment: Unknown assessment',exact=True).count()==1)
        stop(proc)
        proc,url=start(folder)
        page.goto(url)
        overview(page)
        stable_day()
        check('restart retains triage and completion exclusion',section(page,'Today').get_by_role('link',name='Today task',exact=True).count()==1 and section(page,'Requires follow-up').get_by_role('link',name='Unknown assessment',exact=True).count()==1 and page.get_by_role('link',name='Past task',exact=True).count()==0)
        page.set_viewport_size({'width':390,'height':844})
        check('narrow layout without script errors',page.evaluate('document.documentElement.scrollWidth<=innerWidth') and not errors)
        print('P2_DAILY_OVERVIEW_BROWSER_PASSED',passed,flush=True)
    finally:
        try:
            if browser is not None:browser.close()
        finally:stop(proc)
