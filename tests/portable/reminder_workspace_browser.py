"""Actual synthetic v16 reminder loopback page using an explicitly supplied existing Chromium."""
import os
import pathlib
import subprocess
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
BROWSER = os.environ['ACADEMIQ_CHROMIUM']
assert pathlib.Path(BROWSER).is_file()
server = subprocess.Popen(['node', str(ROOT/'tests/portable/reminder_workspace_fixture.cjs')], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
passed = 0

def check(label, result):
    global passed
    assert result, label
    passed += 1
    print('PASS ' + label, flush=True)

def keyboard_link(page, label):
    target = page.get_by_role('link', name=label, exact=True)
    for _ in range(12):
        if target.evaluate('(e)=>e===document.activeElement'):
            with page.expect_navigation(wait_until='load'):
                page.keyboard.press('Enter')
            return
        page.keyboard.press('Tab')
    raise AssertionError('Keyboard reachability: '+label)

try:
    url = server.stdout.readline().strip()
    assert url.startswith('http://127.0.0.1:') and url.endswith('/reminders'), url
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=BROWSER, headless=True)
        print('Chromium '+browser.version, flush=True)
        page = browser.new_page(viewport={'width': 390, 'height': 844})
        page.goto(url, wait_until='load')
        check('actual first page and semantic heading', page.get_by_role('heading', name='In-app reminders', exact=True).count()==1 and page.get_by_text('Showing 1–2 of 3 current reminders.').count()==1)
        check('overdue/due, acknowledged and unsupported text', 'Overdue' in page.locator('main').inner_text() and 'Due now' in page.locator('main').inner_text() and page.get_by_text('Acknowledged by user',exact=True).count()==1 and 'Native scheduling unsupported' in page.locator('main').inner_text())
        check('escaped label and no script element', page.get_by_role('heading', name='Earlier <script>alert(1)</script>', exact=True).count()==1 and page.locator('script').count()==0)
        check('narrow viewport no horizontal overflow', page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        page.keyboard.press('Tab')
        check('keyboard skip link first', page.get_by_role('link', name='Skip to content').evaluate('(e)=>e===document.activeElement'))
        keyboard_link(page,'Next page')
        check('keyboard pagination reaches upcoming item only', page.get_by_role('heading',name='Upcoming reminder',exact=True).count()==1 and page.get_by_text('Showing 3–3 of 3 current reminders.').count()==1)
        keyboard_link(page,'Previous page')
        check('keyboard previous page restores current first page', page.get_by_text('Showing 1–2 of 3 current reminders.').count()==1)
        keyboard_link(page,'Refresh from first page')
        check('keyboard refresh, explicit local time zone and semantic time', page.get_by_text('Showing 1–2 of 3 current reminders.').count()==1 and 'Africa/Johannesburg' in page.locator('main').inner_text() and page.locator('time[datetime]').count()==3)
        browser.close()
finally:
    server.terminate()
    assert server.wait(timeout=10)==0
print('P4_REMINDER_BROWSER_PASSED '+str(passed))
