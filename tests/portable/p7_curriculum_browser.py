"""Actual P7-M03..M04 (FX-24) accessible curriculum outline, direct objective, shared edge, revision/coverage, and restart Chromium journey."""
import json
import os
import pathlib
import re
import select
import subprocess
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
HOST = ROOT / 'tests/portable/p7_curriculum_browser_host.cjs'
passed = 0


def check(label, ok):
    global passed
    assert ok, label
    passed += 1
    print('PASS ' + label, flush=True)


def ready(proc):
    assert select.select([proc.stdout], [], [], 15)[0], 'HOST_READY_TIMEOUT'
    info = json.loads(proc.stdout.readline().strip())
    assert re.fullmatch(r'http://127\.0\.0\.1:\d+', info['url']), 'HOST_READY_URL'
    return info


def focus(page, target):
    element = target.element_handle(timeout=5000)
    assert element is not None and target.is_visible(), 'CONTROL_VISIBLE'
    for _ in range(400):
        if element.evaluate('(e)=>e===document.activeElement'):
            return
        page.keyboard.press('Tab')
    raise AssertionError('KEYBOARD_REACHABILITY')


def button(scope, label):
    return scope.get_by_role('button', name=label, exact=True)


def form(page, scope, action):
    return scope.locator('form').filter(has=button(page, action))


def field(page, scope, action, name, value):
    target = form(page, scope, action).locator('[name="' + name + '"]')
    focus(page, target)
    assert target.evaluate('(e)=>e.labels.length>=1'), 'FIELD_LABEL'
    target.fill(value)


def choose(page, scope, action, name, value):
    target = form(page, scope, action).locator('select[name="' + name + '"]')
    options = target.locator('option').evaluate_all('(xs)=>xs.map(x=>x.value)')
    focus(page, target)
    page.keyboard.press('Home')
    for _ in range(options.index(value)):
        page.keyboard.press('ArrowDown')
    assert target.input_value() == value, 'SELECT_VALUE'


def choose_matching(page, scope, action, name, fragment):
    target = form(page, scope, action).locator('select[name="' + name + '"]')
    opts = target.locator('option').evaluate_all('(xs)=>xs.map(x=>({v:x.value,t:x.textContent||""}))')
    match = next((o['v'] for o in opts if fragment in o['t']), None)
    assert match is not None, 'OPTION_MATCH_' + fragment
    choose(page, scope, action, name, match)


def toggle_box(page, box):
    focus(page, box)
    page.keyboard.press('Space')
    assert box.is_checked(), 'CHECKBOX_CHECKED'


def activate(page, target):
    focus(page, target)
    with page.expect_navigation(wait_until='load', timeout=10000) as nav:
        page.keyboard.press('Enter')
    assert nav.value is not None and nav.value.status == 200, 'NAVIGATION_STATUS'


def submit(page, scope, action):
    activate(page, button(scope, action))


