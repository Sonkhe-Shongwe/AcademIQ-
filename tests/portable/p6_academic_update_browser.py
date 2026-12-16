"""Actual P6-M05 integrated academic update, conflict blocking, reminder outbox, and correction browser journey."""
import json
import os
import pathlib
import re
import select
import subprocess
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
HOST = ROOT / 'tests/portable/p6_academic_update_browser_host.cjs'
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
    for _ in range(360):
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
            check('pre-existing A1, W1 WITHDRAWN, and SCHEDULE gen 1 REGISTERED visible', 'A1 · PENDING' in main_txt and 'W1 Withdrawn Quiz · WITHDRAWN' in main_txt and 'SCHEDULE gen 1' in main_txt and 'REGISTERED' in main_txt)

            # 1. Import syllabus v1 + conflicting v2 on SYS401 Syllabus source, run bounded extractions
            choose(page, page, 'Import staged document', 'sourceId', info['srcMain'])
            choose(page, page, 'Import staged document', 'fileSelectionHandle', 'handle-update-v1')
            field(page, page, 'Import staged document', 'effectiveDate', '2099-01-12')
            submit(page, page, 'Import staged document')
            rev1 = page.locator('article').filter(has_text='SYS401 Syllabus · Revision').filter(has_text='Effective date: 2099-01-12')
            submit(page, rev1, 'Run bounded extraction')

            choose(page, page, 'Import staged document', 'sourceId', info['srcMain'])
            choose(page, page, 'Import staged document', 'fileSelectionHandle', 'handle-conflict-v2')
            field(page, page, 'Import staged document', 'effectiveDate', '2099-01-14')
            submit(page, page, 'Import staged document')
            rev2 = page.locator('article').filter(has_text='SYS401 Syllabus · Revision').filter(has_text='Effective date: 2099-01-14')
            submit(page, rev2, 'Run bounded extraction')

            # 2. Preview conflicting A1 due date diff (both 2099-02-03 VALID and 2099-02-04 CONFLICTING)
            prev_form = form(page, page, 'Preview academic update')
            a1_boxes = prev_form.locator('label').filter(has_text='A1 · assessment.due_date').locator('input[type="checkbox"]')
            check('two A1 due candidates rendered for conflict test', a1_boxes.count() == 2)
            toggle_box(page, a1_boxes.nth(0))
            toggle_box(page, a1_boxes.nth(1))
            submit(page, prev_form, 'Preview academic update')

            conflict_item = page.locator('article article').filter(has=page.get_by_role('heading', name='Update item: A1 · assessment.due_date · CONFLICTING', exact=True))
            check('conflicting diff hides ACCEPT option', conflict_item.count() == 1 and conflict_item.locator('option[value="ACCEPT"]').count() == 0)
            choose(page, conflict_item, 'Save item decision', 'decision', 'KEEP_MANUAL')
            submit(page, conflict_item, 'Save item decision')
            submit(page, page, 'Reject change set')
            check('rejected conflicting change set leaves A1 at 2099-02-01', '2099-02-01' in page.locator('main').inner_text())

            # 3. Preview CLEAR update: A1 -> 2099-02-03 14:00 UTC + new Exam 1 (40%, 2099-06-10)
            prev_form = form(page, page, 'Preview academic update')
            toggle_box(page, prev_form.locator('label').filter(has_text='2099-02-03T14:00:00.000Z').locator('input[type="checkbox"]'))
            toggle_box(page, prev_form.locator('label').filter(has_text='Exam 1 · assessment.weight_bp').locator('input[type="checkbox"]'))
            toggle_box(page, prev_form.locator('label').filter(has_text='Exam 1 · assessment.due_date').locator('input[type="checkbox"]'))
            submit(page, prev_form, 'Preview academic update')

            main_txt = page.locator('main').inner_text()
            check(
                'protected work and reminder impact counts accurate',
                'Personal targets preserved: 1' in main_txt
                and 'Completed tasks preserved: 1' in main_txt
                and 'Locked study sessions preserved: 1' in main_txt
                and 'Linked reminders to reconcile: 1' in main_txt,
            )

            # Accept all three clear items and confirm atomically
            for heading_prefix in [
                'Update item: A1 · assessment.due_date · CLEAR',
                'Update item: Exam 1 · assessment.weight_bp · CLEAR',
                'Update item: Exam 1 · assessment.due_date · CLEAR',
            ]:
                item_card = page.locator('article article').filter(has=page.get_by_role('heading', name=heading_prefix, exact=True))
                choose(page, item_card, 'Save item decision', 'decision', 'ACCEPT')
                submit(page, item_card, 'Save item decision')

            submit(page, page, 'Confirm accepted updates')
            main_txt = page.locator('main').inner_text()
            exam = page.get_by_role('listitem').filter(has=page.get_by_role('link', name='Exam 1', exact=True))
            check(
                'atomic confirm updates A1, creates Exam 1, leaves W1 withdrawn, and queues CANCEL gen 1 + SCHEDULE gen 2',
                exam.count() == 1
                and 'Exam 1 · PENDING' in exam.inner_text()
                and exam.get_by_text('Official due: 2099-06-10 (date only) · Weight: 40%', exact=True).count() == 1
                and 'W1 Withdrawn Quiz · WITHDRAWN' in main_txt
                and 'CANCEL gen 1' in main_txt
                and 'SCHEDULE gen 2' in main_txt,
            )

            # 4. Import & extract erratum on second source, then PreviewCorrection -> Accept -> Confirm
            choose(page, page, 'Import staged document', 'sourceId', info['srcErr'])
            choose(page, page, 'Import staged document', 'fileSelectionHandle', 'handle-erratum-v3')
            field(page, page, 'Import staged document', 'effectiveDate', '2099-01-16')
            submit(page, page, 'Import staged document')
            rev3 = page.locator('article').filter(has_text='SYS401 Erratum Notice · Revision').filter(has_text='Effective date: 2099-01-16')
            submit(page, rev3, 'Run bounded extraction')

            corr_form = form(page, page, 'Preview correction').first
            field(page, page, 'Preview correction', 'rationale', 'Faculty erratum extending A1 to Feb 05')
            corr_box = corr_form.locator('label').filter(has_text='2099-02-05T14:00:00.000Z').locator('input[type="checkbox"]')
            toggle_box(page, corr_box)
            submit(page, corr_form, 'Preview correction')

            corr_item = page.locator('article article').filter(has=page.get_by_role('heading', name='Update item: A1 · assessment.due_date · CLEAR', exact=True))
            choose(page, corr_item, 'Save item decision', 'decision', 'ACCEPT')
            submit(page, corr_item, 'Save item decision')
            submit(page, page, 'Confirm accepted updates')
            main_txt = page.locator('main').inner_text()
            check('superseding correction marks unissued SCHEDULE gen 2 SUPERSEDED and queues SCHEDULE gen 3', 'SCHEDULE gen 2 · State: SUPERSEDED' in main_txt and 'SCHEDULE gen 3 · State: PENDING' in main_txt)

            # Inspect A1 details -> confirm 3 official revisions and preserved personal target 2099-01-30
            activate(page, page.get_by_role('link', name='A1', exact=True))
            a1_txt = page.locator('main').inner_text()
            check('A1 shows personal target 2099-01-30 preserved and 3 official revisions in history', 'Personal target: 2099-01-30' in a1_txt and 'Revision 3 · A1' in a1_txt and 'Revision 1 · A1' in a1_txt)

            # 5. Cold restart host -> verify full persistence
            page.goto(origin + '/?module=' + info['moduleId'], wait_until='load')
            snap_before = page.locator('main').inner_text()
            proc.stdin.write('restart\n')
            proc.stdin.flush()
            info2 = ready(proc)
            page.goto(info2['url'] + '/?module=' + info['moduleId'], wait_until='load')
            check('cold restart preserves updated assessments, change set history, and reminder outbox', page.locator('main').inner_text() == snap_before)

            # 6. Narrow viewport overflow & leaked private path check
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
print('P6_ACADEMIC_UPDATE_BROWSER_PASSED ' + str(passed), flush=True)
