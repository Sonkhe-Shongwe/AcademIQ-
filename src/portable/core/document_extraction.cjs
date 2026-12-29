"use strict";
// P5-M02 (FX-17) trusted deterministic extraction, anchor traceability, conflict/ambiguity detection, and candidate review service.
const path = require('node:path');
const { createHash } = require('node:crypto');
const { readSourceDueTime } = require('./typed_time.cjs');
const { fileIO, MAX } = require('./file_custody.cjs');
const { CommandError } = require('./command_boundary.cjs');
const { usesPdfPageTree } = require('./pdf_text.cjs');

const fail = code => { throw new CommandError(code); };
const sha256 = v => createHash('sha256').update(v).digest('hex');
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/;
const ADAPTER_VERSION = 'portable-deterministic-v1';
const MONTHS = Object.freeze({
 january: '01', jan: '01',
 february: '02', feb: '02',
 march: '03', mar: '03',
 april: '04', apr: '04',
 may: '05',
 june: '06', jun: '06',
 july: '07', jul: '07',
 august: '08', aug: '08',
 september: '09', sep: '09', sept: '09',
 october: '10', oct: '10',
 november: '11', nov: '11',
 december: '12', dec: '12'
});

/** Extract normalized page segments and zero-based page indexes / printed labels from supported bytes. */
function extractPagesFromBytes(bytes, mediaType) {
 if (!Buffer.isBuffer(bytes)) fail('INVALID_INPUT');
 if (mediaType === 'application/pdf') {
  if (usesPdfPageTree(bytes, mediaType)) {
   return Object.freeze({ imageOnly: true, pages: Object.freeze([]), unsupportedReason: 'PDF_READER_REQUIRED' });
  }
  // Compatibility for old, unstructured extraction inputs. A structured
  // PDF is always read through the bounded page-tree reader.
  const raw = bytes.toString('latin1');
  const textMatches = [...raw.matchAll(/\(((?:[^()\\]|\\.|\([^()\\]*\))*)\)\s*Tj/g)].map(m => m[1]);
  const hasImage = /\/Subtype\s*\/Image\b/.test(raw);
  if (textMatches.length === 0 && hasImage) {
   return Object.freeze({ imageOnly: true, pages: Object.freeze([]) });
  }
  const pages = [];
  let current = { pageIndex: 0, printedLabel: null, lines: [] };
  for (const snippet of textMatches) {
   const pageHdr = /^PAGE\s+(\d+)(?:\s*\(Printed:\s*([^)]+)\))?$/i.exec(snippet.trim());
   if (pageHdr) {
    if (current.lines.length > 0) pages.push(current);
    current = {
     pageIndex: Number(pageHdr[1]),
     printedLabel: pageHdr[2] ? pageHdr[2].trim() : null,
     lines: []
    };
   } else if (snippet.trim()) {
    current.lines.push(snippet.trim());
   }
  }
  if (current.lines.length > 0 || pages.length === 0) pages.push(current);
  return Object.freeze({
   imageOnly: pages.every(p => p.lines.length === 0),
   pages: Object.freeze(pages.map(p => Object.freeze({ ...p, lines: Object.freeze(p.lines) })))
  });
 }

 const text = bytes.toString('utf8');
 const rawLines = text.split(/\r?\n/);
 const pages = [];
 let current = { pageIndex: 0, printedLabel: null, lines: [] };
 for (const line of rawLines) {
  const hdr = /^---\s*PAGE\s+(\d+)(?:\s*\(Printed:\s*([^)]+)\))?\s*---$/i.exec(line.trim());
  if (hdr) {
   if (current.lines.length > 0 || pages.length > 0) pages.push(current);
   current = {
    pageIndex: Number(hdr[1]),
    printedLabel: hdr[2] ? hdr[2].trim() : null,
    lines: []
   };
   continue;
  }
  const inlineLabel = /^Printed Page:\s*(\S.+)$/i.exec(line.trim());
  if (inlineLabel && current.lines.length === 0 && current.printedLabel === null) {
   current.printedLabel = inlineLabel[1].trim();
   continue;
  }
  current.lines.push(line);
 }
 pages.push(current);
 return Object.freeze({
  imageOnly: false,
  pages: Object.freeze(pages.map(p => Object.freeze({ ...p, lines: Object.freeze(p.lines) })))
 });
}

