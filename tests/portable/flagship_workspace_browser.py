"""Exercise the flagship HTML routes against the real v18 workspace."""
import json
import os
import pathlib
import re
import select
import subprocess

from playwright.sync_api import sync_playwright


ROOT = pathlib.Path(__file__).resolve().parents[2]
HOST = ROOT / 'tests/portable/p8_organization_browser_host.cjs'


def check(message, condition):
    assert condition, message
    print('PASS ' + message, flush=True)


proc = subprocess.Popen(['node', str(HOST)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
try:
    assert select.select([proc.stdout], [], [], 15)[0], 'v18 host did not start'
    info = json.loads(proc.stdout.readline())
    assert re.fullmatch(r'http://127\.0\.0\.1:\d+', info['url'])
    origin, mid = info['url'], info['moduleId']
    module = '/?module=' + mid
    source = info['srcMain']
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ['ACADEMIQ_CHROMIUM'])
        page = browser.new_page(viewport={'width': 1280, 'height': 800}, color_scheme='light')
        page.set_default_timeout(5000)
        requests = []
        errors = []
        page.on('request', lambda request: requests.append(request.url))
        page.on('pageerror', lambda error: errors.append(str(error)))

        page.goto(origin + '/?overview=1')
        dashboard = page.get_by_role('main')
        check('Today combines real workload, curriculum and official assessment dates',
              dashboard.get_by_role('heading', name='Today’s study timetable').is_visible()
              and dashboard.get_by_role('heading', name='Curriculum coverage').is_visible()
              and dashboard.get_by_role('heading', name='Upcoming assessments').is_visible()
              and dashboard.get_by_role('link', name='A1 Kernel Lab', exact=True).first.is_visible())
        page.get_by_role('navigation', name='Main navigation').get_by_role('link', name='Documents', exact=True).click()
        check('The document hub opens records directly across modules',
              page.get_by_role('main').get_by_role('link', name=re.compile(r'OS401 Course Outline')).is_visible())
        page.get_by_role('main').get_by_role('link', name=re.compile(r'OS401 Course Outline')).click()
        check('Document index opens the scoped library',page.get_by_role('heading', name='Document library', level=1).is_visible())
        page.get_by_role('searchbox', name='Search source titles or issuers').fill('no matching source text')
        page.get_by_role('button', name='Filter', exact=True).click()
        check('Library search provides a real empty result',page.get_by_text('No matching document sources.', exact=True).is_visible())
        page.get_by_role('link', name='Clear filters', exact=True).click()
        check('Filtered library retains opaque staged import and review actions',
              page.get_by_role('button', name='Import staged document', exact=True).is_visible()
              and page.get_by_role('heading', name='Source details', exact=True).is_visible()
              and page.get_by_role('link', name='Open organisation tools', exact=True).is_visible()
              and info['custodyRootName'] not in page.content())

        page.goto(origin + '/?area=documents&module=' + mid + '&source=' + source)
        check('Selecting a source preserves the current module and real consent state',
              page.locator('.library-list a[aria-current="true"]').count() == 1
              and 'currently OFF' in page.get_by_role('main').inner_text())
        page.goto(origin + '/?area=assessments&module=' + mid)
        check('Assessment workspace shows completion states and the recorded weighting',
              page.get_by_text('Submission progress', exact=True).is_visible()
              and page.get_by_text(re.compile(r'Official due:.*Weight: 25%')).is_visible())
        page.goto(origin + '/?area=curriculum&module=' + mid)
        check('Curriculum workspace retains the coverage boundary',
              page.get_by_text(re.compile('Coverage is not mastery or a grade')).is_visible())
        page.goto(origin + '/?reminders=1')
        check('v18 reminder surface reads real intent without exposing simulated delivery',
              page.get_by_role('heading', name='In-app reminders', level=1).is_visible()
              and page.get_by_text('No current reminders.', exact=True).is_visible())

        page.keyboard.press('Control+k')
        palette = page.get_by_role('dialog', name='Search AcademIQ')
        searchbox = palette.get_by_role('searchbox')
        check('Keyboard opens the workspace palette with focus in search',
              palette.is_visible() and searchbox.evaluate('(element) => document.activeElement === element')
              and page.locator('#workspace-controls > .command-trigger').count() == 0)
        searchbox.fill('Kernel')
        palette.get_by_role('button', name='Search', exact=True).click()
        check('Search returns the existing assessment and its typed record route',
              page.get_by_role('main').get_by_role('link', name=re.compile(r'A1 Kernel Lab')).is_visible()
              and '&assessment=' in page.get_by_role('main').get_by_role('link', name=re.compile(r'A1 Kernel Lab')).get_attribute('href'))

        page.get_by_role('button', name='Appearance', exact=True).click()
        appearance = page.get_by_role('dialog', name='Appearance')
        appearance.get_by_role('radio', name='Dark').check()
        page.keyboard.press('Escape')
        page.reload()
        check('Explicit appearance persists across navigation and Escape closes the dialog',
              page.locator('html').get_attribute('data-theme') == 'dark' and not appearance.is_visible())
        page.get_by_role('button', name='Appearance', exact=True).click()
        appearance.get_by_role('radio', name='System').check()
        page.keyboard.press('Escape')

        page.goto(origin + '/?calendar=1&view=week&date=2099-02-01')
        new_session = page.get_by_role('link', name='New session')
        new_session.click()
        drawer = page.get_by_role('dialog', name='Study session')
        check('The study planner drawer uses the real signed placement form',
              drawer.get_by_role('button', name='Place session').is_visible()
              and drawer.locator('form[action="/command"] input[name="ticket"]').count() == 1)
        page.keyboard.press('Escape')
        check('Closing the drawer restores its form and keyboard focus',
              not drawer.is_visible() and page.locator('#calendar-placement form[action="/command"]').count() == 1
              and new_session.evaluate('(element) => document.activeElement === element'))

        fallback = browser.new_page(java_script_enabled=False)
        fallback.goto(origin + '/?calendar=1&view=week&date=2099-02-01')
        fallback.get_by_role('link', name='New session').click()
        check('Without JavaScript the planner still reaches its normal signed form',
              fallback.url.endswith('#calendar-placement') and fallback.get_by_role('button', name='Place session').is_visible())
        fallback.close()

        for theme in ('light','dark'):
            page.emulate_media(color_scheme=theme)
            page.set_viewport_size({'width': 390, 'height': 844})
            for route in ('/?overview=1','/?area=documents&module='+mid,'/?calendar=1&view=week&date=2099-02-01',module,'/?reminders=1'):
                assert page.goto(origin + route).status == 200, route
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (theme, route)
                assert page.locator('script[src^="/_academiq/"][integrity^="sha384-"]').count() == 1
            check(f'{theme} appearance fits the core routes at 390px', True)
        assert not errors, errors
        check('Flagship navigation stays on loopback',all(url.startswith(origin + '/') for url in requests))
        browser.close()
finally:
    if proc.poll() is None:
        proc.stdin.write('stop\n')
        proc.stdin.flush()
        proc.wait(timeout=10)

print('FLAGSHIP_WORKSPACE_BROWSER_PASSED 18', flush=True)
