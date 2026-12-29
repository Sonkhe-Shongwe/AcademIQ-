"use strict";
// Real Windows Chromium interaction in a disposable profile. The automation pipe has no listening socket.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { StringDecoder } = require('node:string_decoder');
const { setTimeout: delay } = require('node:timers/promises');
const { isOrdinaryWindowsUser } = require('../../src/portable/core/windows_ordinary_custody.cjs');

function openBrowser(chrome, directory, onEvent) {
 const child = spawn(chrome, [
  '--headless', '--remote-debugging-pipe', '--no-first-run', '--no-default-browser-check',
  '--disable-background-networking', '--user-data-dir=' + path.join(directory, 'profile'), 'about:blank'
 ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
 const [, , stderr, input, output] = child.stdio;
 stderr.resume();
 const decoder = new StringDecoder('utf8');
 const pending = new Map();
 let id = 0;
 let buffer = '';
 let stopped;
 const ended = once(child, 'close').catch(() => {});
 function disconnected(error) {
  stopped = error;
  for (const request of pending.values()) request.reject(error);
 }
 child.on('error', disconnected);
 input.on('error', disconnected);
 output.on('error', disconnected);
 child.on('close', () => disconnected(Error('Chromium exited')));
 output.on('data', chunk => {
  buffer += decoder.write(chunk);
  const messages = buffer.split('\0');
  buffer = messages.pop();
  for (const raw of messages) {
   if (!raw) continue;
   const message = JSON.parse(raw);
   if (message.method) { onEvent(message); continue; }
   const request = pending.get(message.id);
   if (!request) continue;
   if (message.error) request.reject(Error(request.method + ': ' + message.error.message));
   else request.resolve(message.result);
  }
 });
 function send(method, params = {}, sessionId) {
  if (stopped) return Promise.reject(stopped);
  const sequence = ++id;
  return new Promise((resolve, reject) => {
   const timer = setTimeout(() => request.reject(Error('Chromium command timed out: ' + method)), 7000);
   const request = {
    method,
    resolve: value => { clearTimeout(timer); pending.delete(sequence); resolve(value); },
    reject: error => { clearTimeout(timer); pending.delete(sequence); reject(error); }
   };
   pending.set(sequence, request);
   input.write(JSON.stringify({ id: sequence, method, params, sessionId }) + '\0');
  });
 }
 return {
  send,
  async close() {
   if (child.exitCode !== null || child.signalCode !== null) return;
   if (!stopped) send('Browser.close').catch(() => {});
   await Promise.race([ended, delay(2500, undefined, { ref: false })]);
   if (child.exitCode === null && child.signalCode === null) child.kill();
  }
 };
}

async function verifyDocumentBrowser(origin, route, sourceId, directory) {
 assert.equal(isOrdinaryWindowsUser(), true, 'Expected an ordinary Windows browser token');
 const chrome = [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean)
  .map(root => path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe')).find(file => fs.existsSync(file));
 assert.ok(chrome, 'Installed Google Chrome is required for the browser verification');
 fs.mkdirSync(directory);
 const rejected = path.join(directory, 'synthetic-malformed.pdf');
 const accepted = path.join(directory, 'synthetic-import.md');
 fs.writeFileSync(rejected, 'Synthetic text with no PDF structure\n');
 fs.writeFileSync(accepted, '# Synthetic course revision\nAssignment 2 | Weight: 20% | Due: 2099-10-12\n');
 const pageRequests = [];
 const exceptions = [];
 const formStatuses = [];
 const commandUrl = origin + '/command';
 const browser = openBrowser(chrome, directory, ({ method, params }) => {
  if (method === 'Runtime.exceptionThrown') exceptions.push(true);
  if (method === 'Network.requestWillBeSent') {
   pageRequests.push(params.request.url);
   if (params.redirectResponse?.url === commandUrl) formStatuses.push(params.redirectResponse.status);
  }
  if (method === 'Network.responseReceived' && params.response.url === commandUrl) formStatuses.push(params.response.status);
 });
 try {
  const { product } = await browser.send('Browser.getVersion');
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  for (const domain of ['Runtime', 'Network', 'Page', 'DOM']) await send(domain + '.enable');
  async function evaluate(expression) {
   const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true });
   assert.ok(!exceptionDetails, 'Browser document inspection failed');
   return result.value;
  }
  async function waitFor(expression, description) {
   for (let attempt = 0; attempt < 28; attempt++) {
    if (await evaluate(expression)) return;
    await delay(200);
   }
   const page = await evaluate(`(() => ({
    path: location.pathname,
    error: JSON.parse(document.querySelector('#academiq-v2-state')?.content.textContent ?? '{}').data?.errorCode,
    alert: document.querySelector('main [role=alert]')?.textContent.trim()
   }))()`);
   throw Error(description + ': ' + JSON.stringify({ page, formStatuses, exceptions: exceptions.length }));
  }
  async function open(relative) {
   await send('Page.navigate', { url: origin + relative });
   await waitFor("location.href === " + JSON.stringify(origin + relative) + " && !!document.querySelector('.chrome-actions')",
    'React workspace did not render');
  }
  async function press(label) {
   const focused = await evaluate(`(() => {
    const buttons = [...document.querySelectorAll('main button[type="submit"]')].filter(el => el.textContent.trim() === ${JSON.stringify(label)});
    if (buttons.length !== 1 || buttons[0].disabled || !buttons[0].getClientRects().length || !buttons[0].form.checkValidity()) return false;
    buttons[0].focus();
    return document.activeElement === buttons[0];
   })()`);
   assert.ok(focused, 'Could not focus ' + label);
   const enter = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 };
   await send('Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', unmodifiedText: '\r', ...enter });
   await send('Input.dispatchKeyEvent', { type: 'keyUp', ...enter });
  }
  async function select(file) {
   await waitFor("document.querySelector('#doc-import-file')?.labels?.[0]?.textContent.includes('Local file') && document.querySelector('#doc-import-file').form.enctype === 'multipart/form-data'",
    'Accessible local file picker was not rendered');
   const { root } = await send('DOM.getDocument', { depth: 0 });
   const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector: '#doc-import-file' });
   await send('DOM.setFileInputFiles', { nodeId, files: [file] });
   assert.equal(await evaluate("document.querySelector('#doc-import-file').files.length"), 1);
   await press('Import document');
  }
  await open(route);
  await select(rejected);
  await waitFor("location.pathname === '/command' && document.querySelector('main [role=alert]')?.textContent.includes('Choose a valid PDF')",
   'Malformed document feedback was not rendered');
  await open(route);
  assert.equal(await evaluate("JSON.parse(document.querySelector('#academiq-v2-state').content.textContent).data.scopedModule.documents.revisions.length"), 0);
  await select(accepted);
  await waitFor("location.search.startsWith('?module=') && !!document.querySelector('.chrome-actions')",
   'Successful import did not return to the module');
  const previousResponses = formStatuses.length;
  await press('Run bounded extraction');
  for (let attempt = 0; attempt < 28 && formStatuses.length <= previousResponses; attempt++) await delay(200);
  assert.equal(formStatuses[previousResponses], 303, 'Extraction did not complete the browser submission');
  await open(route + '&source=' + encodeURIComponent(sourceId));
  assert.ok(await evaluate("[...document.querySelectorAll('main small')].some(el => el.textContent.includes('Last run: SUCCEEDED') && el.getClientRects().length)"),
   'Source details did not display extraction success');
  const docs = await evaluate("JSON.parse(document.querySelector('#academiq-v2-state').content.textContent).data.scopedModule.documents");
  assert.equal(docs.revisions.length, 1);
  assert.equal(docs.revisions[0].source_id, sourceId);
  const job = docs.jobs.find(item => item.revision_id === docs.revisions[0].id);
  assert.equal(job?.state, 'SUCCEEDED');
  assert.equal(job.limits.reaped, true);
  assert.equal(await evaluate(`document.documentElement.outerHTML.includes(${JSON.stringify(path.basename(accepted))})`), false);
  assert.ok(formStatuses.includes(400) && formStatuses.filter(status => status === 303).length >= 2, 'Expected browser form responses');
  assert.ok(pageRequests.filter(url => /^https?:/.test(url)).every(url => url.startsWith(origin + '/')), 'Test page requested external HTTP');
  assert.equal(exceptions.length, 0, 'Unhandled browser script exceptions');
  return { browser: product, ordinaryUser: true, keyboardSubmit: true, malformedDocumentRejected: true,
   importedRevisions: 1, extractionState: job.state, workerReaped: true, loopbackOnly: true, filenamePrivate: true };
 } finally {
  await browser.close();
 }
}

module.exports = { openBrowser, verifyDocumentBrowser };