function parseWeightToken(rawToken, entityKey, anchor) {
 const tok = rawToken.trim();
 if (!tok || /^(TBA|UNKNOWN|MISSING|N\/A|-)$/i.test(tok)) {
  return {
   field: 'assessment.weight_bp',
   entityKey,
   value: { entityKey, kind: 'UNKNOWN', original: tok || 'OMITTED' },
   evidenceState: 'MISSING',
   ...anchor
  };
 }
 const pct = /^(\d{1,3}(?:\.\d{1,2})?)\s*(?:%|percent)$/i.exec(tok);
 if (pct) {
  const bp = Math.round(Number(pct[1]) * 100);
  if (bp >= 0 && bp <= 10000) {
   return {
    field: 'assessment.weight_bp',
    entityKey,
    value: { entityKey, weightBp: bp, original: tok },
    evidenceState: 'VALID',
    ...anchor
   };
  }
 }
 return {
  field: 'assessment.weight_bp',
  entityKey,
  value: { entityKey, kind: 'AMBIGUOUS', original: tok },
  evidenceState: 'AMBIGUOUS',
  ...anchor
 };
}

function parseDueToken(rawToken, entityKey, anchor) {
 const tok = rawToken.trim();
 if (!tok || /^(TBA|UNKNOWN|MISSING|N\/A|-)$/i.test(tok)) {
  return {
   field: 'assessment.due_date',
   entityKey,
   value: { entityKey, kind: 'UNKNOWN', original: tok || 'OMITTED' },
   evidenceState: 'MISSING',
   ...anchor
  };
 }
 const sourceDate = (date, time = '', zone = '', original = tok) => {
  const { value, state } = readSourceDueTime(date, time, zone, original);
  return { field: 'assessment.due_date', entityKey, value: { entityKey, ...value }, evidenceState: state, ...anchor };
 };
 // Zoned instant: YYYY-MM-DD HH:MM ZoneOrOffset
 const timed = /^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2})(?:\s+([A-Za-z][A-Za-z0-9_+\-/]*|[+-]\d{2}:\d{2}))?$/.exec(tok);
 if (timed) return sourceDate(timed[1], timed[2], timed[3]);
 // Date only: YYYY-MM-DD
 const isoDate = /^(\d{4}-\d{2}-\d{2})$/.exec(tok);
 if (isoDate) return sourceDate(isoDate[1]);
 // Narrative date: e.g. "18 May 2099"
 const narr = /\b(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\b/.exec(tok);
 if (narr && Object.hasOwn(MONTHS, narr[2].toLowerCase())) {
  const day = narr[1].padStart(2, '0');
  const iso = `${narr[3]}-${MONTHS[narr[2].toLowerCase()]}-${day}`;
  return sourceDate(iso, '', '', narr[0]);
 }
 // Ambiguous/relative text
 return {
  field: 'assessment.due_date',
  entityKey,
  value: { entityKey, kind: 'AMBIGUOUS', original: tok },
  evidenceState: 'AMBIGUOUS',
  ...anchor
 };
}

function tableCells(line) {
 if (!line.startsWith('|') || !line.endsWith('|')) return null;
 return line.slice(1, -1).split(/(?<!\\)\|/).map(cell => cell.trim());
}

function assessmentColumns(cells) {
 const columns = [
  cells.findIndex(cell => /^assessment$/i.test(cell)),
  cells.findIndex(cell => /^weight(?:ing)?(?:\s*\(%\))?$/i.test(cell)),
  cells.findIndex(cell => /^(?:due(?: date)?|deadline)$/i.test(cell))
 ];
 return columns.includes(-1) ? null : columns;
}

