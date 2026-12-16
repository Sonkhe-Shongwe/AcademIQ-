"""Actual P8-M03 disabled optional AI fail-closed guard, offline rule-based fallback, manual curriculum fallback, and restart Chromium journey."""
import json
import os
import pathlib
import re
import select
import subprocess
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
HOST = ROOT / 'tests/portable/p8_organization_browser_host.cjs'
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
    for _ in range(420):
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


def activate(page, target, expected_status=200):
    focus(page, target)
    with page.expect_navigation(wait_until='load', timeout=10000) as nav:
        page.keyboard.press('Enter')
    assert nav.value is not None and nav.value.status == expected_status, 'NAVIGATION_STATUS_' + str(nav.value and nav.value.status)


def submit(page, scope, action, expected_status=200):
    activate(page, button(scope, action), expected_status=expected_status)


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
                'disabled optional AI policy, R0, zero remote transfer, and EX-02 notices visible',
                'Optional AI provider: Disabled (not admitted under ADR-079)' in main_txt
                and 'Offline manual and deterministic rule-based organization active' in main_txt
                and 'R0 cost · Zero remote transfer' in main_txt
                and 'Exploratory natural-language / conversational AI commands (EX-02) are not enabled' in main_txt,
            )

            # 1. Attempting optional AI proposal fails closed with HTTP 400 PROVIDER_DISABLED and preserves confirmed facts
            choose(page, page, 'Attempt optional AI proposal (disabled)', 'operation', 'MAP_CURRICULUM')
            submit(page, page, 'Attempt optional AI proposal (disabled)', expected_status=400)
            check('disabled AI proposal fails closed with PROVIDER_DISABLED', page.locator('[role="alert"]').inner_text() == 'PROVIDER_DISABLED')

            page.goto(origin + '/?module=' + info['moduleId'], wait_until='load')
            main_txt = page.locator('main').inner_text()
            check(
                'confirmed A1 assessment and O1 objective remain untouched after rejected AI call',
                'A1 Kernel Lab · PENDING' in main_txt
                and 'O1: Compare process and thread scheduling' in main_txt
                and 'Distinct active objectives: 1' in main_txt,
            )

            # 2. Import staged outline and run offline deterministic rule-based organization (candidate-only)
            choose(page, page, 'Import staged document', 'sourceId', info['srcMain'])
            choose(page, page, 'Import staged document', 'fileSelectionHandle', 'handle-org-syllabus')
            field(page, page, 'Import staged document', 'effectiveDate', '2099-01-12')
            submit(page, page, 'Import staged document')

            choose(page, page, 'Run offline rule-based organization', 'operation', 'MAP_CURRICULUM')
            submit(page, page, 'Run offline rule-based organization')
            main_txt = page.locator('main').inner_text()
            check(
                'offline rule mapper produces anchored PENDING candidates without mutating confirmed objective count',
                'Memory Management (curriculum.topic)' in main_txt
                and 'Explain paging vs segmentation (curriculum.objective)' in main_txt
                and 'Page index 0 · Printed label 6' in main_txt
                and 'Review state: PENDING' in main_txt
                and 'Distinct active objectives: 1' in main_txt,
            )

            # 3. Manual curriculum setup still works smoothly offline
            choose(page, page, 'Create curriculum item', 'kind', 'OBJECTIVE')
            field(page, page, 'Create curriculum item', 'title', 'O2: Explain paging vs segmentation')
            choose(page, page, 'Create curriculum item', 'origin', 'MANUAL')
            submit(page, page, 'Create curriculum item')
            check('manual route adds O2 reaching Distinct active objectives: 2', 'Distinct active objectives: 2' in page.locator('main').inner_text())

            # 4. Cold restart host -> verify full persistence
            snap_before = page.locator('main').inner_text()
            proc.stdin.write('restart\n')
            proc.stdin.flush()
            info2 = ready(proc)
            page.goto(info2['url'] + '/?module=' + info['moduleId'], wait_until='load')
            check('cold restart preserves disabled-AI policy, offline rule candidates, and confirmed curriculum/assessments', page.locator('main').inner_text() == snap_before)

            # 5. Narrow viewport overflow & leaked private path check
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
print('P8_ORGANIZATION_BROWSER_PASSED ' + str(passed), flush=True)
