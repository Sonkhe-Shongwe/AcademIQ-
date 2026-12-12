"""Actual v16 integrated browser/keyboard journey. Existing permitted Chromium only."""
import os
import pathlib
import re
import select
import subprocess
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
HOST = ROOT/'tests/portable/integrated_workspace_browser_host.cjs'
DATE = '2099-01-01'
CAL = '/?calendar=1&view=day&date='+DATE
REM = '/?reminders=1'
passed = 0


def check(label, ok):
    global passed
    assert ok, label
    passed += 1
    print('PASS '+label, flush=True)


def ready(proc):
    assert select.select([proc.stdout], [], [], 15)[0], 'HOST_READY_TIMEOUT'
    url = proc.stdout.readline().strip()
    assert re.fullmatch(r'http://127\.0\.0\.1:\d+', url), 'HOST_READY'
    return url


def focus(page, target):
    element = target.element_handle(timeout=5000)
    assert element is not None and target.is_visible(), 'CONTROL_VISIBLE'
    for _ in range(280):
        if element.evaluate('(e)=>e===document.activeElement'):
            return
        page.keyboard.press('Tab')
    raise AssertionError('KEYBOARD_REACHABILITY')


def button(scope, label):
    return scope.get_by_role('button', name=label, exact=True)


def form(page, scope, action):
    return scope.locator('form').filter(has=button(page, action))


def field(page, scope, action, name, value):
    target = form(page, scope, action).locator('[name="'+name+'"]')
    focus(page, target)
    assert target.evaluate('(e)=>e.labels.length>=1'), 'FIELD_LABEL'
    target.fill(value)  # After real keyboard focus; date/time filling is not keystroke proof.


def choose(page, scope, action, name, value):
    target = form(page, scope, action).locator('select[name="'+name+'"]')
    options = target.locator('option').evaluate_all('(xs)=>xs.map(x=>x.value)')
    focus(page, target)
    page.keyboard.press('Home')
    for _ in range(options.index(value)):
        page.keyboard.press('ArrowDown')
    assert target.input_value() == value, 'SELECT_VALUE'


def toggle(page, scope, action, name):
    target = form(page, scope, action).locator('[name="'+name+'"]')
    focus(page, target)
    page.keyboard.press('Space')
    assert target.is_checked(), 'CONFIRMATION'


def activate(page, target):
    focus(page, target)
    with page.expect_navigation(wait_until='load', timeout=10000) as nav:
        page.keyboard.press('Enter')
    assert nav.value is not None and nav.value.status == 200, 'NAVIGATION_STATUS'


def submit(page, scope, action):
    activate(page, button(scope, action))


def menu(page, label):
    activate(page, page.get_by_role('navigation', name='Main navigation').get_by_role('link', name=label, exact=True))


def article(page, title, kind):
    return page.locator('article').filter(has=page.get_by_role('heading', name=title, exact=True)).filter(has_text=kind+' · ')


def expand(page, scope, label):
    target = scope.locator('summary').filter(has_text=re.compile('^'+re.escape(label)+'$'))
    focus(page, target)
    page.keyboard.press('Enter')
    assert target.evaluate('(e)=>e.parentElement.open'), 'DETAILS_OPEN'


def relative(page, scope, minutes):
    choose(page, scope, 'Create reminder', 'policyKind', 'BEFORE_RESOLVED_EVENT')
    field(page, scope, 'Create reminder', 'offsetMinutes', str(minutes))
    submit(page, scope, 'Create reminder')


def date_range(page, action, start, end):
    field(page, page, action, 'start', DATE+'T'+start)
    field(page, page, action, 'end', DATE+'T'+end)
    submit(page, page, action)