function normalizedComparableValue(field, val) {
 if (field === 'assessment.weight_bp' && Number.isInteger(val.weightBp)) return String(val.weightBp);
 if (field === 'assessment.due_date') {
  if (val.kind === 'DATE_ONLY') return `DATE_ONLY:${val.date}`;
  if (val.kind === 'INSTANT') return `INSTANT:${val.utcMs}`;
 }
 return null;
}

/** Deterministically extract source-anchored candidate facts without fabricating or overwriting confirmed data. */
function extractSupportedDocument(bytes, mediaType, { priorFacts = [] } = {}) {
 return extractFromDocument(extractPagesFromBytes(bytes, mediaType), { priorFacts });
}

function unsupportedTextCandidate(doc) {
 const reason = doc.unsupportedReason ?? 'IMAGE_ONLY_PDF';
 const title = {
  PDF_NO_EXTRACTABLE_TEXT: 'No readable text found in this PDF. Use a text-based copy or enter the facts manually.',
  PDF_PASSWORD_REQUIRED: 'This PDF requires a password. Use an unlocked copy or enter the facts manually.',
  PDF_UNREADABLE: 'This PDF could not be read. Use another copy or enter the facts manually.',
  PDF_RESOURCE_LIMIT: 'This PDF exceeds extraction limits. Use a shorter extract or enter the facts manually.'
 }[reason];
 return Object.freeze({
  field: 'document.text_layer',
  entityKey: 'document',
  value: { entityKey: 'document', kind: 'UNSUPPORTED', reason, ...(title ? { title } : {}) },
  evidenceState: 'UNSUPPORTED',
  pageIndex: doc.unsupportedReason ? null : 0,
  printedLabel: null,
  section: null,
  locator: { kind: 'document', reason }
 });
}

