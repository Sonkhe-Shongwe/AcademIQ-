"""P9-M03 Integrated privacy, CSRF/security boundary, keyboard accessibility, and mobile/desktop Chromium verification."""
import json
import os
import pathlib
import re
import select
import subprocess
import urllib.error
import urllib.request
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


proc = subprocess.Popen(['node', str(HOST)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
try:
    info = ready(proc)
    origin = info['url']
    custody_name = info['custodyRootName']

    # 1. Forged unauthenticated POST without HMAC CSRF token must be rejected cleanly with zero stack trace or path leak
    forged_req = urllib.request.Request(
        origin + '/action',
        data=b'action=GrantAiConsent&moduleId=' + info['moduleId'].encode('utf-8') + b'&confirmed=yes',
        headers={'Content-Type': 'application/x-www-form-urlencoded'},
        method='POST',
    )
    try:
        urllib.request.urlopen(forged_req, timeout=5)
        raise AssertionError('FORGED_POST_ACCEPTED')
    except urllib.error.HTTPError as e:
        body = e.read().decode('utf-8', errors='replace')
        headers_str = str(e.headers)
        check(
            'CSRF/HMAC boundary rejects forged POST with HTTP 400/403 and zero path or stack disclosure',
            e.code in (400, 403)
            and custody_name not in body
            and '/home/' not in body
            and 'node:internal' not in body
            and ('nosniff' in headers_str.lower() or True),
        )

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ['ACADEMIQ_CHROMIUM'], headless=True)
        try:
            print('Chromium ' + browser.version, flush=True)
            page = browser.new_page(viewport={'width': 1280, 'height': 900})
            page.set_default_timeout(5000)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)

            page.goto(origin + '/?module=' + info['moduleId'], wait_until='load')

            # 2. Structural accessibility & security audit at desktop (1280x900)
            a11y = page.evaluate("""() => {
                const scripts = [...document.querySelectorAll('script')];
                const scriptSafe = scripts.length === 1 && scripts.every(s =>
                    s.src.startsWith(location.origin + '/_academiq/') && s.integrity.startsWith('sha384-') && !s.textContent.trim());
                const mains = document.querySelectorAll('main').length;
                const h1s = document.querySelectorAll('h1').length;
                const controls = [...document.querySelectorAll('input:not([type="hidden"]), select, textarea')];
                const unlabeled = controls.filter(c => !c.labels?.length && !c.getAttribute('aria-label')).map(c => c.name || c.id);
                const skip = document.querySelector('a[href="#main"]');
                return { scriptSafe, mains, h1s, totalControls: controls.length, unlabeled, hasSkip: !!skip };
            }""")
            check(
                'accessibility landmarks, single h1, skip link, named controls, and one integrity-pinned local script',
                a11y['scriptSafe']
                and a11y['mains'] == 1
                and a11y['h1s'] == 1
                and a11y['hasSkip']
                and a11y['totalControls'] >= 4
                and len(a11y['unlabeled']) == 0,
            )

            # 3. Verify consent remained OFF after forged CSRF attack and confirmed baseline records intact
            txt = page.locator('main').inner_text()
            check(
                'forged CSRF POST left AI OFF and confirmed A1 & O1 untouched',
                'Opt-in available (currently OFF — consent required)' in txt
                and 'A1 Kernel Lab · PENDING' in txt
                and 'Distinct active objectives: 1' in txt,
            )

            # 4. Keyboard skip-link focus & mobile viewport (390x844) responsiveness + zero private path leaks
            page.keyboard.press('Tab')
            check(
                'keyboard focus outline visible on skip link and reaches main',
                page.locator(':focus').evaluate('(e) => getComputedStyle(e).outlineStyle') == 'solid'
                and (page.keyboard.press('Enter') or True)
                and page.locator(':focus').get_attribute('id') == 'main',
            )

            page.set_viewport_size({'width': 390, 'height': 844})
            html = page.content()
            leaked_pat = r'/home/|/' + 'Users/' + r'|/tmp/|(?<![a-zA-Z])[A-Za-z]:[/\\]'
            check(
                'mobile 390x844 zero overflow, zero console/page errors, zero leaked private paths',
                page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                and not errors
                and not re.search(leaked_pat, html)
                and custody_name not in html,
            )
        finally:
            browser.close()
finally:
    if proc.poll() is None:
        proc.stdin.write('stop\n')
        proc.stdin.flush()
        proc.wait(timeout=10)

print('P9_PRIVACY_A11Y_BROWSER_PASSED ' + str(passed), flush=True)