proc = subprocess.Popen(['node', str(HOST)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
try:
    origin = ready(proc)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ['ACADEMIQ_CHROMIUM'], headless=True)
        try:
            print('Chromium '+browser.version, flush=True)
            page = browser.new_page(viewport={'width':1280, 'height':800})
            page.set_default_timeout(5000)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(origin, wait_until='load')
            page.keyboard.press('Tab')
            check('skip link receives visible keyboard focus', page.locator(':focus').inner_text()=='Skip to content' and page.locator(':focus').evaluate('(e)=>getComputedStyle(e).outlineStyle')=='solid')
            page.keyboard.press('Enter')
            check('skip link reaches main', page.locator(':focus').get_attribute('id')=='main')
            menu(page, 'Reminders')
            check('fallback timing, escaped text and unsupported outcome', page.get_by_role('heading', name='Earlier <script>alert(1)</script>', exact=True).count()==1 and page.locator('script').count()==0 and all(s in page.locator('main').inner_text() for s in ('Overdue','Due now','Upcoming','Acknowledged by user','Native scheduling unsupported','Africa/Johannesburg')))
            field(page, page, 'Create reminder', 'customLabel', 'Browser custom')
            field(page, page, 'Create reminder', 'trigger', DATE+'T17:00:00Z')
            submit(page, page, 'Create reminder')
            custom = article(page, 'Browser custom', 'Custom reminder')
            check('keyboard custom creation', custom.count()==1 and 'Upcoming' in custom.inner_text())
            expand(page, custom, 'Manage reminder')
            field(page, custom, 'Save reminder timing', 'trigger', DATE+'T17:30:00Z')
            submit(page, custom, 'Save reminder timing')
            check('keyboard timing edit keeps one current rule', custom.count()==1 and custom.locator('time').get_attribute('datetime')==DATE+'T17:30:00.000Z')
            expand(page, custom, 'Manage reminder')
            submit(page, custom, 'Acknowledge reminder')
            check('keyboard acknowledgement is not native delivery', 'Acknowledged by user' in custom.inner_text() and 'no delivery observation recorded' in custom.inner_text())
            expand(page, custom, 'Manage reminder')
            toggle(page, custom, 'Cancel reminder', 'confirmed')
            submit(page, custom, 'Cancel reminder')
            check('confirmed keyboard cancellation', custom.count()==0)
            menu(page, 'Programmes')
            field(page, page, 'Create programme', 'label', 'Browser programme')
            submit(page, page, 'Create programme')
            field(page, page, 'Create period', 'label', 'Browser semester')
            submit(page, page, 'Create period')
            field(page, page, 'Register module', 'label', 'Browser databases')
            submit(page, page, 'Register module')
            activate(page, page.get_by_role('link', name='Browser databases', exact=True))
            module_route = page.url[len(origin):]
            for name,value in [('assessmentTitle','Browser assignment'),('assessmentKind','Assignment'),('officialDate',DATE),('officialLocalTime','15:00'),('officialZone','UTC')]:
                field(page, page, 'Register assessment', name, value)
            submit(page, page, 'Register assessment')
            assessment_route = page.url[len(origin):]
            relative(page, page, 60)
            check('assessment reminder created from actual target', article(page,'Browser assignment','Assessment').count()==1)
            page.goto(origin+module_route)
            for name,value in [('taskTitle','Browser study'),('taskMinutes','60'),('taskDate',DATE),('taskTime','13:00'),('taskZone','UTC')]:
                field(page, page, 'Create task', name, value)
            toggle(page, page, 'Create task', 'splittable')
            submit(page, page, 'Create task')
            task_route = page.url[len(origin):]
            relative(page, page, 30)
            task = article(page, 'Browser study', 'Task')
            check('task reminder uses resolved deadline', task.count()==1 and task.locator('time').get_attribute('datetime')==DATE+'T12:30:00.000Z')
            page.goto(origin+task_route)
            field(page, page, 'Save task target', 'taskTime', '14:00')
            submit(page, page, 'Save task target')
            menu(page, 'Reminders')
            check('changed target suppresses obsolete generation', task.count()==1 and task.locator('time').get_attribute('datetime')==DATE+'T13:30:00.000Z')
            menu(page, 'Calendar')
            field(page, page, 'Go to date', 'date', DATE)
            submit(page, page, 'Go to date')
            date_range(page, 'Add one-off availability', '12:00', '13:00')
            submit(page, page, 'Preview plan')
            check('plan preview shows zero current reminder impact', '0 active session reminder(s) will be disabled' in page.locator('main').inner_text())
            submit(page, page, 'Accept proposal')
            session = page.locator('article.calendar-session').filter(has_text='Generated')
            assert session.count()==1, 'GENERATED_SESSION'
            expand(page, session, 'Create session reminder')
            relative(page, session, 10)
            linked = article(page,'Browser study','Study session')
            check('session reminder created from generated session', linked.count()==1 and linked.locator('time').count()==2)
            page.goto(origin+CAL)
            date_range(page, 'Save availability', '15:00', '16:00')
            choose(page,page,'Preview plan','reason','CHANGED_AVAILABILITY')
            submit(page,page,'Preview plan')
            check('changed plan displays reviewed reminder impact', '1 active session reminder(s) will be disabled' in page.locator('main').inner_text() and 'No replacement reminder is automatically created' in page.locator('main').inner_text())
            submit(page,page,'Reject proposal')
            menu(page,'Reminders')
            check('rejected plan preserves session reminder', linked.count()==1)
            page.goto(origin+CAL)
            choose(page,page,'Preview plan','reason','CHANGED_AVAILABILITY')
            submit(page,page,'Preview plan')
            submit(page,page,'Accept proposal')
            menu(page,'Reminders')
            check('accepted plan suppresses old session reminder only', linked.count()==0 and task.count()==1)
            page.goto(origin+assessment_route)
            submit(page,page,'Review withdrawal')
            check('withdrawal review exposes reminder impact', '1 active linked reminder(s) will be disabled if confirmed' in page.locator('main').inner_text())
            toggle(page,page,'Confirm withdrawal','confirmed')
            submit(page,page,'Confirm withdrawal')
            page.goto(origin+task_route)
            submit(page,page,'Complete task')
            menu(page,'Reminders')
            check('withdrawal and completion suppress linked reminders', article(page,'Browser assignment','Assessment').count()==0 and task.count()==0 and linked.count()==0)
            before=page.locator('main').inner_text()
            proc.stdin.write('restart\n');proc.stdin.flush()
            origin=ready(proc)
            page.goto(origin+REM)
            check('controller and host reopen preserves fallback', page.locator('main').inner_text()==before)
            page.goto(origin+CAL)
            check('reopened calendar remains accessible', page.get_by_role('heading', name='Calendar and replanning', exact=True).count()==1)
            page.set_viewport_size({'width':390,'height':844})
            menu(page,'Reminders')
            check('narrow fallback has no horizontal overflow or page errors', page.evaluate('document.documentElement.scrollWidth<=innerWidth') and not errors)
        finally:
            browser.close()
finally:
    if proc.poll() is None:
        proc.stdin.write('stop\n');proc.stdin.flush()
        try:
            assert proc.wait(timeout=10)==0, 'HOST_EXIT'
        except subprocess.TimeoutExpired:
            proc.terminate();proc.wait(timeout=5)
            raise
print('P4_INTEGRATED_BROWSER_PASSED '+str(passed), flush=True)
