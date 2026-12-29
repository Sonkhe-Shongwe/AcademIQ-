"use strict";
// P5-M03 (FX-17) independent held-out synthetic corpus integrity & metrics evaluator (precision, recall, anchor exact-match, zero-fabrication).
const { createHash } = require('node:crypto');

const sha256 = v => createHash('sha256').update(v).digest('hex');

/** Verify frozen corpus documents and top-level manifestSha256 integrity. */
function verifyManifestIntegrity(manifest) {
 if (!manifest || !Array.isArray(manifest.documents) || typeof manifest.manifestSha256 !== 'string') {
  return Object.freeze({ ok: false, reason: 'INVALID_MANIFEST' });
 }
 for (const doc of manifest.documents) {
  const buf = Buffer.from(doc.contentUtf8, 'utf8');
  if (sha256(buf) !== doc.sha256) {
   return Object.freeze({ ok: false, reason: 'DOC_DIGEST_MISMATCH', docId: doc.id });
  }
 }
 const { manifestSha256, ...body } = manifest;
 const actual = sha256(JSON.stringify(body));
 if (actual !== manifestSha256) {
  return Object.freeze({ ok: false, reason: 'MANIFEST_DIGEST_MISMATCH' });
 }
 return Object.freeze({ ok: true, documentCount: manifest.documents.length, manifestSha256 });
}

function stableGoldKey(item) {
 return `${item.entityKey}::${item.field}::${item.evidenceState}::${item.comparable ?? ''}`;
}

function stableActualKey(cand) {
 const parsed = typeof cand.value_json === 'string' ? JSON.parse(cand.value_json) : cand.value;
 let cmp = '';
 if (cand.evidence_state === 'VALID') {
  if (cand.field === 'assessment.weight_bp') cmp = String(parsed.weightBp);
  else if (cand.field === 'assessment.due_date') {
   cmp = parsed.kind === 'DATE_ONLY' ? `DATE_ONLY:${parsed.date}` : parsed.kind === 'INSTANT' ? `INSTANT:${parsed.utcMs}` : '';
  }
 } else if (cand.evidence_state === 'UNSUPPORTED') {
  cmp = String(parsed.reason ?? '');
 } else if (cand.evidence_state === 'CONFLICTING') {
  cmp = String(parsed.conflictScope ?? '');
 }
 return {
  key: `${parsed.entityKey}::${cand.field}::${cand.evidence_state}::${cmp}`,
  parsed
 };
}

/** Evaluate extraction predictions against frozen independent gold expectations without undefined division. */
function evaluateExtractionCorpus({ manifest, actualCandidatesByDoc, confirmedCountsBefore, confirmedCountsAfter, wallTimeMs }) {
 const integrity = verifyManifestIntegrity(manifest);
 if (!integrity.ok) {
  return Object.freeze({ ok: false, integrity });
 }

 let tp = 0;
 let fp = 0;
 let fn = 0;
 let anchorExactMatches = 0;
 let anchorTotal = 0;
 let pendingValidForConfirm = 0;
 let flaggedForManualResolution = 0;
 const byField = {};

 const bumpField = (field, k) => {
  if (!byField[field]) byField[field] = { tp: 0, fp: 0, fn: 0 };
  byField[field][k]++;
 };

 for (const doc of manifest.documents) {
  const actualRows = actualCandidatesByDoc[doc.id] ?? [];
  const goldItems = doc.gold ?? [];
  const matchedActualIdx = new Set();

  for (const g of goldItems) {
   const gKey = stableGoldKey(g);
   const idx = actualRows.findIndex((row, i) => !matchedActualIdx.has(i) && stableActualKey(row).key === gKey);
   if (idx >= 0) {
    matchedActualIdx.add(idx);
    tp++;
    bumpField(g.field, 'tp');
    const act = actualRows[idx];
    anchorTotal++;
    const pageOk = act.page_index === g.pageIndex;
    const labelOk = (act.printed_label ?? null) === (g.printedLabel ?? null);
    const revOk = typeof act.revision_id === 'string' && act.revision_id.length > 0 && typeof act.anchor_id === 'string' && act.anchor_id.length > 0;
    if (pageOk && labelOk && revOk) anchorExactMatches++;
   } else {
    fn++;
    bumpField(g.field, 'fn');
   }
  }

  actualRows.forEach((row, i) => {
   if (row.evidence_state === 'VALID') pendingValidForConfirm++;
   else flaggedForManualResolution++;
   if (!matchedActualIdx.has(i)) {
    fp++;
    bumpField(row.field, 'fp');
   }
  });
 }

 const fieldMetrics = Object.fromEntries(
  Object.entries(byField).map(([field, m]) => [
   field,
   Object.freeze({
    tp: m.tp,
    fp: m.fp,
    fn: m.fn,
    precision: m.tp + m.fp > 0 ? m.tp / (m.tp + m.fp) : null,
    recall: m.tp + m.fn > 0 ? m.tp / (m.tp + m.fn) : null
   })
  ])
 );

 const zeroFabricatedConfirmedFacts = confirmedCountsBefore == null || confirmedCountsAfter == null
  ? null
  : JSON.stringify(confirmedCountsBefore) === JSON.stringify(confirmedCountsAfter);
 return Object.freeze({
  ok: true,
  manifestSha256: manifest.manifestSha256,
  documentCount: manifest.documents.length,
  tp,
  fp,
  fn,
  precision: tp + fp > 0 ? tp / (tp + fp) : null,
  recall: tp + fn > 0 ? tp / (tp + fn) : null,
  anchorExactMatches,
  anchorTotal,
  anchorExactMatchRate: anchorTotal > 0 ? anchorExactMatches / anchorTotal : null,
  fieldMetrics,
  pendingValidForConfirm,
  flaggedForManualResolution,
  zeroFabricatedConfirmedFacts,
  wallTimeMs
 });
}

module.exports = {
 verifyManifestIntegrity,
 evaluateExtractionCorpus
};
