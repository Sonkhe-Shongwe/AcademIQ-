"use strict";
const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('./reminder_workspace_fixture.cjs');
const {openReminderWorkspace}=require('../../src/portable/workspace/reminder_workspace.cjs');
test('actual v16 read-only loopback journey, fresh pages, security, restore fence',async()=>{
 const f=fixture();let origin;try{
  const url=await f.app.listen();origin=new URL(url).origin;
  const get=async(path,opts={})=>{const r=await fetch(origin+path,{signal:AbortSignal.timeout(5000),...opts});return {status:r.status,headers:r.headers,html:await r.text()};};
  const before=f.version(),p=await get('/reminders');assert.equal(p.status,200);assert.match(p.html,/Earlier &lt;script&gt;/);assert.doesNotMatch(p.html,/<script>/);assert.match(p.html,/Overdue/);assert.match(p.html,/Due now/);assert.match(p.html,/Acknowledged by user/);assert.match(p.html,/Native scheduling unsupported/);assert.match(p.html,/Showing 1–2 of 3/);assert.match(p.html,/Africa\/Johannesburg/);assert.match(p.html,/href="\/reminders\?offset=2">Next page/);assert.equal(p.headers.get('cache-control'),'no-store');assert.match(p.headers.get('content-security-policy'),/frame-ancestors 'none'/);assert.equal(f.version(),before);
  const next=await get('/reminders?offset=2');assert.equal(next.status,200);assert.match(next.html,/Upcoming reminder/);assert.match(next.html,/Showing 3–3 of 3/);assert.match(next.html,/Previous page/);assert.doesNotMatch(next.html,/Next page/);
  for(const bad of ['?offset=-1','?offset=1001','?offset=1&offset=2','?epoch=1','?now=1','?offset=1e2'])assert.equal((await get('/reminders'+bad)).status,400,bad);
  assert.equal((await get('/other')).status,404);assert.equal((await get('/reminders',{method:'POST'})).status,405);assert.equal((await get('/reminders',{headers:{Origin:'https://example.test'}})).status,403);assert.equal((await get('/reminders',{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);assert.equal((await get('/',{redirect:'manual'})).status,303);assert.equal(f.version(),before);
  f.apply('CancelReminder',{ruleId:f.ids[2],confirmed:true});const after=await get('/reminders?offset=2');assert.match(after.html,/Refresh from the first page/);assert.doesNotMatch(after.html,/Upcoming reminder/);assert.match((await get('/reminders')).html,/Showing 1–2 of 2/);
  const restored=f.restore();assert.equal(restored.epoch,2);const stale=await get('/reminders');assert.equal(stale.status,409);assert.doesNotMatch(stale.html,/Earlier|Due reminder/);assert.match(stale.html,/Reopen the reminder workspace/);
  const fresh=openReminderWorkspace(f.ctl,{now:()=>Date.UTC(2099,0,1,9)});try{const newUrl=await fresh.listen(),response=await fetch(newUrl);assert.equal(response.status,200);assert.match(await response.text(),/No current reminders/);}finally{await fresh.close();}
 }finally{await f.app.close();f.ctl.close();}
});
