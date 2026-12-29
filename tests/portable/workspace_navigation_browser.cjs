"use strict";
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { openBrowser } = require('./installed_document_browser.cjs');
const { isOrdinaryWindowsUser, openOrdinaryWindowsCustody } = require('../../src/portable/core/windows_ordinary_custody.cjs');
const { platformCall } = require('../../src/portable/core/v16_platform_custody.cjs');
const { openAiWorkspaceStore } = require('../../src/portable/core/sqlite_store.cjs');
const { createSelectionRegistry } = require('../../src/portable/core/document_import.cjs');
const { openOrganizationWorkspace } = require('../../src/portable/workspace/server.cjs');

async function verify(chrome, directory) {
 assert.equal(isOrdinaryWindowsUser(), true, 'Expected an ordinary Windows browser token');
 fs.mkdirSync(directory);
 const custody = openOrdinaryWindowsCustody(directory);
 const dbFile = path.join(custody.activeDir, 'snapshot.sqlite');
 const custodyRoot = path.join(custody.dataDir, 'custody');
 const workspaceId = 'WA11Y';
 let app;
 let browser;
 try {
  custody.run(() => {
   platformCall('mkdir', [custodyRoot]);
   const store = openAiWorkspaceStore(dbFile);
   try { store.initialize(workspaceId, 'Synthetic browser workspace', 'UTC'); }
   finally { store.close(); }
  });
  app = openOrganizationWorkspace({ dbFile, custodyRoot, workspaceId,
   selectionRegistry: createSelectionRegistry(), custodyScope: fn => custody.run(fn) });
  const url = await app.listen();
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
  browser = openBrowser(chrome, directory, () => {});
  const { product } = await browser.send('Browser.getVersion');
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  async function evaluate(expression) {
   const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true });
   assert.ok(!exceptionDetails, 'Browser inspection failed');
   return result.value;
  }
  async function waitFor(expression, description = expression) {
   for (let attempt = 0; attempt < 40; attempt++) {
    if (await evaluate(expression)) return;
    await delay(100);
   }
   const state = await evaluate(`({
    focused: document.activeElement?.outerHTML.split('>').shift(),
    dialogOpen: !!document.querySelector('dialog:modal'),
    viewport: innerWidth
   })`);
   throw Error(description + ' timed out: ' + JSON.stringify(state));
  }
  async function key(name, code, modifiers = 0) {
   const event = { key: name, code: name, windowsVirtualKeyCode: code, modifiers };
   if (name === 'Enter') Object.assign(event, { text: '\r', unmodifiedText: '\r' });
   await send('Input.dispatchKeyEvent', { type: 'keyDown', ...event });
   await send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
  }
  async function width(width) {
   await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: false });
  }
  async function click(selector) {
   const point = await evaluate('(() => { const box = document.querySelector(' + JSON.stringify(selector) +
    ').getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; })()');
   for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
   }
  }
  const failures = [];
  async function check(name, run) {
   try { console.log(JSON.stringify({ check: name, passed: true, ...(await run()) })); }
   catch (error) { failures.push(name); console.error(JSON.stringify({ check: name, passed: false, error: error.message })); }
  }
  await width(1280);
  await send('Page.navigate', { url: url + '/' });
  await waitFor("!!document.querySelector('.rail-collapse-btn')");
  await check('Keyboard skip link reaches the page landmark', async () => {
   await key('Tab', 9);
   assert.equal(await evaluate("document.activeElement.getAttribute('href')"), '#main');
   await key('Enter', 13);
   assert.equal(await evaluate('document.activeElement.id'), 'main');
  });
  await check('Collapsed rail keeps accessible navigation names', async () => {
   await click('.rail-collapse-btn');
   await waitFor("!!document.querySelector('.is-rail-collapsed')");
   const { nodes } = await send('Accessibility.getFullAXTree');
   const links = nodes.filter(node => node.role?.value === 'link').map(node => node.name?.value);
   for (const label of ['AcademIQ', 'Calendar', 'Documents', 'Local AI']) {
    assert.ok(links.includes(label), 'Missing accessible link name: ' + label);
   }
  });
  await check('Primary action text meets contrast at rest and on hover in both themes', async () => {
   const selector = 'main .workspace-hero .action-link';
   const ratioExpression = `(() => {
    const { color, backgroundColor } = getComputedStyle(document.querySelector('${selector}'));
    const luminance = input => input.match(/\\d+/g).slice(0, 3).map(Number).map(value => {
     const channel = value / 255;
     return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    const values = [luminance(color), luminance(backgroundColor)];
    return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
   })()`;
   const ratios = {};
   const point = await evaluate(`(() => {
    const box = document.querySelector('${selector}').getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
   })()`);
   for (const theme of ['light', 'dark']) {
    await evaluate('document.documentElement.dataset.theme = ' + JSON.stringify(theme));
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
    await delay(220);
    const rest = await evaluate(ratioExpression);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
    await waitFor("document.querySelector('" + selector + "').matches(':hover')");
    await delay(220);
    ratios[theme] = { rest, hover: await evaluate(ratioExpression) };
   }
   assert.ok(Object.values(ratios).every(({ rest, hover }) => rest >= 4.5 && hover >= 4.5),
    'Actual contrast ratios ' + JSON.stringify(ratios));
   return ratios;
  });
  await width(390);
  await check('Mobile drawer takes keyboard focus, isolates the background and restores the opener', async () => {
   await click('.mobile-nav-btn');
   const insideOpenDialog = "document.activeElement.closest('dialog:modal')?.id === 'mobile-navigation'";
   await waitFor(insideOpenDialog, 'Pointer open and focus');
   assert.equal(await evaluate("document.activeElement.getAttribute('aria-label')"), 'Close navigation');
   for (let step = 0; step < 15; step++) {
    await key('Tab', 9);
    assert.ok(await evaluate(insideOpenDialog + " || document.activeElement === document.body"), 'Tab reached page controls behind the drawer');
   }
   await key('Escape', 27);
   const restored = "document.activeElement.matches('.mobile-nav-btn[aria-expanded=false]') && !document.querySelector('dialog:modal')";
   await waitFor(restored, 'Escape restores focus');
   await key('Enter', 13);
   await waitFor(insideOpenDialog, 'Enter reopens after Escape');
   await click('dialog button[aria-label="Close navigation"]');
   await waitFor(restored, 'Close button restores focus');
   await key('Enter', 13);
   await waitFor(insideOpenDialog, 'Enter reopens after Close');
   await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 375, y: 48, button: 'left', clickCount: 1 });
   await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 375, y: 48, button: 'left', clickCount: 1 });
   await waitFor(restored, 'Backdrop restores focus');
   await key('Enter', 13);
   await waitFor(insideOpenDialog, 'Enter reopens after backdrop dismissal');
   await width(1280);
   await waitFor("!document.querySelector('dialog:modal') && document.querySelector('header .primary-nav').getClientRects().length");
   assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
  });
  console.log(JSON.stringify({ browser: product, ordinaryUser: true, failures }));
  assert.equal(failures.length, 0, failures.join(', '));
 } finally {
  if (browser) await browser.close();
  try { if (app) await app.close(); }
  finally { custody.close(true); }
 }
}

verify(process.argv[2], path.resolve(process.argv[3])).catch(error => {
 console.error(error.message);
 process.exitCode = 1;
});
