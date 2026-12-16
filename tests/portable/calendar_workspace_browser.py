"""Synthetic opt-in v14 calendar journey using existing permitted Chromium.
No installation or native acceptance claim. Run under the existing pinned harness.
"""
import os
import pathlib
import re
import subprocess
import tempfile
from playwright.sync_api import sync_playwright

ROOT=pathlib.Path(__file__).resolve().parents[2]
SERVER=ROOT/'src/portable/workspace/server.cjs'
DATE='2027-02-01'
CAL='/?calendar=1&view=day&date='+DATE
passed=0

def check(name, ok):
    global passed
    assert ok, name
    passed+=1
    print('PASS',name,flush=True)

def start(folder):
    p=subprocess.Popen(['node',str(SERVER),folder,'--calendar'],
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
    for _ in range(220):
        if element.evaluate('(e)=>e===document.activeElement'):
            return
        page.keyboard.press('Tab')
    raise AssertionError('KEYBOARD_REACHABILITY')

def button(page,name,scope=None):
    return (scope or page).get_by_role('button',name=name,exact=True)

def form(page,name,scope=None):
    return (scope or page).locator('form').filter(has=button(page,name))

def submit(page,name,scope=None):
    target=button(page,name,scope)
    focus(page,target)
    with page.expect_navigation(wait_until='load',timeout=10000):
        page.keyboard.press('Enter')

def field(page,action,name,value,scope=None):
    target=form(page,action,scope).locator('[name="'+name+'"]')
    focus(page,target)
    target.fill(value)

def select(page,action,name,index,scope=None):
    target=form(page,action,scope).locator('select[name="'+name+'"]')
    assert target.evaluate('(e)=>e.labels.length===1'), 'SELECT_LABEL'
    focus(page,target)
    page.keyboard.press('Home')
    for _ in range(index):
        page.keyboard.press('ArrowDown')

def toggle(page,action,name,scope=None):
    target=form(page,action,scope).locator('[name="'+name+'"]')
    focus(page,target)
    page.keyboard.press('Space')

def section(page,title):
    return page.locator('section').filter(has=page.get_by_role('heading',name=title,exact=True))

def nav(page,name,scope=None):
    target=(scope or page).get_by_role('link',name=name,exact=True)
    focus(page,target)
    with page.expect_navigation(wait_until='load',timeout=10000):
        page.keyboard.press('Enter')

def time_range(page,action,start_time,end_time,scope=None):
    field(page,action,'start',DATE+'T'+start_time,scope)
    field(page,action,'end',DATE+'T'+end_time,scope)

def sessions(page):
    return section(page,'Confirmed study sessions').locator('article')

def session_state(page,state):
    # Match the rendered status field, not action labels in the entire card.
    return sessions(page).filter(has=page.locator('p').filter(
        has_text=re.compile(r' · '+re.escape(state)+r' · ')))

def metric(page,label):
    return section(page,'Calendar capacity').locator('div').filter(
        has=page.get_by_text(label,exact=True)).locator('dd').inner_text()

with tempfile.TemporaryDirectory(prefix='aq-calendar-browser-',dir=os.environ['ACADEMIQ_QA_ROOT']) as folder, sync_playwright() as pw:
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
        nav(page,'Calendar')
        check('keyboard calendar navigation and empty explicit capacity',page.get_by_role('heading',name='Calendar and replanning',exact=True).count()==1 and metric(page,'Remaining calendar space')=='0 min')
        page.goto(url+CAL)
        nav(page,'Week',page.get_by_role('navigation',name='Calendar views'))
        check('keyboard week navigation and bounded period view','view=week' in page.url)
        page.goto(url+CAL)
        field(page,'Show period','date',DATE)
        field(page,'Show period','until','2027-02-15')
        submit(page,'Show period')
        check('period controls and range navigation','view=period' in page.url and page.get_by_role('link',name='Next range',exact=True).count()==1)
        page.goto(url+'/?work=1')
        field(page,'Create task','taskTitle','Synthetic study')
        field(page,'Create task','taskMinutes','60')
        select(page,'Create task','taskPriority',1)
        toggle(page,'Create task','splittable')
        submit(page,'Create task')
        page.goto(url+CAL)
        time_range(page,'Add one-off availability','09:00','10:30')
        submit(page,'Add one-off availability')
        field(page,'Add one-off commitment','label','Class')
        time_range(page,'Add one-off commitment','10:00','10:30')
        submit(page,'Add one-off commitment')
        check('explicit capacity subtracts fixed commitments',metric(page,'Capacity after commitments')=='60 min' and metric(page,'Remaining calendar space')=='60 min')
        select(page,'Place session','taskId',1)
        time_range(page,'Place session','09:00','09:30')
        toggle(page,'Place session','locked')
        submit(page,'Place session')
        check('locked manual placement and remaining space',sessions(page).count()==1 and 'Locked' in sessions(page).first.inner_text() and metric(page,'Remaining calendar space')=='30 min')
        agenda = section(page,'Study agenda')
        jump = agenda.get_by_role('link',name=re.compile(r'^Synthetic study\b'))
        target = jump.get_attribute('href')
        focus(page,jump)
        page.keyboard.press('Enter')
        check('agenda identifies time and lock state and focuses the session for editing',
              '09:00 to 09:30' in agenda.inner_text() and 'Planned · Locked' in agenda.inner_text()
              and target == '#'+sessions(page).first.get_attribute('id')
              and page.locator(':focus').get_attribute('id') == target[1:])
        submit(page,'Preview plan')
        check('feasible review shows before and after',page.get_by_text('Solver status: FEASIBLE',exact=True).count()==1 and section(page,'Current confirmed sessions in selected range').locator('li').count()==1 and section(page,'Proposed sessions in selected range').locator('li').count()==2)
        submit(page,'Reject proposal')
        check('keyboard cancellation preserves confirmed session',sessions(page).count()==1 and metric(page,'Remaining calendar space')=='30 min')
        field(page,'Preview plan','bufferMinutes','15')
        field(page,'Preview plan','preferredWindows','2027-02-01T09:30/2027-02-01T10:00')
        submit(page,'Preview plan')
        check('explicit preferences and buffer shortfall visible in review',page.get_by_text('Buffer: 15 minutes.',exact=False).count()==1 and page.get_by_text('Total shortfall: 30 minutes',exact=True).count()==1 and page.get_by_role('heading',name='Reviewed scheduling preferences',exact=True).count()==1)
        submit(page,'Reject proposal')
        check('preference cancellation resets form and preserves schedule',sessions(page).count()==1 and form(page,'Preview plan').locator('[name="bufferMinutes"]').input_value()=='' and form(page,'Preview plan').locator('[name="preferredWindows"]').input_value()=='')
        field(page,'Preview plan','bufferMinutes','0')
        field(page,'Preview plan','preferredWindows','2027-02-01T09:30/2027-02-01T10:00')
        submit(page,'Preview plan')
        assert page.get_by_text('Buffer: 0 minutes.',exact=False).count()==1
        submit(page,'Accept proposal')
        check('keyboard acceptance creates generated session',sessions(page).count()==2 and metric(page,'Remaining calendar space')=='0 min')
        generated=sessions(page).filter(has_text='Generated')
        assert generated.count()==1
        field(page,'Mark missed','actualMinutes','0',generated)
        submit(page,'Mark missed',generated)
        submit(page,'Preview missed-session replan')
        submit(page,'Accept proposal')
        check('missed replan preserves history and schedules replacement',sessions(page).count()==3 and session_state(page,'MISSED').count()==1 and session_state(page,'PLANNED').count()==2 and metric(page,'Remaining calendar space')=='0 min')
        # Shrink availability to the locked manual session; generated work remains
        # confirmed until an independently validated partial proposal is accepted.
        oneoff=section(page,'Availability').locator('article').filter(has=page.locator('input[name="start"]'))
        assert oneoff.count()==1
        time_range(page,'Save availability','09:00','09:30',oneoff)
        submit(page,'Save availability',oneoff)
        submit(page,'Preview plan')
        check('overloaded review exposes exact shortfall',page.get_by_text('Solver status: PARTIAL',exact=True).count()==1 and page.get_by_text('Total shortfall: 30 minutes',exact=True).count()==1)
        submit(page,'Accept proposal')
        check('partial acceptance preserves locked and missed records',sessions(page).count()==2 and session_state(page,'MISSED').count()==1 and session_state(page,'PLANNED').count()==1)
        stop(proc)
        proc,url=start(folder)
        page.goto(url+CAL)
        check('restart retains accepted schedule and history',sessions(page).count()==2 and page.get_by_text('Recorded session history (1)',exact=True).count()==1 and metric(page,'Remaining calendar space')=='0 min')
        page.set_viewport_size({'width':390,'height':844})
        check('narrow calendar no horizontal overflow or page errors',page.evaluate('document.documentElement.scrollWidth<=innerWidth') and not errors)
        print('P3_CALENDAR_BROWSER_PASSED',passed,flush=True)
    finally:
        try:
            if browser is not None:browser.close()
        finally:stop(proc)
