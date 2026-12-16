"use strict";
// P7-M03..M04 synthetic browser host exposing curriculum outline/coverage workspace over v17 SQLite.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { openCurriculumStore } = require('../../src/portable/core/sqlite_store.cjs');
const { createSelectionRegistry } = require('../../src/portable/core/document_import.cjs');
const { openCurriculumWorkspace } = require('../../src/portable/workspace/server.cjs');

async function main() {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), 'academiq-p7-browser-'));
 fs.chmodSync(root, 0o700);
 const dbFile = path.join(root, 'workspace.sqlite');
 const custodyRoot = path.join(root, 'custody');
 fs.mkdirSync(custodyRoot, { mode: 0o700 });
 const w = 'W7B';

 const seedStore = openCurriculumStore(dbFile);
 seedStore.initialize(w, 'P7 Curriculum Browser Workspace', 'UTC');
 let seeded;
 try {
  const step = fn => seedStore.transaction(w, fn);
  const prog = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'p7b-prog',
    operation: 'CreateProgramme',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { label: 'BSc Computer Science', institution: 'Synthetic University', qualification: null }
   });
   tx.writeReceipt('p7b-prog', { operation: 'CreateProgramme', digest: 'a'.repeat(64), result: { out } });
   return out;
  });
  const per = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'p7b-per',
    operation: 'CreatePeriod',
    expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog) },
    payload: { programmeId: prog, label: '2099 S1', startDate: '2099-01-10', endDate: '2099-06-30', zone: 'UTC' }
   });
   tx.writeReceipt('p7b-per', { operation: 'CreatePeriod', digest: 'b'.repeat(64), result: { out } });
   return out;
  });
  const mod = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'p7b-mod',
    operation: 'RegisterModule',
    expectedVersions: { [w]: tx.getVersion(w), [prog]: tx.getVersion(prog), [per]: tx.getVersion(per) },
    payload: {
     programmeId: prog,
     label: 'Operating Systems',
     code: 'OS401',
     creditsMilli: 12000,
     startDate: null,
     endDate: null,
     scopeKnown: false,
     homePeriodId: per,
     additionalPeriodIds: []
    }
   });
   tx.writeReceipt('p7b-mod', { operation: 'RegisterModule', digest: 'c'.repeat(64), result: { out } });
   return out;
  });
  const srcMain = step(tx => {
   const out = tx.academic.apply({
    workspaceId: w,
    commandId: 'p7b-src',
    operation: 'RegisterSource',
    expectedVersions: { [w]: tx.getVersion(w) },
    payload: { title: 'OS401 Course Outline', kind: 'DOCUMENT', issuer: 'Faculty' }
   });
   tx.writeReceipt('p7b-src', { operation: 'RegisterSource', digest: 'd'.repeat(64), result: { out } });
   return out;
  });
  step(tx => {
   tx.academic.apply({
    workspaceId: w,
    commandId: 'p7b-asc',
    operation: 'AssociateSource',
    expectedVersions: { [w]: tx.getVersion(w), [srcMain]: tx.getVersion(srcMain), [mod]: tx.getVersion(mod) },
    payload: { sourceId: srcMain, moduleId: mod }
   });
   tx.writeReceipt('p7b-asc', { operation: 'AssociateSource', digest: 'e'.repeat(64), result: { ok: true } });
  });
  seeded = { prog, per, mod, srcMain };
 } finally {
  seedStore.close();
 }

 const registry = createSelectionRegistry();
 registry.register(
  'handle-syllabus-r1',
  Buffer.from('--- PAGE 0 (Printed: 4) ---\n| Assessment | Weight | Due |\n| Lab 1 | 20% | 2099-03-01 12:00 UTC |\n', 'utf8'),
  'text/markdown'
 );

 const handles = [{ handle: 'handle-syllabus-r1', label: 'OS401 Course Outline Revision 1' }];

 let app = null;
 const start = async () => {
  app = openCurriculumWorkspace({ dbFile, custodyRoot, workspaceId: w, selectionRegistry: registry, handles });
  const url = await app.listen();
  console.log(JSON.stringify({ url, custodyRootName: path.basename(root), moduleId: seeded.mod, srcMain: seeded.srcMain }));
 };

 try {
  await start();
  const input = readline.createInterface({ input: process.stdin, terminal: false });
  for await (const line of input) {
   if (line === 'stop') break;
   if (line !== 'restart') throw Error('INVALID_TEST_CONTROL');
   await app.close();
   app = null;
   await start();
  }
  input.close();
 } finally {
  try {
   if (app) await app.close();
  } finally {
   fs.rmSync(root, { recursive: true, force: true });
  }
 }
}

main().catch(e => {
 console.error(e);
 process.exitCode = 1;
});
