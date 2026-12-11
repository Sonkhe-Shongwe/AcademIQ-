"""Synthetic P2-M01 browser journey, using existing permitted Chromium."""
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
    p=subprocess.Popen(['node',str(SERVER),folder,'--assessment'],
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

def correction(page,title):
    action='Review official correction'
    type_text(page,'Assessment title',title,action)
    type_text(page,'Weight in basis points (1500 = 15%; blank = unknown)','1500',action)
    type_text(page,'Reason (optional)','Synthetic correction',action)
    press(page,'button',action)

with tempfile.TemporaryDirectory(prefix='aq-p2-browser-',dir=os.environ['ACADEMIQ_QA_ROOT']) as folder, sync_playwright() as pw:
    proc=None
    browser=None
    try:
        proc,url=start(folder)
        browser=pw.chromium.launch(executable_path=os.environ['ACADEMIQ_CHROMIUM'])
        page=browser.new_page(viewport={'width':1280,'height':800})
        page.set_default_timeout(5000)
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.goto(url)
        page.keyboard.press('Tab')
        check('keyboard skip link and visible focus',page.locator(':focus').inner_text()=='Skip to content' and page.locator(':focus').evaluate('(e)=>getComputedStyle(e).outlineStyle')=='solid')
        page.keyboard.press('Enter')
        check('skip link reaches main',page.locator(':focus').get_attribute('id')=='main')
        type_text(page,'Programme name','Synthetic programme')
        press(page,'button','Create programme')
        type_text(page,'Period name','Year')
        press(page,'button','Create period')
        type_text(page,'Module name','Synthetic module')
        press(page,'button','Register module')
        press(page,'link','Synthetic module')
        module_route=page.url[len(url):]
        type_text(page,'Assessment title','Synthetic assignment','Register assessment')
        type_text(page,'Assessment type (assignment, exam, project, practical or other)','Assignment','Register assessment')
        press(page,'button','Register assessment')
        assessment_route=page.url[len(url):]
        detail=section(page,'Assessment: Synthetic assignment')
        check('keyboard registration shows pending and honest unknowns',state(page,'Synthetic assignment','PENDING') and detail.get_by_text('Unknown',exact=True).count()>=2)
        check('separate personal target is not invented',detail.get_by_text('Personal target: Not available in this milestone.',exact=True).count()==1)
        correction(page,'Corrected assignment')
        check('correction preview shows explicit before and after',page.get_by_role('heading',name='Review official correction',level=1).count()==1 and page.get_by_text('Before: Synthetic assignment · After: Corrected assignment',exact=True).count()==1 and page.get_by_text('Before: Unknown · After: 15%',exact=True).count()==1)
        press(page,'link','Return without applying')
        check('return without applying leaves original assessment',state(page,'Synthetic assignment','PENDING') and section(page,'Official revision history').get_by_text('Revision 2',exact=False).count()==0)
        correction(page,'Corrected assignment')
        confirm(page,'Confirm official correction','Confirm reviewed change')
        check('keyboard confirmation preserves original and corrected history',state(page,'Corrected assignment','PENDING') and section(page,'Official revision history').get_by_text('Revision 1',exact=False).count()>=1 and section(page,'Official revision history').get_by_text('Revision 2',exact=False).count()>=1)
        press(page,'button','Record submission')
        check('submission is explicit',state(page,'Corrected assignment','SUBMITTED'))
        press(page,'button','Record completion')
        check('completion is a separate explicit state',state(page,'Corrected assignment','COMPLETED'))
        type_text(page,'Reason (optional)','Synthetic reopen','Reopen assessment')
        confirm(page,'Reopen assessment','Confirm this action')
        check('reopen retains prior status history',state(page,'Corrected assignment','PENDING') and section(page,'Submission status history').get_by_text('SUBMITTED',exact=False).count()>=1 and section(page,'Submission status history').get_by_text('COMPLETED',exact=False).count()>=1)
        # The existing task-only reminder is unrelated to the assessment.
        page.goto(url+module_route)
        type_text(page,'Task title','Independent task')
        press(page,'button','Create task')
        press(page,'link','Independent task')
        type_text(page,'Follow-up UTC (YYYY-MM-DDTHH:mm:ssZ)','2099-01-01T12:00:00Z')
        press(page,'button','Create reminder')
        rule=page.get_by_role('link',name=__import__('re').compile('^Reminder aq-')).inner_text()
        press(page,'link',rule)
        reminder_route=page.url[len(url):]
        assert page.get_by_text('Generation 1 · SCHEDULED',exact=True).count()==1
        page.goto(url+assessment_route)
        type_text(page,'Reason (optional)','Synthetic withdrawal','Review withdrawal')
        press(page,'button','Review withdrawal')
        check('withdrawal preview preserves explicit distinction',page.get_by_text('Before: PENDING · After: WITHDRAWN',exact=True).count()==1)
        confirm(page,'Confirm withdrawal','Confirm reviewed change')
        check('withdrawn state is read-only with history',state(page,'Corrected assignment','WITHDRAWN') and button(page,'Record submission').count()==0 and button(page,'Review withdrawal').count()==0 and section(page,'Official revision history').get_by_text('Revision 2',exact=False).count()>=1)
        page.goto(url+reminder_route)
        check('unrelated task reminder remains scheduled after withdrawal',page.get_by_text('Generation 1 · SCHEDULED',exact=True).count()==1 and page.get_by_text('CANCELLED',exact=False).count()==0)
        stop(proc)
        proc,url=start(folder)
        page.goto(url+assessment_route)
        check('actual restart preserves withdrawal and revision history',state(page,'Corrected assignment','WITHDRAWN') and section(page,'Official revision history').get_by_text('Revision 2',exact=False).count()>=1)
        page.set_viewport_size({'width':390,'height':844})
        check('narrow assessment viewport has no horizontal overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        check('no browser script errors',not errors)
        print('P2_ASSESSMENT_BROWSER_PASSED',passed,flush=True)
    finally:
        try:
            if browser is not None:browser.close()
        finally:stop(proc)