function extractFromDocument(doc, { priorFacts = [] } = {}) {
 if (doc.imageOnly) {
  return Object.freeze({
   jobState: 'PARTIAL',
   candidates: Object.freeze([unsupportedTextCandidate(doc)])
  });
 }

 const rawCandidates = [];
 let section = null;

 for (const page of doc.pages) {
  let columns = [0, 1, 2]; // Existing headerless assessment rows.
  for (let lineIdx = 0; lineIdx < page.lines.length; lineIdx++) {
   const trimmed = page.lines[lineIdx].trim();
   const cells = tableCells(trimmed);
   if (!cells) columns = [0, 1, 2];
   if (!trimmed) continue;

   const secMatch = /^#{1,3}\s+(.+)$/.exec(trimmed);
   if (secMatch) {
    section = secMatch[1].trim();
    continue;
   }

   // Markdown table row: | Assessment | Weight | Due |
   if (cells) {
    if (cells.every(cell => /^:?-{3,}:?$/.test(cell))) continue;
    const header = assessmentColumns(cells);
    const next = tableCells(page.lines[lineIdx + 1]?.trim() ?? '');
    if (header || next?.every(cell => /^:?-{3,}:?$/.test(cell))) {
     columns = header;
     continue;
    }
    if (columns && cells.length > Math.max(...columns)) {
     const [entity, weight, due] = columns.map(index => cells[index]);
     if (!entity || /^assessment$/i.test(entity)) continue;
     const entityKey = entity.replaceAll('\\|', '|');
     rawCandidates.push(
      parseWeightToken(weight, entityKey, {
       pageIndex: page.pageIndex,
       printedLabel: page.printedLabel,
       section,
       locator: { kind: 'table_row', row: lineIdx, column: 'weight', raw: weight || trimmed }
      }),
      parseDueToken(due, entityKey, {
       pageIndex: page.pageIndex,
       printedLabel: page.printedLabel,
       section,
       locator: { kind: 'table_row', row: lineIdx, column: 'due', raw: due || trimmed }
      })
     );
    }
    continue;
   }

   // Pipe-delimited structured item: "Exam 1 | Weight: 50% | Due: 2099-06-02 14:00 Africa/Johannesburg"
   if (trimmed.includes('|')) {
    const parts = trimmed.split('|').map(p => p.trim());
    const entityKey = parts[0];
    if (entityKey) {
     for (const part of parts.slice(1)) {
      const wMatch = /^Weight:\s*(.+)$/i.exec(part);
      if (wMatch) {
       rawCandidates.push(
        parseWeightToken(wMatch[1], entityKey, {
         pageIndex: page.pageIndex,
         printedLabel: page.printedLabel,
         section,
         locator: { kind: 'line_field', line: lineIdx, field: 'Weight', raw: part }
        })
       );
      }
      const dMatch = /^Due:\s*(.+)$/i.exec(part);
      if (dMatch) {
       rawCandidates.push(
        parseDueToken(dMatch[1], entityKey, {
         pageIndex: page.pageIndex,
         printedLabel: page.printedLabel,
         section,
         locator: { kind: 'line_field', line: lineIdx, field: 'Due', raw: part }
        })
       );
      }
     }
    }
    continue;
   }

   // Keep the assessment title separate from an inline weight statement.
   const narrDue = /^([A-Za-z0-9][A-Za-z0-9 _-]{1,64}?)\s+(?:counts?\s+for\s+(\d{1,3}(?:\.\d{1,2})?\s*(?:%|percent))\s+and\s+)?(?:is\s+)?due(?:\s+on)?\s+(.+?)\.?$/i.exec(trimmed);
   if (narrDue) {
    const entityKey = narrDue[1].trim();
    if (/\bcounts?\s+for\b|\band$/i.test(entityKey)) continue;
    const anchor = {
     pageIndex: page.pageIndex,
     printedLabel: page.printedLabel,
     section,
     locator: { kind: 'narrative', line: lineIdx, raw: trimmed }
    };
    if (narrDue[2]) rawCandidates.push(parseWeightToken(narrDue[2], entityKey, anchor));
    rawCandidates.push(parseDueToken(narrDue[3], entityKey, anchor));
   }
  }
 }

 // Detect intra-document and cross-revision contradictions cleanly without silently overwriting values.
 const priorByKey = new Map();
 for (const pf of priorFacts) {
  let parsed;
  try { parsed = JSON.parse(pf.value_json); } catch { continue; }
  const key = `${parsed.entityKey}::${pf.field}`;
  const cmp = normalizedComparableValue(pf.field, parsed);
  if (cmp !== null) priorByKey.set(key, { comparable: cmp, value: parsed, revisionId: pf.revision_id });
 }

 const seenWithinDoc = new Map();
 for (const cand of rawCandidates) {
  const key = `${cand.entityKey}::${cand.field}`;
  const cmp = cand.evidenceState === 'VALID' ? normalizedComparableValue(cand.field, cand.value) : null;
  if (cmp === null) continue;
  const list = seenWithinDoc.get(key) ?? [];
  list.push({ cand, cmp });
  seenWithinDoc.set(key, list);
 }

 const finalized = [];
 for (const cand of rawCandidates) {
  const key = `${cand.entityKey}::${cand.field}`;
  const cmp = cand.evidenceState === 'VALID' ? normalizedComparableValue(cand.field, cand.value) : null;
  if (cmp !== null) {
   const intraValues = new Set((seenWithinDoc.get(key) ?? []).map(x => x.cmp));
   const prior = priorByKey.get(key);
   if (intraValues.size > 1) {
    finalized.push({
     ...cand,
     evidenceState: 'CONFLICTING',
     value: { ...cand.value, conflictScope: 'INTRA_DOCUMENT', observedValues: [...intraValues] }
    });
    continue;
   }
   if (prior && prior.comparable !== cmp) {
    finalized.push({
     ...cand,
     evidenceState: 'CONFLICTING',
     value: {
      ...cand.value,
      conflictScope: 'PRIOR_REVISION',
      priorRevisionId: prior.revisionId,
      priorComparable: prior.comparable,
      proposedComparable: cmp
     }
    });
    continue;
   }
  }
  finalized.push(cand);
 }

 return Object.freeze({
  jobState: 'SUCCEEDED',
  candidates: Object.freeze(finalized.map(c => Object.freeze(c)))
 });
}

