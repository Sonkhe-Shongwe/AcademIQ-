"use strict";
// Cross-platform (Windows NTFS custody + POSIX/WSL) backend HTTP/CSRF/command/v18 contract stability suite for Codex handover.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { openOrganizationWorkspace } = require('../../src/portable/workspace/server.cjs');
const { createSelectionRegistry } = require('../../src/portable/core/document_import.cjs');
const { platformActive, platformCall } = require('../../src/portable/core/v16_platform_custody.cjs');

function decodeHtmlAttr(s) {
 return String(s)
  .replaceAll('&amp;', '&')
  .replaceAll('&lt;', '<')
  .replaceAll('&gt;', '>')
  .replaceAll('&quot;', '"')
  .replaceAll('&#39;', "'");
}

function extractTicket(html, actionName) {
 const forms = html.matchAll(/<form\s+method="post"\s+action="\/command">\s*<input\s+type="hidden"\s+name="ticket"\s+value="([^"]+)"/g);
 for (const m of forms) {
  const token = decodeHtmlAttr(m[1]);
  const payloadB64 = token.split('.')[0];
  const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  if (parsed.action === actionName) return token;
 }
 return null;
}

function rawHttpRequest(urlStr, { method = 'GET', headers = {}, body = null } = {}) {
 const u = new URL(urlStr);
 return new Promise((resolve, reject) => {
  const req = http.request(
   {
    hostname: u.hostname,
    port: u.port,
    path: u.pathname + u.search,
    method,
    headers
   },
   res => {
    const chunks = [];
    res.on('data', c => chunks.push(c));
    res.on('end', () => {
     resolve({
      status: res.statusCode,
      headers: res.headers,
      body: Buffer.concat(chunks).toString('utf8')
     });
    });
   }
  );
  req.on('error', reject);
  if (body !== null) req.write(body);
  req.end();
 });
}

function assertSecurityHeaders(res) {
 assert.equal(res.headers['cache-control'], 'no-store');
 assert.equal(res.headers['x-content-type-options'], 'nosniff');
 assert.equal(res.headers['referrer-policy'], 'same-origin');
 assert.ok(
  String(res.headers['content-security-policy'] || '').includes("default-src 'none'"),
  'CSP default-src none missing'
 );
}

function admittedScript(res){
 const scripts=[...res.body.matchAll(/<script\b[^>]*>/gi)];
 assert.equal(scripts.length,1);
 const tag=/^<script defer src="(\/_academiq\/[a-f0-9]{24}\.js)" integrity="(sha384-[a-zA-Z0-9+/=]+)">$/.exec(scripts[0][0]);
 assert.ok(tag,'Expected the single integrity-pinned local script');
 const directives=res.headers['content-security-policy'].split(';').map(part=>part.trim());
 assert.ok(directives.includes("script-src '"+tag[2]+"'"));
 assert.ok(directives.includes("script-src-attr 'none'"));
 assert.ok(!directives.some(value=>value.startsWith('connect-src ')));
 return {path:tag[1],integrity:tag[2]};
}