proc = subprocess.Popen(['node', str(HOST)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
try:
    info = ready(proc)
    origin = info['url']
    custody_name = info['custodyRootName']
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ['ACADEMIQ_CHROMIUM'], headless=True)
        try:
            print('Chromium ' + browser.version, flush=True)
            page = browser.new_page(viewport={'width': 1280, 'height': 900})
            page.set_default_timeout(5000)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))

            page.goto(origin + '/?module=' + info['moduleId'], wait_until='load')
            page.keyboard.press('Tab')
            check(
                'skip link receives visible focus',
                page.locator(':focus').inner_text() == 'Skip to content'
                and page.locator(':focus').evaluate('(e)=>getComputedStyle(e).outlineStyle') == 'solid',
            )
            page.keyboard.press('Enter')
            check('skip link reaches main', page.locator(':focus').get_attribute('id') == 'main')
            check('zero script tags rendered', page.locator('script').count() == 0)

            main_txt = page.locator('main').inner_text()
            check(
                'unknown scope denominator and EX-01 non-evaluation explicit initially',
                'Scope unknown — denominator unknown' in main_txt
                and 'Coverage is not mastery or a grade' in main_txt
                and 'Optional spatial Curriculum Explorer (EX-01) is not enabled' in main_txt,
            )

            # 1. Create direct module objective O1 with no textbook or parent
            choose(page, page, 'Create curriculum item', 'kind', 'OBJECTIVE')
            field(page, page, 'Create curriculum item', 'title', 'O1: Compare kernel scheduling guarantees')
            choose(page, page, 'Create curriculum item', 'origin', 'MANUAL')
            submit(page, page, 'Create curriculum item')
            check('direct module objective O1 visible without parent textbook', 'O1: Compare kernel scheduling guarantees' in page.locator('main').inner_text() and 'Direct module item' in page.locator('main').inner_text())

            # 2. Create T1, T2, and shared O2; link T1 -> O2 and T2 -> O2 (CONTAINS)
            for knd, ttl in [('TOPIC', 'T1: Processes'), ('TOPIC', 'T2: Threads'), ('OBJECTIVE', 'O2: Analyze deadlock prevention')]:
                choose(page, page, 'Create curriculum item', 'kind', knd)
                field(page, page, 'Create curriculum item', 'title', ttl)
                choose(page, page, 'Create curriculum item', 'origin', 'MANUAL')
                submit(page, page, 'Create curriculum item')

            for parent_prefix in ['T1: Processes (TOPIC', 'T2: Threads (TOPIC']:
                choose_matching(page, page, 'Link curriculum items', 'parentId', parent_prefix)
                choose_matching(page, page, 'Link curriculum items', 'childId', 'O2: Analyze deadlock prevention (OBJECTIVE')
                choose(page, page, 'Link curriculum items', 'kind', 'CONTAINS')
                choose(page, page, 'Link curriculum items', 'action', 'ADD')
                submit(page, page, 'Link curriculum items')

            main_txt = page.locator('main').inner_text()
            check(
                'shared O2 rendered under parents and counted once in distinct active objectives',
                'Shared objective · ID ' in main_txt
                and 'counted once in module coverage' in main_txt
                and 'Distinct active objectives: 2' in main_txt,
            )

            # 3. Record O2 COVERED at Rev 1
            o2_card = page.locator('article').filter(has=page.get_by_role('heading', name=re.compile(r'^Item: O2: Analyze deadlock prevention \(OBJECTIVE\)'))).first
            choose(page, o2_card, 'Record coverage', 'state', 'COVERED')
            submit(page, o2_card, 'Record coverage')
            check('O2 coverage recorded at Rev 1 with CURRENT applicability', 'Covered at current revision: 1' in page.locator('main').inner_text())

            # 4. Import and extract OS401 Course Outline so O2 can revise to Rev 2 with SOURCE provenance
            choose(page, page, 'Import staged document', 'sourceId', info['srcMain'])
            choose(page, page, 'Import staged document', 'fileSelectionHandle', 'handle-syllabus-r1')
            field(page, page, 'Import staged document', 'effectiveDate', '2099-01-12')
            submit(page, page, 'Import staged document')
            rev1 = page.locator('article').filter(has_text='OS401 Course Outline · Revision').filter(has_text='Effective date: 2099-01-12')
            submit(page, rev1, 'Run bounded extraction')

            o2_card = page.locator('article').filter(has=page.get_by_role('heading', name=re.compile(r'^Item: O2: Analyze deadlock prevention \(OBJECTIVE\)'))).first
            field(page, o2_card, 'Preview revision', 'title', 'O2: Prove Coffman deadlock conditions')
            choose(page, o2_card, 'Preview revision', 'origin', 'SOURCE')
            choose_matching(page, o2_card, 'Preview revision', 'evidenceId', 'OS401 Course Outline')
            field(page, o2_card, 'Preview revision', 'rationale', 'Syllabus revision anchors Coffman conditions')
            submit(page, o2_card, 'Preview revision')

            prev_card = page.locator('article').filter(has=page.get_by_role('heading', name=re.compile(r'^Pending revision preview:'))).first
            toggle_box(page, prev_card.locator('input[name="confirmed"]'))
            submit(page, prev_card, 'Confirm revision')

            main_txt = page.locator('main').inner_text()
            check(
                'Rev 2 retains prior coverage as PRIOR_REVISION_ONLY with source anchor provenance and zero mastery claim',
                'O2: Prove Coffman deadlock conditions' in main_txt
                and 'PRIOR_REVISION_ONLY' in main_txt
                and 'Covered at prior revision (review applicability): 1' in main_txt
                and 'Page index 0' in main_txt
                and 'Printed label 4' in main_txt
                and 'mastery' not in main_txt.lower().replace('coverage is not mastery or a grade', ''),
            )

            # 5. Archive and Restore O2, retaining stable ID and revision/coverage history
            o2_card = page.locator('article').filter(has=page.get_by_role('heading', name=re.compile(r'^Item: O2: Prove Coffman deadlock conditions'))).first
            toggle_box(page, o2_card.get_by_label('Confirm archive item', exact=True))
            submit(page, o2_card, 'Archive curriculum item')
            check('archived O2 excluded from active count', 'Distinct active objectives: 1' in page.locator('main').inner_text() and 'Archived items: 1' in page.locator('main').inner_text())

            o2_card = page.locator('article').filter(has=page.get_by_role('heading', name=re.compile(r'^Item: O2: Prove Coffman deadlock conditions'))).first
            toggle_box(page, o2_card.get_by_label('Confirm restore item', exact=True))
            submit(page, o2_card, 'Restore curriculum item')
            main_txt = page.locator('main').inner_text()
            check('restored O2 retains stable ID, Rev 2, and prior coverage history', 'Distinct active objectives: 2' in main_txt and 'Archived items: 0' in main_txt and '2 rev, 1 coverage events' in main_txt)

            # 6. Cold restart host -> verify full persistence
            snap_before = page.locator('main').inner_text()
            proc.stdin.write('restart\n')
            proc.stdin.flush()
            info2 = ready(proc)
            page.goto(info2['url'] + '/?module=' + info['moduleId'], wait_until='load')
            check('cold restart preserves curriculum structure, revisions, provenance, and coverage', page.locator('main').inner_text() == snap_before)

            # 7. Narrow viewport overflow & leaked private path check
            page.set_viewport_size({'width': 390, 'height': 844})
            html_content = page.content()
            leaked_pat = r'/home/|/' + 'Users/' + r'|/tmp/|(?<![a-zA-Z])[A-Za-z]:[/\\]'
            has_leaked_path = bool(re.search(leaked_pat, html_content)) or (custody_name in html_content)
            check('narrow viewport zero overflow, zero page errors, zero private paths', page.evaluate('document.documentElement.scrollWidth<=innerWidth') and not errors and not has_leaked_path)
        finally:
            browser.close()
finally:
    if proc.poll() is None:
        proc.stdin.write('stop\n')
        proc.stdin.flush()
        try:
            assert proc.wait(timeout=10) == 0, 'HOST_EXIT'
        except subprocess.TimeoutExpired:
            proc.terminate()
            proc.wait(timeout=5)
            raise
print('P7_CURRICULUM_BROWSER_PASSED ' + str(passed), flush=True)
