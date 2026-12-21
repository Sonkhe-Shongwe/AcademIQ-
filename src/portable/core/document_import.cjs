"use strict";
// P5-M01 (FX-16) trusted portable private document import, validation/quarantine, blob dedup, and scoped anchor custody.
const path = require('node:path');
const { createHash } = require('node:crypto');
const { openCustody, MAX, fileIO } = require('./file_custody.cjs');
const { CommandError } = require('./command_boundary.cjs');

const fail = code => { throw new CommandError(code); };
const sha256 = v => createHash('sha256').update(v).digest('hex');
const HANDLE_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/;
const DIGEST_RE = /^[a-f0-9]{64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SUPPORTED_MEDIA = new Set(['application/pdf', 'text/plain', 'text/markdown']);

function assertSafeHandle(handle) {
 if (
  typeof handle !== 'string' ||
  handle.includes('/') ||
  handle.includes('\\') ||
  handle.includes('..') ||
  handle.includes(':') ||
  handle.includes('\0') ||
  !HANDLE_RE.test(handle)
 ) {
  fail('INVALID_INPUT');
 }
}

function isExecutableHeader(buf) {
 if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) return true; // MZ PE/DOS
 if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) return true; // ELF
 if (buf.length >= 2 && buf[0] === 0x23 && buf[1] === 0x21) return true; // #! script shebang
 return false;
}

/** Validate document byte payloads against supported academic source formats. */
function validateDocumentBytes(bytes, mediaType) {
 if (!Buffer.isBuffer(bytes)) return Object.freeze({ ok: false, reason: 'INVALID_BUFFER' });
 if (bytes.length === 0) return Object.freeze({ ok: false, reason: 'EMPTY_DOCUMENT' });
 if (bytes.length > MAX) return Object.freeze({ ok: false, reason: 'SIZE_LIMIT' });
 if (typeof mediaType !== 'string' || !SUPPORTED_MEDIA.has(mediaType)) {
  return Object.freeze({ ok: false, reason: 'UNSUPPORTED_MEDIA_TYPE' });
 }
 if (isExecutableHeader(bytes)) return Object.freeze({ ok: false, reason: 'EXECUTABLE_REJECTED' });
 if (mediaType === 'application/pdf') {
  const head = bytes.subarray(0, Math.min(bytes.length, 16)).toString('latin1');
  if (!/^%PDF-[12]\.\d/.test(head)) return Object.freeze({ ok: false, reason: 'MALFORMED_PDF' });
  const tailStart = Math.max(0, bytes.length - 1024);
  const tail = bytes.subarray(tailStart).toString('latin1');
  if (!tail.includes('%%EOF')) return Object.freeze({ ok: false, reason: 'MALFORMED_PDF' });
  return Object.freeze({ ok: true, reason: null });
 }
 if (bytes.includes(0)) return Object.freeze({ ok: false, reason: 'MALFORMED_TEXT' });
 try {
  const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (!decoded.trim()) return Object.freeze({ ok: false, reason: 'EMPTY_DOCUMENT' });
 } catch {
  return Object.freeze({ ok: false, reason: 'MALFORMED_TEXT' });
 }
 return Object.freeze({ ok: true, reason: null });
}

/** In-memory registry mapping opaque file-selection handles to buffered uploads without filesystem path exposure. */
function createSelectionRegistry() {
 const items = new Map();
 return Object.freeze({
  register(handle, bytes, mediaType) {
   assertSafeHandle(handle);
   if (!Buffer.isBuffer(bytes) || typeof mediaType !== 'string' || !mediaType.trim() || mediaType.length > 128) {
    fail('INVALID_INPUT');
   }
   if (items.has(handle)) fail('CONFLICT');
   items.set(handle, Object.freeze({ bytes: Buffer.from(bytes), mediaType }));
   return handle;
  },
  resolve(handle) {
   assertSafeHandle(handle);
   const entry = items.get(handle);
   if (!entry) fail('PERMISSION_DENIED');
   return entry;
  },
  release(handle) {
   assertSafeHandle(handle);
   items.delete(handle);
  }
 });
}