test('Backend HTTP/CSRF/action/v18 contract stability across full workspace lifecycle (platform-native custody)', async () => {
 const isWin = process.platform === 'win32';
 let custody = null;
 let posixDir = null;
 let runScope = fn => fn();
 let dbFile;
 let custodyRoot;

 if (isWin) {
  const { openOrdinaryWindowsCustody } = require('../../src/portable/core/windows_ordinary_custody.cjs');
  custody = openOrdinaryWindowsCustody();
  runScope = fn => (platformActive() ? fn() : custody.run(fn));
  dbFile = path.join(custody.activeDir, 'snapshot.sqlite');
  custodyRoot = path.join(custody.dataDir, 'custody');
  runScope(() => platformCall('mkdir', [custodyRoot]));
 } else {
  posixDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aq-contract-'), { mode: 0o700 });
  const dbDir = path.join(posixDir, 'db');
  custodyRoot = path.join(posixDir, 'custody');
  fs.mkdirSync(dbDir, { mode: 0o700 });
  fs.mkdirSync(custodyRoot, { mode: 0o700 });
  dbFile = path.join(dbDir, 'snapshot.sqlite');
 }

 const w = 'WCONTRACT';
 const mdSample = Buffer.from('# CS202 Syllabus\n\n- Assignment 1 weight 20% due 2099-04-10\n- Final Exam weight 80% due 2099-06-20\n', 'utf8');
 const reg = createSelectionRegistry();
 reg.register('cs202-md', mdSample, 'text/markdown');

 let ws = null;
 let origin = null;

 try {
  ws = openOrganizationWorkspace({
   dbFile,
   custodyRoot,
   workspaceId: w,
   selectionRegistry: reg,
   handles: [{ handle: 'cs202-md', label: 'CS202 Markdown Syllabus' }],
   ...(isWin ? { custodyScope: runScope } : {})
  });
  origin = await ws.listen();

  const postCmd = async (ticket, fields = {}) => {
   const params = new URLSearchParams({ ticket });
   for (const [k, v] of Object.entries(fields)) {
    if (Array.isArray(v)) for (const x of v) params.append(k, x);
    else params.append(k, String(v));
   }
   return rawHttpRequest(`${origin}/command`, {
    method: 'POST',
    headers: {
     Origin: origin,
     'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: params.toString()
   });
  };

  // 1. Verify GET / security headers, immutable local assets and zero host path leakage.
  const home = await rawHttpRequest(`${origin}/`);
  assert.equal(home.status, 200);
  assertSecurityHeaders(home);
  const moduleScript=admittedScript(home);
  const asset=await rawHttpRequest(origin+moduleScript.path);
  assert.equal(asset.status,200);
  assert.equal(asset.headers['cross-origin-resource-policy'],'same-origin');
  assert.match(asset.headers['cache-control'],/immutable/);
  assert.equal('sha384-'+createHash('sha384').update(asset.body).digest('base64'),moduleScript.integrity);
  assert.equal((await rawHttpRequest(origin+moduleScript.path,{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
  assert.equal((await rawHttpRequest(origin+moduleScript.path+'?unexpected=1')).status,403);
  assert.ok(!home.body.toLowerCase().includes(custodyRoot.toLowerCase()), 'Must never leak custody root');

  // 2. Security & CSRF negative gates
  const badHost = await rawHttpRequest(`${origin}/`, { headers: { Host: 'evil.example:9999' } });
  assert.equal(badHost.status, 403);

  const missingOrigin = await rawHttpRequest(`${origin}/command`, {
   method: 'POST',
   headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
   body: 'ticket=bad'
  });
  assert.equal(missingOrigin.status, 403);

  const badOrigin = await rawHttpRequest(`${origin}/command`, {
   method: 'POST',
   headers: { Origin: 'http://evil.example', 'Content-Type': 'application/x-www-form-urlencoded' },
   body: 'ticket=bad'
  });
  assert.equal(badOrigin.status, 403);

  const badType = await rawHttpRequest(`${origin}/command`, {
   method: 'POST',
   headers: { Origin: origin, 'Content-Type': 'application/json' },
   body: '{}'
  });
  assert.equal(badType.status, 403);

  const tooBig = await rawHttpRequest(`${origin}/command`, {
   method: 'POST',
   headers: { Origin: origin, 'Content-Type': 'application/x-www-form-urlencoded' },
   body: 'x=' + 'a'.repeat(17000)
  });
  assert.equal(tooBig.status, 413);

  const createProgTicket = extractTicket(home.body, 'CreateProgramme');
  assert.ok(createProgTicket, 'CreateProgramme ticket missing on GET /');

  const forgedTicket = await postCmd(createProgTicket.slice(0, -4) + 'dead', {
   label: 'Forged Programme',
   institution: '',
   qualification: ''
  });
  assert.equal(forgedTicket.status, 400);
  assert.ok(forgedTicket.body.includes('INVALID_FORM'));

  // 3. Real end-to-end POST /command contract walk across v18 layers
  const pRes = await postCmd(createProgTicket, { label: 'BSc Contract', institution: 'Tech U', qualification: 'BSc' });
  assert.equal(pRes.status, 303);
  const progLoc = pRes.headers.location;
  assert.ok(progLoc.startsWith('/?programme='));
  const progId = new URL(origin + progLoc).searchParams.get('programme');

  // Stale ticket replay check: createProgTicket holds old version=1 and was issued; re-submitting with mismatched version must fail 400 STALE_VERSION
  const staleReplay = await postCmd(createProgTicket, { label: 'Stale', institution: '', qualification: '' });
  assert.equal(staleReplay.status, 400);
  assert.ok(staleReplay.body.includes('STALE_VERSION'));

  const progPage = await rawHttpRequest(`${origin}${progLoc}`);
  assert.equal(progPage.status, 200);
  const perTicket = extractTicket(progPage.body, 'CreatePeriod');
  assert.ok(perTicket);
  const perRes = await postCmd(perTicket, {
   label: '2099 Term 1',
   startDate: '2099-01-15',
   endDate: '2099-06-30',
   zone: 'UTC'
  });
  assert.equal(perRes.status, 303);
  assert.equal(perRes.headers.location, `/?programme=${encodeURIComponent(progId)}`);

  const progPage2 = await rawHttpRequest(`${origin}${progLoc}`);
  const modTicket = extractTicket(progPage2.body, 'RegisterModule');
  assert.ok(modTicket);
  const perHrefMatch = progPage2.body.match(/\/\?period=([^"&]+)/);
  assert.ok(perHrefMatch, 'Created period link missing');
  const perId = decodeURIComponent(perHrefMatch[1]);

  const modRes = await postCmd(modTicket, {
   label: 'Software Verification',
   code: 'CS202',
   creditsMilli: '12000',
   startDate: '',
   endDate: '',
   scopeKnown: 'yes',
   homePeriodId: perId
  });
  assert.equal(modRes.status, 303);

  const progPage3 = await rawHttpRequest(`${origin}${progLoc}`);
  const modHrefMatch = progPage3.body.match(/\/\?module=([^"&]+)/);
  assert.ok(modHrefMatch, 'Created module link missing');
  const modId = decodeURIComponent(modHrefMatch[1]);
  const modLoc = `/?module=${encodeURIComponent(modId)}`;

  // Register assessment
  const modPage1 = await rawHttpRequest(`${origin}${modLoc}`);
  assert.equal(modPage1.status, 200);
  const assnTicket = extractTicket(modPage1.body, 'RegisterAssessment');
  assert.ok(assnTicket);
  const assnRes = await postCmd(assnTicket, {
   assessmentTitle: 'Assignment 1',
   assessmentKind: 'assignment',
   weightBp: '2000',
   officialDate: '2099-04-10',
   officialLocalTime: '',
   officialZone: '',
   submissionDetails: 'Online portal'
  });
  assert.equal(assnRes.status, 303);
  assert.ok(assnRes.headers.location.startsWith(`${modLoc}&assessment=`));
  const assnLoc = assnRes.headers.location;

  // Create task
  const modPage2 = await rawHttpRequest(`${origin}${modLoc}`);
  const taskTicket = extractTicket(modPage2.body, 'CreateTask');
  assert.ok(taskTicket);
  const taskRes = await postCmd(taskTicket, {
   taskTitle: 'Read Syllabus',
   taskMinutes: '45',
   taskPriority: 'HIGH',
   splittable: 'yes',
   taskDate: '2099-04-05',
   taskTime: '',
   taskZone: '',
   taskAssessment: ''
  });
  assert.equal(taskRes.status, 303);
  assert.ok(taskRes.headers.location.startsWith(`${modLoc}&task=`));
  const taskLoc = taskRes.headers.location;

  // Register source -> AssociateSource -> ImportDocument -> StartExtraction
  const modPage3 = await rawHttpRequest(`${origin}${modLoc}`);
  const regSrcTicket = extractTicket(modPage3.body, 'RegisterSource');
  assert.ok(regSrcTicket);
  const srcRes = await postCmd(regSrcTicket, { title: 'CS202 Markdown Syllabus' });
  assert.equal(srcRes.status, 303);

  const modPage3b = await rawHttpRequest(`${origin}${modLoc}`);
  const assocSrcMatch = modPage3b.body.match(/id="source-association"[^>]*><option value="([^"]+)"/);
  assert.ok(assocSrcMatch, 'Registered source-association option missing');
  const assocTicket = extractTicket(modPage3b.body, 'AssociateSource');
  assert.ok(assocTicket);
  const assocRes = await postCmd(assocTicket, { sourceId: decodeHtmlAttr(assocSrcMatch[1]) });
  assert.equal(assocRes.status, 303);

  const modPage4 = await rawHttpRequest(`${origin}${modLoc}`);
  const srcOptMatch = modPage4.body.match(/id="doc-import-source"[^>]*><option value="([^"]+)"/);
  assert.ok(srcOptMatch, 'Document source option missing');
  const impTicket = extractTicket(modPage4.body, 'ImportDocument');
  assert.ok(impTicket);
  const impRes = await postCmd(impTicket, {
   sourceId: decodeHtmlAttr(srcOptMatch[1]),
   fileSelectionHandle: 'cs202-md',
   effectiveDate: '2099-01-10'
  });
  assert.equal(impRes.status, 303);

  const modPage5 = await rawHttpRequest(`${origin}${modLoc}`);
  const extTicket = extractTicket(modPage5.body, 'StartExtraction');
  assert.ok(extTicket);
  const extRes = await postCmd(extTicket, {});
  assert.equal(extRes.status, 303);

  // Create curriculum objective
  const modPage6 = await rawHttpRequest(`${origin}${modLoc}`);
  const curTicket = extractTicket(modPage6.body, 'CreateCurriculumItem');
  assert.ok(curTicket);
  const curRes = await postCmd(curTicket, {
   kind: 'OBJECTIVE',
   title: 'Verify HTTP/CSRF Contracts',
   origin: 'MANUAL',
   evidenceId: ''
  });
  assert.equal(curRes.status, 303);

  // P8 Opt-in AI Consent -> Offline Rule Organization -> Revoke Consent
  const modPage7 = await rawHttpRequest(`${origin}${modLoc}`);
  const grantTicket = extractTicket(modPage7.body, 'GrantAiConsent');
  assert.ok(grantTicket);
  const grantRes = await postCmd(grantTicket, { confirmed: 'yes' });
  assert.equal(grantRes.status, 303);

  const modPage8 = await rawHttpRequest(`${origin}${modLoc}`);
  assert.ok(modPage8.body.includes('Opted-in active'), 'Opt-in active status missing after GrantAiConsent');
  const revIdMatch = modPage8.body.match(/id="org-rule-rev"[^>]*>(?:<option value="[^"]*">[^<]*<\/option>)*<option value="(rev-[^"]+)"/);
  const ruleTicket = extractTicket(modPage8.body, 'RunRuleOrganization');
  assert.ok(ruleTicket);
  const ruleRes = await postCmd(ruleTicket, {
   operation: 'PROPOSE_ORGANIZATION',
   sourceRevisionId: revIdMatch ? decodeHtmlAttr(revIdMatch[1]) : ''
  });
  assert.equal(ruleRes.status, 303);

  const modPage9 = await rawHttpRequest(`${origin}${modLoc}`);
  const revokeTicket = extractTicket(modPage9.body, 'RevokeAiConsent');
  assert.ok(revokeTicket);
  const revokeRes = await postCmd(revokeTicket, { confirmed: 'yes' });
  assert.equal(revokeRes.status, 303);

  // Verify remaining primary GET views all return 200 with clean headers & content
  for (const route of [
   modLoc,
   assnLoc,
   taskLoc,
   `/?period=${encodeURIComponent(perId)}`,
   '/?work=1',
   '/?overview=1',
   '/?calendar=1', '/?area=assessments', '/?area=documents', '/?area=tasks',
   '/?area=curriculum', '/?area=organisation', '/?search=Software'
  ]) {
   const r = await rawHttpRequest(`${origin}${route}`);
   assert.equal(r.status, 200, `Expected 200 for ${route}, got ${r.status}`);
   assertSecurityHeaders(r);
   assert.deepEqual(admittedScript(r),moduleScript);
  }

  await ws.close();
  ws = null;

  // Cold restart readback persistence check
  const wsReopen = openOrganizationWorkspace({
   dbFile,
   custodyRoot,
   workspaceId: w,
   selectionRegistry: reg,
   handles: [{ handle: 'cs202-md', label: 'CS202 Markdown Syllabus' }],
   ...(isWin ? { custodyScope: runScope } : {})
  });
  ws = wsReopen;
  const origin2 = await wsReopen.listen();
  const reopenedMod = await rawHttpRequest(`${origin2}${modLoc}`);
  assert.equal(reopenedMod.status, 200);
  assert.ok(reopenedMod.body.includes('Software Verification'));
  assert.ok(reopenedMod.body.includes('Assignment 1'));
  assert.ok(reopenedMod.body.includes('Read Syllabus'));
  assert.ok(reopenedMod.body.includes('Verify HTTP/CSRF Contracts'));
  assert.ok(reopenedMod.body.includes('currently OFF'), 'Revoked AI consent must persist across restart');
 } finally {
  if (ws) { try { await ws.close(); } catch {} }
  if (custody) { try { custody.close(true); } catch {} }
  if (posixDir) { try { fs.rmSync(posixDir, { recursive: true, force: true }); } catch {} }
 }
});
