"""Bounded Chromium journey for real portable workspace; synthetic private fixture only."""
import os, pathlib, subprocess, tempfile, urllib.parse, urllib.request, urllib.error, re
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
SERVER = ROOT / 'src/portable/workspace/server.cjs'
passed = 0

def check(name, predicate):
    global passed
    assert predicate, name
    passed += 1
    print('PASS', name, flush=True)

def start(folder):
    proc = subprocess.Popen(['node', str(SERVER), folder], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    url = proc.stdout.readline().strip()
    if not url.startswith('http://127.0.0.1:'):
        raise RuntimeError(proc.stderr.read())
    return proc, url

def stop(proc):
    if proc.poll() is None:
        proc.terminate()
        assert proc.wait(timeout=10) == 0

def focus(page, locator):
    # Real keyboard traversal, not DOM .focus(), click(), or scripted form submission.
    target = locator.element_handle()
    for _ in range(100):
        if target.evaluate('(e)=>e===document.activeElement'):
            return
        page.keyboard.press('Tab')
    raise AssertionError('Control not keyboard reachable: '+str(locator))

def type_text(page, label, value):
    field = page.get_by_label(label, exact=True)
    focus(page, field)
    page.keyboard.press('Control+a')
    page.keyboard.type(value)

def press(page, role, name):
    focus(page, page.get_by_role(role, name=name, exact=True))
    with page.expect_navigation(wait_until='load'):
        page.keyboard.press('Enter')

def heading(page, text):
    return page.get_by_role('heading', level=1, name=text, exact=True).count() == 1

# Run only in an already permitted POSIX/browser environment; no policy overrides.
with tempfile.TemporaryDirectory(prefix='aq-browser-', dir=os.environ.get('ACADEMIQ_QA_ROOT')) as folder, sync_playwright() as pw:
    proc, url = start(folder)
    browser = pw.chromium.launch(executable_path=os.environ.get('ACADEMIQ_CHROMIUM', '/usr/bin/chromium'))
    page = browser.new_page(viewport={'width':1280,'height':800})
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    try:
        page.goto(url)
        page.keyboard.press('Tab')
        check('skip link keyboard focus and visible outline', page.locator(':focus').inner_text() == 'Skip to content' and page.locator(':focus').evaluate('(e)=>getComputedStyle(e).outlineStyle') == 'solid')
        page.keyboard.press('Enter')
        check('skip link reaches main', page.locator(':focus').get_attribute('id') == 'main')
        type_text(page,'Programme name','Computing')
        press(page,'button','Create programme')
        check('keyboard programme creation', heading(page,'Computing'))
        programme = page.url
        for label in ['Year','Semester 1','Semester 2']:
            type_text(page,'Period name',label)
            press(page,'button','Create period')
            assert heading(page,'Computing')
        check('three independent period records', all(page.get_by_role('link',name=x,exact=True).count()==1 for x in ['Year','Semester 1','Semester 2']))
        type_text(page,'Module name','Year module')
        type_text(page,'Module code','CS101')
        home = page.get_by_label('Home period',exact=True)
        focus(page,home)
        page.keyboard.press('Home')
        for _ in range(3):
            if home.locator('option:checked').inner_text() == 'Year': break
            page.keyboard.press('ArrowDown')
        assert home.locator('option:checked').inner_text() == 'Year'
        for name in ['Semester 1','Semester 2']:
            focus(page,page.get_by_role('checkbox',name=name,exact=True))
            page.keyboard.press('Space')
        press(page,'button','Register module')
        check('year module registered with repeatable code', page.get_by_role('link',name='Year module · CS101',exact=True).count()==1)
        type_text(page,'Module name','Repeat module')
        type_text(page,'Module code','CS101')
        press(page,'button','Register module')
        first=page.get_by_role('link',name='Year module · CS101',exact=True).get_attribute('href')
        second=page.get_by_role('link',name='Repeat module · CS101',exact=True).get_attribute('href')
        check('repeated code yields separate IDs', first!=second)
        press(page,'link','Year module · CS101')
        check('one home and two additional memberships', heading(page,'Year module') and '(Home)' in page.get_by_text('Year (Home)',exact=True).inner_text() and page.get_by_text('(Additional)',exact=False).count()==2)
        type_text(page,'Module name','Renamed module')
        press(page,'button','Save module')
        check('rename preserves identity', heading(page,'Renamed module') and urllib.parse.urlsplit(page.url).query==urllib.parse.urlsplit(first).query)
        type_text(page,'Source title','<Synthetic> shared')
        press(page,'button','Register logical source')
        press(page,'button','Associate source')
        check('source rendered as literal text', page.get_by_role('listitem').filter(has_text='<Synthetic> shared (DOCUMENT)').count()==1 and page.locator('synthetic').count()==0)
        press(page,'link','Computing')
        press(page,'link','Repeat module · CS101')
        check('unassociated module source is absent', page.get_by_role('listitem').filter(has_text='<Synthetic> shared (DOCUMENT)').count()==0)
        press(page,'button','Associate source')
        check('explicit shared source association', page.get_by_role('listitem').filter(has_text='<Synthetic> shared (DOCUMENT)').count()==1)
        press(page,'link','Computing')
        press(page,'link','Renamed module · CS101')
        type_text(page,'Credits (thousandths, optional)','12000')
        press(page,'button','Save module')
        check('module metadata editable by keyboard', page.get_by_label('Credits (thousandths, optional)').input_value()=='12000')
        focus(page,page.get_by_role('checkbox',name='Semester 2',exact=True));page.keyboard.press('Space')
        press(page,'button','Save memberships')
        check('membership edit updates additional count',page.get_by_text('(Additional)',exact=False).count()==1)
        type_text(page,'Task title','Completed work');press(page,'button','Create task')
        press(page,'link','Completed work');press(page,'button','Complete task')
        check('completed history visible',page.get_by_role('listitem').filter(has_text='COMPLETE').count()>=1)
        type_text(page,'Task title','Pending work');press(page,'button','Create task')
        press(page,'link','Pending work');type_text(page,'Follow-up UTC (YYYY-MM-DDTHH:mm:ssZ)','2099-01-01T12:00:00Z');press(page,'button','Create reminder')
        rule=page.get_by_role('link',name=re.compile('^Reminder aq-')).inner_text()
        press(page,'link',rule)
        check('desired reminder generation shown',page.get_by_text('Generation 1 · SCHEDULED',exact=True).count()==1)
        focus(page,page.get_by_label('Confirm archive'))
        page.keyboard.press('Space')
        press(page,'button','Archive module')
        check('archive through reviewed keyboard control', heading(page,'Renamed module (Archived)') and page.get_by_role('button',name='Restore module').count()==1)
        stop(proc)
        proc,url=start(folder)
        page.goto(url+first)
        check('archived identity survives actual server restart', heading(page,'Renamed module (Archived)'))
        press(page,'button','Restore module')
        check('restoration preserves identity and source', heading(page,'Renamed module') and page.get_by_role('listitem').filter(has_text='<Synthetic> shared (DOCUMENT)').count()==1 and page.get_by_text('RestoreAcademicRecord',exact=False).count()==1)
        press(page,'link','Pending work');press(page,'link',rule)
        check('restored reminder requires explicit review',page.get_by_text('Generation 2 · CANCELLED',exact=True).count()==1 and not page.get_by_label('Enable desired reminder').is_checked())
        type_text(page,'Follow-up UTC (YYYY-MM-DDTHH:mm:ssZ)','2099-02-01T12:00:00Z')
        focus(page,page.get_by_label('Enable desired reminder'));page.keyboard.press('Space');press(page,'button','Save reminder review');press(page,'link',rule)
        check('keyboard reminder review creates new generation',page.get_by_text('Generation 3 · SCHEDULED',exact=True).count()==1)
        page.set_viewport_size({'width':390,'height':844})
        check('narrow viewport has no horizontal overflow', page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        page.goto(url)
        stale=browser.new_page();stale.goto(url)
        type_text(page,'Programme name','New programme');press(page,'button','Create programme')
        type_text(stale,'Programme name','Stale programme');press(stale,'button','Create programme')
        check('stale page rejected rather than silently overwritten', stale.get_by_role('alert').inner_text()=='STALE_VERSION')
        stale.close()
        request=urllib.request.Request(url+'/command',data=b'ticket=forged',headers={'Origin':'http://example.invalid','Content-Type':'application/x-www-form-urlencoded'})
        try:
            urllib.request.urlopen(request);raise AssertionError('cross-origin accepted')
        except urllib.error.HTTPError as e:
            check('cross-origin mutation refused',e.code==403)
        check('no browser script errors', not errors)
        print('P1_M05_BROWSER_SLICE_PASSED',passed,flush=True)
    finally:
        browser.close()
        stop(proc)
