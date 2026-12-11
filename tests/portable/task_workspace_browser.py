"""Synthetic P2-M03 FX-08 task browser journey, using existing permitted Chromium."""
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
    p=subprocess.Popen(['node',str(SERVER),folder,'--tasks'],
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

def allocation(page,second):
    target=form(page,'Review task split').get_by_label('Subtasks (one per line, minutes: title)',exact=True)
    focus(page,target)
    page.keyboard.press('Control+a')
    page.keyboard.type('45: Part A')
    page.keyboard.press('Enter')
    page.keyboard.type(str(second)+': Part B')
    press(page,'button','Review task split')

with tempfile.TemporaryDirectory(prefix='aq-task-browser-',dir=os.environ['ACADEMIQ_QA_ROOT']) as folder, sync_playwright() as pw:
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
        press(page,'link','Independent tasks')
        create(page,'T1',120,split=True)
        original=page.url[len(url):]
        check('independent task and priority',value(page,'T1','State: OPEN') and value(page,'T1','Remaining estimate: 120 minutes') and value(page,'T1','Priority: HIGH'))
        allocation(page,80)
        check('invalid 125 minute allocation refused',page.get_by_role('alert').inner_text()=='INVALID_INPUT')
        page.goto(url+original)
        allocation(page,75)
        check('valid split review shows allocation before mutation',page.get_by_text('Allocated: 120 / 120 minutes. Parent remaining workload becomes zero.',exact=True).count()==1 and button(page,'Confirm task split').count()==1)
        press(page,'link','Return without applying')
        assert value(page,'T1','State: OPEN') and value(page,'T1','Remaining estimate: 120 minutes')
        allocation(page,75)
        confirm(page,'Confirm task split','Confirm reviewed task change')
        check('confirmed split preserves 45 plus 75 and zero parent',value(page,'T1','State: SPLIT') and value(page,'T1','Remaining estimate: 0 minutes') and page.get_by_text('Part A · OPEN · 45 min · HIGH',exact=True).count()==1 and page.get_by_text('Part B · OPEN · 75 min · HIGH',exact=True).count()==1)
        press(page,'link','Part A')
        child=page.url[len(url):]
        type_text(page,'Actual minutes','20','Record effort')
        press(page,'button','Record effort')
        check('actual effort separate from estimate',value(page,'Part A','Remaining estimate: 45 minutes') and section(page,'Task history: Part A').get_by_text('EFFORT · Actual effort: 20 minutes',exact=True).count()==1)
        type_text(page,'Task title','Part A edited','Save task')
        choice(page,'Save task','Priority',3,'URGENT')
        press(page,'button','Save task')
        target=form(page,'Save task target').get_by_label('Task target date (optional)',exact=True)
        focus(page,target)
        target.fill('2027-02-03')
        press(page,'button','Save task target')
        check('edit priority and date-only postponement',value(page,'Part A edited','Priority: URGENT') and value(page,'Part A edited','Target: 2027-02-03 (date only)') and value(page,'Part A edited','Remaining estimate: 45 minutes'))
        press(page,'button','Review task archive')
        assert button(page,'Confirm task archive').count()==1
        confirm(page,'Confirm task archive','Confirm reviewed task change')
        check('reviewed archive retains estimate and effort',value(page,'Part A edited','State: ARCHIVED') and value(page,'Part A edited','Remaining estimate: 45 minutes') and section(page,'Task history: Part A edited').get_by_text('EFFORT · Actual effort: 20 minutes',exact=True).count()==1 and button(page,'Record effort').count()==0)
        press(page,'button','Restore task')
        check('restore returns prior open state',value(page,'Part A edited','State: OPEN') and value(page,'Part A edited','Remaining estimate: 45 minutes'))
        press(page,'button','Complete task')
        check('completion retains prior effort',value(page,'Part A edited','State: COMPLETED') and value(page,'Part A edited','Remaining estimate: 0 minutes') and section(page,'Task history: Part A edited').get_by_text('EFFORT · Actual effort: 20 minutes',exact=True).count()==1)
        # Module and assessment association use the existing academic workspace.
        press(page,'link','Programmes')
        type_text(page,'Programme name','Synthetic programme')
        press(page,'button','Create programme')
        type_text(page,'Period name','Year')
        press(page,'button','Create period')
        type_text(page,'Module name','Synthetic module')
        press(page,'button','Register module')
        press(page,'link','Synthetic module')
        type_text(page,'Assessment title','A1','Register assessment')
        type_text(page,'Assessment type (assignment, exam, project, practical or other)','Assignment','Register assessment')
        press(page,'button','Register assessment')
        field=select_field(page,'Create task','Linked assessment (optional)','taskAssessment')
        focus(page,field)
        page.keyboard.press('End')
        assert field.input_value()!=''
        create(page,'Linked task',30,priority=1)
        check('assessment-linked task shows its association',section(page,'Task: Linked task').get_by_role('link',name='A1',exact=True).count()==1)
        press(page,'button','Complete task')
        focus(page,section(page,'Task: Linked task').get_by_role('link',name='A1',exact=True))
        with page.expect_navigation(wait_until='load',timeout=10000):
            page.keyboard.press('Enter')
        check('task completion does not submit assessment',section(page,'Assessment: A1').get_by_text('Submission status: PENDING',exact=True).count()==1)
        stop(proc)
        proc,url=start(folder)
        page.goto(url+child)
        check('restart retains task state and actual effort',value(page,'Part A edited','State: COMPLETED') and section(page,'Task history: Part A edited').get_by_text('EFFORT · Actual effort: 20 minutes',exact=True).count()==1)
        page.set_viewport_size({'width':390,'height':844})
        check('narrow layout and no script errors',page.evaluate('document.documentElement.scrollWidth<=innerWidth') and not errors)
        print('P2_TASK_WORKSPACE_BROWSER_PASSED',passed,flush=True)
    finally:
        try:
            if browser is not None:browser.close()
        finally:stop(proc)