function normalizeVersions(expectedVersions) {
 if (!expectedVersions || typeof expectedVersions !== 'object' || Array.isArray(expectedVersions)) fail('INVALID_INPUT');
 const entries = Object.entries(expectedVersions).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
 if (entries.length > 105 || entries.some(([k, v]) => !ID_RE.test(k) || !Number.isInteger(v) || v < 1 || v > 2147483647)) fail('INVALID_INPUT');
 return entries;
}

/** Open trusted P5-M02 extraction and candidate review service. */
function openExtractionService(store, custodyRoot, workspaceId) {
 if (!store || typeof store.transaction !== 'function' || !ID_RE.test(workspaceId)) fail('INVALID_INPUT');

 function startExtraction(input) {
  if (
   !input ||
   typeof input !== 'object' ||
   Array.isArray(input) ||
   Object.keys(input).sort().join(',') !== 'commandId,expectedVersions,moduleId,sourceRevisionId'
  ) {
   fail('INVALID_INPUT');
  }
  if (!ID_RE.test(input.commandId) || !ID_RE.test(input.moduleId) || !ID_RE.test(input.sourceRevisionId)) {
   fail('INVALID_INPUT');
  }
  const versions = normalizeVersions(input.expectedVersions);
  const expectedMap = Object.fromEntries(versions);
  const payload = { moduleId: input.moduleId, sourceRevisionId: input.sourceRevisionId };
  const cmdDigest = sha256(JSON.stringify({ commandId: input.commandId, operation: 'StartExtraction', expectedVersions: expectedMap, payload }));

  const targetMeta = store.transaction(workspaceId, tx => {
   const prior = tx.readReceipt(input.commandId);
   if (prior) {
    if (prior.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return { replay: prior.result };
   }
   const info = tx.academic.extractionTarget(input.moduleId, input.sourceRevisionId);
   if (JSON.stringify(info.affected.slice().sort()) !== JSON.stringify(versions.map(x => x[0]))) fail('STALE_VERSION');
   for (const [k, v] of versions) if (tx.getVersion(k) !== v) fail('STALE_VERSION');
   const priorFacts = info.rev.previous_id
    ? tx.academic.priorRevisionValidCandidates(info.rev.source_id, input.moduleId, info.rev.previous_id)
    : [];
   const attempt = tx.academic.listExtractionJobs(input.moduleId, '', 100).filter(j => j.revision_id === info.rev.id).length + 1;
   return { replay: null, rev: info.rev, priorFacts, attempt };
  });
  if (targetMeta.replay) return targetMeta.replay;

  const blobFile = path.join(custodyRoot, workspaceId, 'blobs', targetMeta.rev.storage_key + '.blob');
  let bytes;
  try {
   bytes = fileIO.read(blobFile, MAX);
  } catch {
   fail('CONFLICT');
  }
  const actualDigest = sha256(bytes);
  if (bytes.length !== targetMeta.rev.byte_length || actualDigest !== targetMeta.rev.sha256) fail('CONFLICT');

  const extracted = extractSupportedDocument(bytes, targetMeta.rev.media_type, { priorFacts: targetMeta.priorFacts });
  return store.transaction(workspaceId, tx => {
   const existing = tx.readReceipt(input.commandId);
   if (existing) {
    if (existing.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return existing.result;
   }
   const info = tx.academic.extractionTarget(input.moduleId, input.sourceRevisionId);
   if (JSON.stringify(info.affected.slice().sort()) !== JSON.stringify(versions.map(x => x[0]))) fail('STALE_VERSION');
   for (const [k, v] of versions) if (tx.getVersion(k) !== v) fail('STALE_VERSION');
   const res = tx.academic.recordExtraction(
    { commandId: input.commandId, operation: 'StartExtraction', expectedVersions: expectedMap, payload },
    {
     state: extracted.jobState,
     inputDigest: actualDigest,
     limits: { maxBytes: MAX },
     adapterVersion: ADAPTER_VERSION,
     attempt: targetMeta.attempt
    },
    extracted.candidates
   );
   tx.writeReceipt(input.commandId, { operation: 'StartExtraction', digest: cmdDigest, result: res });
   return res;
  });
 }

 function reviewCandidate(input) {
  if (
   !input ||
   typeof input !== 'object' ||
   Array.isArray(input) ||
   Object.keys(input).sort().join(',') !== 'candidateId,commandId,decision,expectedVersions,rationale'
  ) {
   fail('INVALID_INPUT');
  }
  if (!ID_RE.test(input.commandId) || !ID_RE.test(input.candidateId)) fail('INVALID_INPUT');
  const versions = normalizeVersions(input.expectedVersions);
  const expectedMap = Object.fromEntries(versions);
  const payload = { candidateId: input.candidateId, decision: input.decision, rationale: input.rationale };
  const cmdDigest = sha256(JSON.stringify({ commandId: input.commandId, operation: 'ReviewCandidate', expectedVersions: expectedMap, payload }));

  return store.transaction(workspaceId, tx => {
   const prior = tx.readReceipt(input.commandId);
   if (prior) {
    if (prior.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return prior.result;
   }
   const affected = tx.academic.candidateAffected(input.candidateId);
   if (JSON.stringify(affected.slice().sort()) !== JSON.stringify(versions.map(x => x[0]))) fail('STALE_VERSION');
   for (const [k, v] of versions) if (tx.getVersion(k) !== v) fail('STALE_VERSION');
   const res = tx.academic.reviewCandidate({ commandId: input.commandId, operation: 'ReviewCandidate', expectedVersions: expectedMap, payload });
   tx.writeReceipt(input.commandId, { operation: 'ReviewCandidate', digest: cmdDigest, result: res });
   return res;
  });
 }

 function reopenCandidate(input) {
  if (
   !input ||
   typeof input !== 'object' ||
   Array.isArray(input) ||
   Object.keys(input).sort().join(',') !== 'candidateId,commandId,expectedVersions'
  ) {
   fail('INVALID_INPUT');
  }
  if (!ID_RE.test(input.commandId) || !ID_RE.test(input.candidateId)) fail('INVALID_INPUT');
  const versions = normalizeVersions(input.expectedVersions);
  const expectedMap = Object.fromEntries(versions);
  const payload = { candidateId: input.candidateId };
  const cmdDigest = sha256(JSON.stringify({ commandId: input.commandId, operation: 'ReopenCandidate', expectedVersions: expectedMap, payload }));

  return store.transaction(workspaceId, tx => {
   const prior = tx.readReceipt(input.commandId);
   if (prior) {
    if (prior.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return prior.result;
   }
   const affected = tx.academic.candidateAffected(input.candidateId);
   if (JSON.stringify(affected.slice().sort()) !== JSON.stringify(versions.map(x => x[0]))) fail('STALE_VERSION');
   for (const [k, v] of versions) if (tx.getVersion(k) !== v) fail('STALE_VERSION');
   const res = tx.academic.reopenCandidate({ commandId: input.commandId, operation: 'ReopenCandidate', expectedVersions: expectedMap, payload });
   tx.writeReceipt(input.commandId, { operation: 'ReopenCandidate', digest: cmdDigest, result: res });
   return res;
  });
 }

 const listJobs = moduleId => store.transaction(workspaceId, tx => tx.academic.listExtractionJobs(moduleId));
 const listCandidates = moduleId => store.transaction(workspaceId, tx => tx.academic.candidatesWithAnchors(moduleId));

 return Object.freeze({
  startExtraction,
  reviewCandidate,
  reopenCandidate,
  listJobs,
  listCandidates
 });
}

module.exports = {
 ADAPTER_VERSION,
 extractPagesFromBytes,
 extractSupportedDocument,
 extractFromDocument,
 assessmentColumns,
 unsupportedTextCandidate,
 openExtractionService
};