function normalizeVersions(expectedVersions) {
 if (!expectedVersions || typeof expectedVersions !== 'object' || Array.isArray(expectedVersions)) {
  fail('INVALID_INPUT');
 }
 const entries = Object.entries(expectedVersions).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
 if (entries.length > 105 || entries.some(([k, v]) => !HANDLE_RE.test(k) || !Number.isInteger(v) || v < 1 || v > 2147483647)) {
  fail('INVALID_INPUT');
 }
 return entries;
}

function checkExpectedVersions(tx, expectedList) {
 for (const [k, v] of expectedList) {
  if (tx.getVersion(k) !== v) fail('STALE_VERSION');
 }
}

/** Open trusted P5-M01 private staged document importer and scoped anchor custody port. */
function openDocumentImporter(store, custodyRoot, workspaceId, selectionRegistry) {
 if (!store || typeof store.transaction !== 'function' || !HANDLE_RE.test(workspaceId) || !selectionRegistry || typeof selectionRegistry.resolve !== 'function') {
  fail('INVALID_INPUT');
 }
 const custody = openCustody(store, custodyRoot, workspaceId);

 function importDocument(input) {
  if (
   !input ||
   typeof input !== 'object' ||
   Array.isArray(input) ||
   Object.keys(input).sort().join(',') !== 'commandId,effectiveDate,expectedContentDigest,expectedVersions,fileSelectionHandle,moduleId,sourceId'
  ) {
   fail('INVALID_INPUT');
  }
  if (!HANDLE_RE.test(input.commandId) || !HANDLE_RE.test(input.sourceId) || !HANDLE_RE.test(input.moduleId)) {
   fail('INVALID_INPUT');
  }
  assertSafeHandle(input.fileSelectionHandle);
  if (input.expectedContentDigest !== null && (typeof input.expectedContentDigest !== 'string' || !DIGEST_RE.test(input.expectedContentDigest))) {
   fail('INVALID_INPUT');
  }
  if (input.effectiveDate !== null && (typeof input.effectiveDate !== 'string' || !DATE_RE.test(input.effectiveDate))) {
   fail('INVALID_INPUT');
  }
  const versions = normalizeVersions(input.expectedVersions);
  const expectedMap = Object.fromEntries(versions);
  const cmdPayload = {
   sourceId: input.sourceId,
   moduleId: input.moduleId,
   fileSelectionHandle: input.fileSelectionHandle,
   expectedContentDigest: input.expectedContentDigest,
   effectiveDate: input.effectiveDate
  };
  const cmdDigest = sha256(JSON.stringify({ commandId: input.commandId, operation: 'ImportDocument', expectedVersions: expectedMap, payload: cmdPayload }));

  // Check historical idempotency, association scope, and version match before resolving handle/custody.
  const prior = store.transaction(workspaceId, tx => {
   const receipt = tx.readReceipt(input.commandId);
   if (receipt) {
    if (receipt.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return receipt.result;
   }
   const affected = tx.academic.revisionAffected(input.sourceId, input.moduleId);
   if (JSON.stringify(affected.slice().sort()) !== JSON.stringify(versions.map(x => x[0]))) {
    fail('STALE_VERSION');
   }
   checkExpectedVersions(tx, versions);
   return null;
  });
  if (prior) return prior;

  const { bytes, mediaType } = selectionRegistry.resolve(input.fileSelectionHandle);
  if (bytes.length === 0) fail('INVALID_INPUT');
  if (bytes.length > MAX) fail('RESOURCE_LIMIT');

  const actualDigest = sha256(bytes);
  let rejectionReason = null;
  if (input.expectedContentDigest !== null && input.expectedContentDigest !== actualDigest) {
   rejectionReason = 'DIGEST_MISMATCH';
  } else {
   const checked = validateDocumentBytes(bytes, mediaType);
   if (!checked.ok) rejectionReason = checked.reason;
  }

  if (rejectionReason) {
   return store.transaction(workspaceId, tx => {
    const existingReceipt = tx.readReceipt(input.commandId);
    if (existingReceipt) {
     if (existingReceipt.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
     return existingReceipt.result;
    }
    const affected = tx.academic.revisionAffected(input.sourceId, input.moduleId);
    if (JSON.stringify(affected.slice().sort()) !== JSON.stringify(versions.map(x => x[0]))) fail('STALE_VERSION');
    checkExpectedVersions(tx, versions);
    const result = tx.academic.quarantineBlob(
     { commandId: input.commandId, operation: 'ImportDocument', expectedVersions: expectedMap, payload: cmdPayload },
     { sha256: actualDigest, byteLength: bytes.length, mediaType, reason: rejectionReason }
    );
    tx.writeReceipt(input.commandId, { operation: 'ImportDocument', digest: cmdDigest, result });
    return result;
   });
  }

  // Reject re-import if this digest was already quarantined before staging/promotion.
  const existingState = store.transaction(workspaceId, tx => {
   const inv = tx.academic.blobInventory();
   const b = inv.blobs.find(row => row.sha256 === actualDigest);
   return b ? b.state : null;
  });
  if (existingState && existingState !== 'AVAILABLE') fail('CONFLICT');

  const custodyId = 'imp-' + sha256(`${workspaceId}:${input.commandId}`).slice(0, 32);
  custody.prepare(custodyId, bytes, actualDigest);
  const observed = custody.reconcile(custodyId);
  if (observed.state !== 'RECONCILED') fail('CONFLICT');

  const blobFile = path.join(custodyRoot, workspaceId, 'blobs', observed.storageKey + '.blob');
  const diskBytes = fileIO.read(blobFile, MAX);
  if (diskBytes.length !== bytes.length || sha256(diskBytes) !== actualDigest) fail('FILE_INTEGRITY');

  const regPayload = { sourceId: input.sourceId, moduleId: input.moduleId, custodyId, effectiveDate: input.effectiveDate };
  return store.transaction(workspaceId, tx => {
   const existingReceipt = tx.readReceipt(input.commandId);
   if (existingReceipt) {
    if (existingReceipt.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return existingReceipt.result;
   }
   const affected = tx.academic.revisionAffected(input.sourceId, input.moduleId);
   if (JSON.stringify(affected.slice().sort()) !== JSON.stringify(versions.map(x => x[0]))) fail('STALE_VERSION');
   checkExpectedVersions(tx, versions);
   const reg = tx.academic.registerRevision(
    { commandId: input.commandId, operation: 'RegisterScopedRevision', expectedVersions: expectedMap, payload: regPayload },
    observed,
    mediaType
   );
   const revRow = tx.academic.revisionsForSource(input.sourceId, input.moduleId, '', 100).find(r => r.id === reg.revisionId);
   const result = Object.freeze({
    status: 'IMPORTED',
    blobId: reg.blobId,
    revisionId: reg.revisionId,
    previousId: revRow?.previous_id ?? null,
    mediaType,
    sha256: actualDigest,
    reused: reg.reused
   });
   tx.writeReceipt(input.commandId, { operation: 'ImportDocument', digest: cmdDigest, result });
   return result;
  });
 }

 function registerAnchor(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('INVALID_INPUT');
  if (!HANDLE_RE.test(input.commandId) || !HANDLE_RE.test(input.moduleId) || !HANDLE_RE.test(input.sourceId) || !HANDLE_RE.test(input.revisionId)) {
   fail('INVALID_INPUT');
  }
  const versions = normalizeVersions(input.expectedVersions);
  const expectedMap = Object.fromEntries(versions);
  const payload = {
   moduleId: input.moduleId,
   sourceId: input.sourceId,
   revisionId: input.revisionId,
   pageIndex: input.pageIndex ?? null,
   printedLabel: input.printedLabel ?? null,
   section: input.section ?? null,
   locator: input.locator ?? {}
  };
  const cmdDigest = sha256(JSON.stringify({ commandId: input.commandId, operation: 'RegisterSourceAnchor', expectedVersions: expectedMap, payload }));

  return store.transaction(workspaceId, tx => {
   const prior = tx.readReceipt(input.commandId);
   if (prior) {
    if (prior.digest !== cmdDigest) fail('IDEMPOTENCY_MISMATCH');
    return prior.result;
   }
   const affected = tx.academic.revisionAffected(input.sourceId, input.moduleId);
   if (JSON.stringify(affected.slice().sort()) !== JSON.stringify(versions.map(x => x[0]))) fail('STALE_VERSION');
   checkExpectedVersions(tx, versions);
   const inv = tx.academic.blobInventory();
   const rev = inv.revisions.find(r => r.id === input.revisionId && r.source_id === input.sourceId && r.module_id === input.moduleId);
   if (!rev) fail('PERMISSION_DENIED');
   const blob = inv.blobs.find(b => b.id === rev.blob_id);
   if (!blob || blob.state !== 'AVAILABLE') fail('CONFLICT');
   const blobFile = path.join(custodyRoot, workspaceId, 'blobs', blob.storage_key + '.blob');
   let diskBytes;
   try {
    diskBytes = fileIO.read(blobFile, MAX);
   } catch {
    fail('CONFLICT');
   }
   if (diskBytes.length !== blob.byte_length || sha256(diskBytes) !== blob.sha256) fail('CONFLICT');

   const result = tx.academic.registerAnchor({
    commandId: input.commandId,
    operation: 'RegisterSourceAnchor',
    expectedVersions: expectedMap,
    payload
   });
   tx.writeReceipt(input.commandId, { operation: 'RegisterSourceAnchor', digest: cmdDigest, result });
   return result;
  });
 }

 function anchorsForRevision(sourceId, moduleId, revisionId, after = '', limit = 50) {
  return store.transaction(workspaceId, tx => tx.academic.anchorsForRevision(sourceId, moduleId, revisionId, after, limit));
 }

 function verifyNoDanglingReferences() {
  const inv = store.transaction(workspaceId, tx => tx.academic.blobInventory());
  const issues = [];
  const blobMap = new Map(inv.blobs.map(b => [b.id, b]));
  for (const b of inv.blobs) {
   if (b.state === 'AVAILABLE') {
    const p = path.join(custodyRoot, workspaceId, 'blobs', b.storage_key + '.blob');
    try {
     const raw = fileIO.read(p, MAX);
     if (raw.length !== b.byte_length || sha256(raw) !== b.sha256) {
      issues.push({ kind: 'CORRUPT_BLOB', blobId: b.id });
     }
    } catch {
     issues.push({ kind: 'MISSING_BLOB', blobId: b.id });
    }
   }
  }
  for (const r of inv.revisions) {
   const b = blobMap.get(r.blob_id);
   if (!b || b.state !== 'AVAILABLE') {
    issues.push({ kind: 'REVISION_NON_AVAILABLE_BLOB', revisionId: r.id, blobId: r.blob_id });
   }
  }
  return Object.freeze({
   ok: issues.length === 0,
   issues: Object.freeze(issues),
   availableBlobs: inv.blobs.filter(b => b.state === 'AVAILABLE').length,
   quarantinedBlobs: inv.blobs.filter(b => b.state === 'QUARANTINED').length,
   revisions: inv.revisions.length,
   anchorCount: inv.anchorCount,
   evidenceLinkCount: inv.evidenceLinkCount
  });
 }

 return Object.freeze({
  importDocument,
  registerAnchor,
  anchorsForRevision,
  verifyNoDanglingReferences
 });
}

module.exports = {
 validateDocumentBytes,
 createSelectionRegistry,
 openDocumentImporter
};
