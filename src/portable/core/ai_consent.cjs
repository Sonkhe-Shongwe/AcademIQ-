"use strict";
// P8 AI consent ledger (SQLite v18) & conservative system-headroom admission guard.
const { CommandError } = require('./command_boundary.cjs');

const fail = code => { throw new CommandError(code); };
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/;
const DIGEST_RE = /^[a-f0-9]{64}$/;
const MAX_VERSION = 2147483647;

const RESOURCE_BUDGET = Object.freeze({
 targetIncrementalBytes: 250 * 1024 * 1024,
 maxIncrementalBytes: 500 * 1024 * 1024,
 minSystemReserveBytes: 500 * 1024 * 1024,
 maxConcurrency: 1,
 maxInputBytes: 256 * 1024,
 defaultTimeoutMs: 5000
});

const aiConsentMigration = `CREATE TABLE ai_consent_receipt(
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL,
 module_id TEXT NOT NULL,
 provider_id TEXT NOT NULL,
 model_digest TEXT NOT NULL CHECK(length(model_digest)=64),
 scope_json TEXT NOT NULL CHECK(json_valid(scope_json)),
 state TEXT NOT NULL CHECK(state IN ('GRANTED','REVOKED')),
 granted_at_ms INTEGER NOT NULL,
 revoked_at_ms INTEGER,
 version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 2147483647),
 UNIQUE(id,workspace_id),
 UNIQUE(id,module_id,workspace_id),
 FOREIGN KEY(module_id,workspace_id) REFERENCES module_instance(id,workspace_id) ON DELETE RESTRICT,
 CHECK((state='GRANTED' AND revoked_at_ms IS NULL) OR (state='REVOKED' AND revoked_at_ms IS NOT NULL))
) STRICT;
CREATE INDEX ai_consent_scope ON ai_consent_receipt(workspace_id,module_id,state,id);
CREATE TRIGGER ai_consent_identity BEFORE UPDATE OF id,workspace_id,module_id,provider_id,model_digest,scope_json,granted_at_ms ON ai_consent_receipt
 BEGIN SELECT RAISE(ABORT,'AI_CONSENT_IMMUTABLE'); END;
CREATE TRIGGER ai_consent_no_delete BEFORE DELETE ON ai_consent_receipt
 BEGIN SELECT RAISE(ABORT,'AI_CONSENT_HISTORY'); END;`;

function evaluateHeadroomBudget({
 freeBytes,
 predictedPeakBytes,
 reserveBytes = RESOURCE_BUDGET.minSystemReserveBytes,
 maxIncrementalBytes = RESOURCE_BUDGET.maxIncrementalBytes
}) {
 if (!Number.isSafeInteger(freeBytes) || freeBytes < 0 || !Number.isSafeInteger(predictedPeakBytes) || predictedPeakBytes <= 0) {
  return Object.freeze({ admitted: false, reason: 'INVALID_BUDGET_INPUT', freeBytes: 0, predictedPeakBytes: 0, projectedRemainingBytes: 0 });
 }
 if (predictedPeakBytes > maxIncrementalBytes) {
  return Object.freeze({
   admitted: false,
   reason: 'INCREMENTAL_CAP_EXCEEDED',
   freeBytes,
   predictedPeakBytes,
   projectedRemainingBytes: freeBytes - predictedPeakBytes
  });
 }
 const projectedRemainingBytes = freeBytes - predictedPeakBytes;
 if (projectedRemainingBytes < reserveBytes) {
  return Object.freeze({
   admitted: false,
   reason: 'RESERVE_BELOW_MINIMUM',
   freeBytes,
   predictedPeakBytes,
   projectedRemainingBytes
  });
 }
 return Object.freeze({
  admitted: true,
  reason: 'OK',
  freeBytes,
  predictedPeakBytes,
  projectedRemainingBytes
 });
}

