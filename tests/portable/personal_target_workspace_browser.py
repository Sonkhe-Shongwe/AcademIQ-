"""Synthetic P2-M02 FX-07 browser journey, using existing permitted Chromium."""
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
    p=subprocess.Popen(['node',str(SERVER),folder,'--personal-targets'],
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

def state(page,title,expected):
    return section(page,'Assessment: '+title).get_by_text('Submission status: '+expected,exact=True).count()==1

def date_field(page, action, label, value):
    # Native date/time widgets are focusable by Tab; fill uses browser input
    # semantics, not locale-dependent segmented keystrokes. Submission is keyboard.
    target=form(page,action).get_by_label(label,exact=True)
    focus(page,target)
    target.fill(value)
    assert target.input_value()==value

def register(page, url, route, title, date='', time='', zone=''):
    page.goto(url+route)
    action='Register assessment'
    type_text(page,'Assessment title',title,action)
    type_text(page,'Assessment type (assignment, exam, project, practical or other)','Assignment',action)
    if date: date_field(page,action,'Official date (blank = unknown)',date)
    if time: date_field(page,action,'Official local time (optional)',time)
    if zone: type_text(page,'Official time zone or UTC offset (optional)',zone,action)
    press(page,'button',action)
    assert state(page,title,'PENDING')
    return page.url[len(url):]

def target(page, value):
    date_field(page,'Save personal target','Personal target date (blank = clear)',value)
    press(page,'button','Save personal target')

with tempfile.TemporaryDirectory(prefix='aq-target-browser-',dir=os.environ['ACADEMIQ_QA_ROOT']) as folder, sync_playwright() as pw:
    proc=None
    browser=None
    try:
        proc,url=start(folder)
        browser=pw.chromium.launch(executable_path=os.environ['ACADEMIQ_CHROMIUM'])
        page=browser.new_page(viewport={'width':1280,'height':800})
        page.set_default_timeout(5000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url)
        page.keyboard.press('Tab')
        check('keyboard skip link and visible focus',page.locator(':focus').inner_text()=='Skip to content' and page.locator(':focus').evaluate('(e)=>getComputedStyle(e).outlineStyle')=='solid')
        page.keyboard.press('Enter')
        type_text(page,'Programme name','Synthetic programme')
        press(page,'button','Create programme')
        type_text(page,'Period name','Year')
        press(page,'button','Create period')
        type_text(page,'Module name','Synthetic module')
        press(page,'button','Register module')
        press(page,'link','Synthetic module')
        module_route=page.url[len(url):]
        a1=register(page,url,module_route,'A1')
        detail=section(page,'Assessment: A1')
        check('FX-07 A1 unknown official date and weight, no inferred target',detail.get_by_text('Unknown',exact=True).count()>=2 and detail.get_by_text('Personal target: Unknown',exact=True).count()==1)
        a2=register(page,url,module_route,'A2','2027-02-01')
        detail=section(page,'Assessment: A2')
        check('FX-07 A2 date-only and pending',detail.get_by_text('2027-02-01 (date only)',exact=True).count()==1 and state(page,'A2','PENDING'))
        a3=register(page,url,module_route,'A3','2027-02-02','09:00','Africa/Johannesburg')
        check('FX-07 A3 source zone and UTC',section(page,'Assessment: A3').get_by_text('2027-02-02 09:00 Africa/Johannesburg (UTC 2027-02-02T07:00:00.000Z)',exact=True).count()==1)
        page.goto(url+a2)
        target(page,'2027-01-30')
        detail=section(page,'Assessment: A2')
        check('FX-07 separate target and official date, status unchanged',detail.get_by_text('Personal target: 2027-01-30 (date only)',exact=True).count()==1 and detail.get_by_text('2027-02-01 (date only)',exact=True).count()==1 and state(page,'A2','PENDING'))
        target(page,'')
        check('clear target retains official date',section(page,'Assessment: A2').get_by_text('Personal target: Unknown',exact=True).count()==1 and section(page,'Assessment: A2').get_by_text('2027-02-01 (date only)',exact=True).count()==1)
        target(page,'2027-01-30')
        type_text(page,'Reason (optional)','Synthetic reviewed withdrawal','Review withdrawal')
        press(page,'button','Review withdrawal')
        check('withdrawal requires explicit review',page.get_by_text('Before: PENDING · After: WITHDRAWN',exact=True).count()==1 and button(page,'Confirm withdrawal').count()==1)
        confirm(page,'Confirm withdrawal','Confirm reviewed change')
        detail=section(page,'Assessment: A2')
        check('withdrawn retains target and official date without edit controls',state(page,'A2','WITHDRAWN') and detail.get_by_text('Personal target: 2027-01-30 (date only)',exact=True).count()==1 and detail.get_by_text('2027-02-01 (date only)',exact=True).count()==1 and button(page,'Save personal target').count()==0 and section(page,'Submission status history').get_by_text('WITHDRAWN',exact=False).count()>=1)
        stop(proc)
        proc,url=start(folder)
        page.goto(url+a2)
        check('actual restart retains reviewed withdrawal and separate target',state(page,'A2','WITHDRAWN') and section(page,'Assessment: A2').get_by_text('Personal target: 2027-01-30 (date only)',exact=True).count()==1)
        page.set_viewport_size({'width':390,'height':844})
        check('narrow viewport and no script errors',page.evaluate('document.documentElement.scrollWidth<=innerWidth') and not errors)
        print('P2_PERSONAL_TARGET_BROWSER_PASSED',passed,flush=True)
    finally:
        try:
            if browser is not None:browser.close()
        finally:stop(proc)
