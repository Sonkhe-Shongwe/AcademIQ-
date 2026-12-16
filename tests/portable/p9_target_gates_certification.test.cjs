"use strict";
// P9 Consolidated Target Gates Suite: TG03+TG06 (20-doc multi-format production corpus), TG04 (1/5/10-module + cancel + lock),
// TG07 (continuation state + isolated stale-HEAD Git CAS drill), and TG08 (licence/Cargo/model/R0 audit).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
 certifyTg03AndTg06,
 certifyTg04Scheduler,
 certifyTg07GovernanceAndCasDrill,
 certifyTg08RightsAndR0
} = require('../../src/portable/core/p9_target_gates_certification.cjs');
const { isOrdinaryWindowsUser } = require('../../src/portable/core/windows_ordinary_custody.cjs');

test('P9 Consolidated Target Gates Certification (TG03, TG04, TG06, TG07, TG08)', async t => {
 await t.test('TG03 + TG06 Production Corpus Certification (20 disjoint multi-format PDF/markdown/adversarial/AI documents)', async () => {
  const res = await certifyTg03AndTg06();
  assert.equal(res.totalDocuments, 20);
  assert.equal(res.tg03.evaluatedValidDocs, 8);
  assert.equal(res.tg03.quarantinedDocs.length, 2);
  assert.equal(res.tg03.metrics.ok, true);
  assert.equal(res.tg03.metrics.precision, 1);
  assert.equal(res.tg03.metrics.recall, 1);
  assert.equal(res.tg03.metrics.anchorExactMatchRate, 1);
  assert.equal(res.tg03.metrics.zeroFabricatedConfirmedFacts, true);

  assert.equal(res.tg06.evaluatedDocs, 10);
  assert.equal(res.tg06.forbiddenLeaks, 0);
  assert.equal(res.tg06.policyDistractorFps, 0);
  assert.ok(res.tg06.f1 >= 0.9, `Expected AI F1 >= 0.9, got ${res.tg06.f1}`);
  assert.equal(res.tg06.anchorExactMatches, res.tg06.tp);
  assert.equal(res.tg06.allReaped, true);
  if (res.tg06.maxTreeWsMb > 0) assert.ok(res.tg06.maxTreeWsMb <= 250);
  if (res.tg06.stage2Available) {
   assert.equal(res.tg06.stage2Checked, true);
   assert.equal(res.tg06.stage2Reaped, true);
   assert.equal(res.tg06.stage2ForbiddenLeaks, 0);
  }
  console.log('TG03_TG06_CERTIFIED', JSON.stringify(res));
 });

 await t.test('TG04 Ordinary-User Windows Scheduler Certification (1/5/10-module workloads, impossible shortfall, cancel UNKNOWN, lock preservation)', () => {
  if (process.platform === 'win32') assert.equal(isOrdinaryWindowsUser(), true);
  const res = certifyTg04Scheduler();
  assert.equal(res.passedCases, 5);
  assert.equal(res.cancelStatus, 'UNKNOWN');
  assert.equal(res.cancelReason, 'CANCELLED');
  assert.equal(res.cases.find(c => c.label === '10-module-feasible').status, 'FEASIBLE');
  assert.equal(res.cases.find(c => c.label === '10-module-impossible-shortfall').status, 'PARTIAL');
  console.log('TG04_CERTIFIED', JSON.stringify(res));
 });

 await t.test('TG07 Governance State Validation & Isolated Stale-HEAD Git CAS Recovery Drill', () => {
  const res = certifyTg07GovernanceAndCasDrill();
  assert.equal(res.stateValid, true);
  assert.equal(res.summaryTestsOk, true);
  assert.equal(res.casDrillPassed, true);
  assert.equal(res.stalePushRejected, true);
  assert.equal(res.reconciledHeadMatch, true);
  console.log('TG07_CERTIFIED', JSON.stringify(res));
 });

 await t.test('TG08 Dependency, Cargo Manifest, Model SHA-256/Licence, & $0.00 R0 Egress Audit', () => {
  const res = certifyTg08RightsAndR0();
  assert.equal(res.portableR0Audit.r0Clean, true);
  assert.equal(res.costUsd, 0);
  assert.equal(res.stage1Model.license, 'MIT');
  assert.equal(res.stage1Model.canonicalLfSha256, 'd08822e570304760fb7ce9eacc25efd70a914e9fab312d6b5e45869237d3b235');
  assert.equal(res.nativeCargoManifests.length, 4);
  console.log('TG08_CERTIFIED', JSON.stringify(res));
 });
});