function aiConsentPort({ db, w, guard, nextId, modules, lifecycle, record, getVersion }) {
 const readConsent = k => {
  guard();
  if (!ID_RE.test(String(k ?? ''))) return null;
  return db.prepare('SELECT * FROM ai_consent_receipt WHERE workspace_id=? AND id=?').get(w, k) || null;
 };

 function modScope(moduleId) {
  const m = modules.module(moduleId);
  if (!m) fail('PERMISSION_DENIED');
  return [w, moduleId, m.programme_id, ...modules.memberships(moduleId).map(p => p.period_id)];
 }

 function checkVersions(expectedVersions, scopeIds) {
  if (!expectedVersions || typeof expectedVersions !== 'object' || Array.isArray(expectedVersions)) fail('INVALID_INPUT');
  for (const [k, v] of Object.entries(expectedVersions)) {
   if (!ID_RE.test(k) || !Number.isInteger(v) || v < 1 || v > MAX_VERSION) fail('INVALID_INPUT');
  }
  for (const k of scopeIds) {
   if (expectedVersions[k] !== getVersion(k)) fail('STALE_VERSION');
  }
 }

 function grantConsent(cmd) {
  guard();
  const p = cmd?.payload;
  if (
   !p ||
   typeof p !== 'object' ||
   Array.isArray(p) ||
   !ID_RE.test(String(p.moduleId ?? '')) ||
   !ID_RE.test(String(p.providerId ?? '')) ||
   !DIGEST_RE.test(String(p.modelDigest ?? '')) ||
   !Array.isArray(p.operations) ||
   p.operations.length === 0
  ) {
   fail('INVALID_INPUT');
  }
  const m = modules.module(p.moduleId);
  if (!m) fail('PERMISSION_DENIED');
  if (!lifecycle.activity(p.moduleId).active) fail('CONFLICT');
  checkVersions(cmd.expectedVersions, modScope(p.moduleId));

  const scopeJson = JSON.stringify({
   operations: p.operations,
   offlineOnly: true,
   r0Cost: true,
   candidateOnly: true
  });
  const consentId = nextId();
  const at = Date.now();
  db.prepare("INSERT INTO ai_consent_receipt VALUES(?,?,?,?,?,?,'GRANTED',?,NULL,1)").run(
   consentId,
   w,
   p.moduleId,
   p.providerId,
   p.modelDigest,
   scopeJson,
   at
  );
  record(cmd, consentId, 1, {
   moduleId: p.moduleId,
   consentId,
   providerId: p.providerId,
   modelDigest: p.modelDigest,
   state: 'GRANTED'
  });
  return Object.freeze({
   consentId,
   moduleId: p.moduleId,
   providerId: p.providerId,
   modelDigest: p.modelDigest,
   state: 'GRANTED'
  });
 }

 function revokeConsent(cmd) {
  guard();
  const p = cmd?.payload;
  if (!p || typeof p !== 'object' || Array.isArray(p) || !ID_RE.test(String(p.consentId ?? ''))) fail('INVALID_INPUT');
  const row = readConsent(p.consentId);
  if (!row) fail('PERMISSION_DENIED');
  if (!lifecycle.activity(row.module_id).active) fail('CONFLICT');
  if (row.state !== 'GRANTED') fail('CONFLICT');
  checkVersions(cmd.expectedVersions, [...modScope(row.module_id), row.id]);
  if (row.version >= MAX_VERSION) fail('STALE_VERSION');
  const at = Date.now();
  if (
   db
    .prepare("UPDATE ai_consent_receipt SET state='REVOKED',revoked_at_ms=?,version=version+1 WHERE workspace_id=? AND id=? AND version=? AND state='GRANTED'")
    .run(at, w, row.id, row.version).changes !== 1
  ) {
   fail('STALE_VERSION');
  }
  const nextVer = row.version + 1;
  record(cmd, row.id, nextVer, {
   moduleId: row.module_id,
   consentId: row.id,
   providerId: row.provider_id,
   modelDigest: row.model_digest,
   state: 'REVOKED'
  });
  return Object.freeze({ consentId: row.id, moduleId: row.module_id, state: 'REVOKED', version: nextVer });
 }

 function listConsents(moduleId) {
  guard();
  if (!ID_RE.test(String(moduleId ?? '')) || !modules.module(moduleId)) fail('PERMISSION_DENIED');
  return Object.freeze(
   db
    .prepare('SELECT * FROM ai_consent_receipt WHERE workspace_id=? AND module_id=? ORDER BY granted_at_ms DESC,id DESC LIMIT 50')
    .all(w, moduleId)
    .map(r => Object.freeze({ ...r, scope: JSON.parse(r.scope_json) }))
  );
 }

 function activeConsent(moduleId, providerId, modelDigest) {
  guard();
  if (!ID_RE.test(String(moduleId ?? '')) || !modules.module(moduleId)) fail('PERMISSION_DENIED');
  return (
   db
    .prepare(
     "SELECT * FROM ai_consent_receipt WHERE workspace_id=? AND module_id=? AND provider_id=? AND model_digest=? AND state='GRANTED' ORDER BY granted_at_ms DESC,id DESC LIMIT 1"
    )
    .get(w, moduleId, providerId, modelDigest) || null
  );
 }

 return Object.freeze({
  readConsent,
  grantConsent,
  revokeConsent,
  listConsents,
  activeConsent
 });
}

module.exports = {
 RESOURCE_BUDGET,
 aiConsentMigration,
 evaluateHeadroomBudget,
 aiConsentPort
};
