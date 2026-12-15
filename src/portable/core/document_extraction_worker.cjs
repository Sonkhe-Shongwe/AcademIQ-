"use strict";
// P5-M04 (FX-18) isolated bounded child document worker.
// Zero database handles, zero custodyRoot paths, zero network access: operates strictly on stdin bytes.
const { createHash } = require('node:crypto');
const { extractPagesFromBytes, extractSupportedDocument } = require('./document_extraction.cjs');

const MAX_STDIN_BYTES = 16 * 1024 * 1024;
const sha256 = v => createHash('sha256').update(v).digest('hex');

async function main() {
 const chunks = [];
 let total = 0;
 for await (const chunk of process.stdin) {
  total += chunk.length;
  if (total > MAX_STDIN_BYTES) {
   process.exitCode = 2;
   return;
  }
  chunks.push(chunk);
 }
 const raw = Buffer.concat(chunks).toString('utf8');
 const req = JSON.parse(raw);
 if (!req || typeof req !== 'object' || typeof req.bytesBase64 !== 'string' || typeof req.mediaType !== 'string') {
  process.exitCode = 2;
  return;
 }
 const bytes = Buffer.from(req.bytesBase64, 'base64');
 const actualDigest = sha256(bytes);
 if (actualDigest !== req.expectedSha256) {
  process.exitCode = 3;
  return;
 }
 const pages = extractPagesFromBytes(bytes, req.mediaType);
 const extracted = extractSupportedDocument(bytes, req.mediaType, {
  priorFacts: Array.isArray(req.priorFacts) ? req.priorFacts : []
 });
 const out = {
  jobToken: req.jobToken,
  moduleId: req.moduleId,
  sourceId: req.sourceId,
  revisionId: req.revisionId,
  inputDigest: actualDigest,
  pageCount: pages.pages.length,
  jobState: extracted.jobState,
  candidates: extracted.candidates
 };
 process.stdout.write(JSON.stringify(out), 'utf8');
}

main().catch(() => {
 process.exitCode = 1;
});
