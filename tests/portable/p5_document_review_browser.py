"""Actual P5-M05 integrated document review browser/keyboard journey using existing Chromium."""
import json
import os
import pathlib
import re
import select
import subprocess
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
HOST = ROOT / 'tests/portable/p5_document_review_browser_host.cjs'
passed = 0


def check(label, ok):
    global passed
    assert ok, label
    passed += 1
    print('PASS ' + label, flush=True)


def ready(proc):
    assert select.select([proc.stdout], [], [], 15)[0], 'HOST_READY_TIMEOUT'
    raw = proc.stdout.readline().strip()
    info = json.loads(raw)
    assert re.fullmatch(r'http://127\.0\.0\.1:\d+', info['url']), 'HOST_READY_URL'
    return info


def focus(page, target):
    element = target.element_handle(timeout=5000)
    assert element is not None and target.is_visible(), 'CONTROL_VISIBLE'
    for _ in range(300):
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


def activate(page, target):
    focus(page, target)
    with page.expect_navigation(wait_until='load', timeout=10000) as nav:
        page.keyboard.press('Enter')
    assert nav.value is not None and nav.value.status == 200, 'NAVIGATION_STATUS'


def submit(page, scope, action):
    activate(page, button(scope, action))


def candidate_article(page, field_name, state_text):
    return (
        page.locator('article')
        .filter(has=page.get_by_role('heading', name='Candidate: ' + field_name + ' · ' + state_text, exact=True))
    )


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

            # Keyboard skip link and programme -> module navigation
            page.goto(origin, wait_until='load')
            page.keyboard.press('Tab')
            check(
                'skip link receives visible keyboard focus',
                page.locator(':focus').inner_text() == 'Skip to content'
                and page.locator(':focus').evaluate('(e)=>getComputedStyle(e).outlineStyle') == 'solid',
            )
            page.keyboard.press('Enter')
            check('skip link reaches main', page.locator(':focus').get_attribute('id') == 'main')
            check('no script tags rendered', page.locator('script').count() == 0)

            activate(page, page.get_by_role('link', name='BSc Computer Science', exact=True))
            activate(page, page.get_by_role('link', name='Algorithms and Data Structures · CSC201', exact=True))
            module_url = page.url
            check('module view opens with pre-existing A0 assessment', 'A0 Confirmed Diagnostic' in page.locator('main').inner_text())

            # Import first staged syllabus handle
            choose(page, page, 'Import staged document', 'fileSelectionHandle', 'handle-syllabus-v1')
            field(page, page, 'Import staged document', 'effectiveDate', '2027-01-12')
            submit(page, page, 'Import staged document')
            rev_cards = page.locator('article').filter(has_text='CSC201 Course Syllabus · Revision')
            check('staged import creates scoped revision card without raw path', rev_cards.count() == 1 and custody_name not in page.content())

            # Run bounded extraction on revision 1
            submit(page, rev_cards.first, 'Run bounded extraction')
            main_text = page.locator('main').inner_text()
            check(
                'bounded extraction succeeds with page index 0, Printed label 5, and flagged states',
                'SUCCEEDED' in main_text
                and 'Page index 0 · Printed label 5' in main_text
                and '25% (2500 bp)' in main_text
                and 'A0 Confirmed Diagnostic' in main_text,
            )

            # Confirm one VALID candidate (weight_bp 25%) for review
            valid_weight = candidate_article(page, 'assessment.weight_bp', 'VALID')
            check('VALID candidate offers Confirm for review option', valid_weight.locator('option[value="CONFIRM_FOR_REVIEW"]').count() == 1)
            choose(page, valid_weight, 'Save review decision', 'decision', 'CONFIRM_FOR_REVIEW')
            field(page, valid_weight, 'Save review decision', 'rationale', 'Verified against page 0 printed 5')
            submit(page, valid_weight, 'Save review decision')
            check('VALID candidate becomes CONFIRMED_FOR_REVIEW', 'CONFIRMED_FOR_REVIEW' in candidate_article(page, 'assessment.weight_bp', 'VALID').inner_text())

            # Reject VALID due_date candidate then reopen it
            valid_due = candidate_article(page, 'assessment.due_date', 'VALID')
            choose(page, valid_due, 'Save review decision', 'decision', 'REJECT')
            field(page, valid_due, 'Save review decision', 'rationale', 'Superseded draft due date')
            submit(page, valid_due, 'Save review decision')
            check('rejected candidate becomes REJECTED', 'REJECTED' in candidate_article(page, 'assessment.due_date', 'VALID').inner_text())
            submit(page, candidate_article(page, 'assessment.due_date', 'VALID'), 'Reopen candidate')
            check('reopened candidate returns to PENDING', 'PENDING' in candidate_article(page, 'assessment.due_date', 'VALID').inner_text())

            # MISSING candidate must NOT offer CONFIRM_FOR_REVIEW; mark KEEP_UNKNOWN
            missing_weight = candidate_article(page, 'assessment.weight_bp', 'MISSING')
            ambig_due = candidate_article(page, 'assessment.due_date', 'AMBIGUOUS')
            check(
                'MISSING and AMBIGUOUS candidates never allow CONFIRM_FOR_REVIEW',
                missing_weight.locator('option[value="CONFIRM_FOR_REVIEW"]').count() == 0
                and ambig_due.locator('option[value="CONFIRM_FOR_REVIEW"]').count() == 0,
            )
            choose(page, missing_weight, 'Save review decision', 'decision', 'KEEP_UNKNOWN')
            submit(page, missing_weight, 'Save review decision')
            check('MISSING candidate moves to KEPT_UNKNOWN', 'KEPT_UNKNOWN' in candidate_article(page, 'assessment.weight_bp', 'MISSING').inner_text())

            # Import image-only PDF scan and trigger bounded extraction -> UNSUPPORTED + Manual fallback guidance
            choose(page, page, 'Import staged document', 'fileSelectionHandle', 'handle-scan-v2')
            submit(page, page, 'Import staged document')
            rev_cards = page.locator('article').filter(has_text='CSC201 Course Syllabus · Revision')
            check('second revision card imported cleanly', rev_cards.count() == 2)
            # Run extraction on the newly added image-only revision (Effective date: Unknown)
            scan_rev = rev_cards.filter(has_text='Effective date: Unknown')
            check('image-only revision card rendered cleanly', scan_rev.count() == 1)
            submit(page, scan_rev, 'Run bounded extraction')
            check(
                'image-only PDF triggers UNSUPPORTED flag and manual fallback callout',
                candidate_article(page, 'document.text_layer', 'UNSUPPORTED').count() == 1
                and 'Manual fallback recommended:' in page.locator('main').inner_text(),
            )

            # Use manual fallback assessment form to record A2 manually
            for name, val in [
                ('assessmentTitle', 'A2 Manual Fallback Entry'),
                ('assessmentKind', 'exam'),
                ('weightBp', '4000'),
                ('officialDate', '2027-06-05'),
            ]:
                field(page, page, 'Register assessment', name, val)
            submit(page, page, 'Register assessment')
            page.goto(module_url, wait_until='load')
            check('manual fallback assessment recorded without mutating baseline A0', 'A2 Manual Fallback Entry' in page.locator('main').inner_text() and 'A0 Confirmed Diagnostic' in page.locator('main').inner_text())

            # Restart host and verify full cold-restart persistence
            snapshot_text = page.locator('main').inner_text()
            proc.stdin.write('restart\n')
            proc.stdin.flush()
            info2 = ready(proc)
            origin2 = info2['url']
            page.goto(origin2 + '/?module=' + info['moduleId'], wait_until='load')
            check('cold restart preserves jobs, candidates, review states, and confirmed assessments', page.locator('main').inner_text() == snapshot_text)

            # Check narrow viewport overflow and zero private path leakage across entire HTML DOM
            page.set_viewport_size({'width': 390, 'height': 844})
            html_content = page.content()
            leaked_pat = r'/home/|/' + 'Users/' + r'|/tmp/|(?<![a-zA-Z])[A-Za-z]:[/\\]'
            has_leaked_path = bool(re.search(leaked_pat, html_content)) or (custody_name in html_content)
            check(
                'narrow viewport has zero overflow, zero page errors, and zero leaked paths',
                page.evaluate('document.documentElement.scrollWidth<=innerWidth') and not errors and not has_leaked_path,
            )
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
print('P5_DOCUMENT_REVIEW_BROWSER_PASSED ' + str(passed), flush=True)
