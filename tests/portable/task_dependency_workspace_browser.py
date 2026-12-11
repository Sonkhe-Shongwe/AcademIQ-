"""Synthetic P2-M04 FX-08 dependency browser journey, using existing permitted Chromium."""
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

def allocation(page,second):
    target=form(page,'Review task split').get_by_label('Subtasks (one per line, minutes: title)',exact=True)
    focus(page,target)
    page.keyboard.press('Control+a')
    page.keyboard.type('45: Part A')
    page.keyboard.press('Enter')
    page.keyboard.type(str(second)+': Part B')
    press(page,'button','Review task split')

def add(page,title,direction='AFTER'):
    field=select_field(page,'Add dependency','Related task','dependencyTask')
    # Select via keyboard by locating the visible option's index.
    choices=field.locator('option').all_text_contents()
    index=next(i for i,text in enumerate(choices) if text.startswith(title+' · '))
    focus(page,field)
    page.keyboard.press('Home')
    for _ in range(index):
        page.keyboard.press('ArrowDown')
    assert field.locator('option:checked').inner_text().startswith(title+' · ')
    d=select_field(page,'Add dependency','Dependency direction','dependencyDirection')
    focus(page,d)
    page.keyboard.press('End' if direction=='AFTER' else 'Home')
    assert d.input_value()==direction
    press(page,'button','Add dependency')

with tempfile.TemporaryDirectory(prefix='aq-dependency-browser-',dir=os.environ['ACADEMIQ_QA_ROOT']) as folder, sync_playwright() as pw:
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
        create(page,'First',120,split=True)
        first=page.url[len(url):]
        create(page,'Second',30)
        second=page.url[len(url):]
        page.goto(url+first)
        add(page,'Second')
        check('keyboard add directed dependency',section(page,'Dependencies').get_by_role('link',name='Second',exact=True).count()==1 and section(page,'Dependencies').get_by_text('Successor:',exact=False).count()>=1)
        check('attached dependency suppresses split/archive controls',button(page,'Review task split').count()==0 and button(page,'Review task archive').count()==0)
        page.goto(url+second)
        add(page,'First')
        check('keyboard cycle rejection',page.get_by_role('alert').inner_text()=='CONFLICT')
        page.goto(url+first)
        press(page,'button','Remove dependency: Second')
        check('keyboard remove restores split/archive',button(page,'Review task split').count()==1 and button(page,'Review task archive').count()==1)
        type_text(page,'Actual minutes','20','Record effort')
        press(page,'button','Record effort')
        press(page,'button','Complete task')
        type_text(page,'Remaining minutes after reopening','45','Reopen task')
        press(page,'button','Reopen task')
        check('keyboard reopen with history and explicit estimate',value(page,'First','State: OPEN') and value(page,'First','Remaining estimate: 45 minutes') and section(page,'Task history: First').get_by_text('REOPEN',exact=True).count()==1 and section(page,'Task history: First').get_by_text('EFFORT · Actual effort: 20 minutes',exact=True).count()==1)
        add(page,'Second')
        stop(proc)
        proc,url=start(folder)
        page.goto(url+first)
        check('restart retains graph and reopening',value(page,'First','Remaining estimate: 45 minutes') and button(page,'Remove dependency: Second').count()==1 and section(page,'Task history: First').get_by_text('REOPEN',exact=True).count()==1)
        # Select a different academic scope using the accessible GET form.
        press(page,'link','Programmes')
        type_text(page,'Programme name','Synthetic programme')
        press(page,'button','Create programme')
        type_text(page,'Period name','Year')
        press(page,'button','Create period')
        type_text(page,'Module name','Synthetic module')
        press(page,'button','Register module')
        press(page,'link','Synthetic module')
        create(page,'Module task',30)
        module_task_url=page.url[len(url):]
        page.goto(url+first)
        scope=select_field(page,'Choose dependency scope','Dependency task scope','depScope')
        focus(page,scope)
        page.keyboard.press('End')
        assert scope.input_value()!='independent'
        press(page,'button','Choose dependency scope')
        confirmation=form(page,'Add dependency').get_by_label('Confirm dependency across task scopes',exact=True)
        check('cross-scope checkbox is required and initially clear',confirmation.count()==1 and confirmation.evaluate('(e)=>e.required') and not confirmation.is_checked())
        focus(page,confirmation)
        page.keyboard.press('Space')
        add(page,'Module task')
        check('keyboard confirmed cross-scope edge visible from both endpoints',section(page,'Dependencies').get_by_role('link',name='Module task',exact=True).count()==1 and button(page,'Remove dependency: Module task').count()==1)
        page.goto(url+module_task_url)
        assert section(page,'Dependencies').get_by_role('link',name='First',exact=True).count()==1
        page.set_viewport_size({'width':390,'height':844})
        check('narrow layout and no script errors',page.evaluate('document.documentElement.scrollWidth<=innerWidth') and not errors)
        print('P2_TASK_DEPENDENCY_WORKSPACE_BROWSER_PASSED',passed,flush=True)
    finally:
        try:
            if browser is not None:browser.close()
        finally:stop(proc)
