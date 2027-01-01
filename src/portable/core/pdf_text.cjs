"use strict";
const path = require('node:path');
const { execFile } = require('node:child_process');
const { createHash } = require('node:crypto');
const { MAX_CURRICULUM_CANDIDATES, MAX_CURRICULUM_PAGES, MAX_EVIDENCE_LINE, KINDS } = require('./curriculum_extraction.cjs');

const PDF_READER = path.join(__dirname, 'pdf_text_worker.mjs');
const PDF_READER_VERSION = 'pdfjs-serverless@2.1.2';
const PDF_READER_ARGS = Object.freeze([
 '--permission', '--allow-fs-read=' + __dirname, '--max-old-space-size=96', PDF_READER
]);
const MAX_PDF_PAGES = 80;
const MAX_PDF_TEXT = 160_000;
const CURRICULUM_WORKER_MEMORY_BYTES = 200_000_000;
const CURRICULUM_WORKER_TIMEOUT_MS = 35_000;
const PDF_RESULTS = new Set(['PDF_NO_EXTRACTABLE_TEXT', 'PDF_PASSWORD_REQUIRED', 'PDF_UNREADABLE', 'PDF_RESOURCE_LIMIT']);

function usesPdfPageTree(bytes, mediaType) {
 return mediaType === 'application/pdf' && (bytes.includes('startxref') || /\/Type\s*\/Pages?\b/.test(bytes.toString('latin1')));
}

function parsePdfTextResult(raw, expectedSha256) {
 const result = JSON.parse(raw);
 if (!result || result.inputDigest !== expectedSha256 || !Array.isArray(result.pages) || result.pages.length > MAX_PDF_PAGES ||
     !Number.isSafeInteger(result.peakRssBytes) || result.peakRssBytes <= 0 || result.dataOnly !== true) {
  throw Error('PDF_READER_OUTPUT');
 }
 const reason = result.unsupportedReason;
 if (reason !== null && !PDF_RESULTS.has(reason)) throw Error('PDF_READER_OUTPUT');
 let characters = 0;
 for (const [index, page] of result.pages.entries()) {
  if (!page || page.pageIndex !== index || !Array.isArray(page.lines) ||
      (page.printedLabel !== null && (typeof page.printedLabel !== 'string' || !page.printedLabel.trim() || page.printedLabel.length > 64))) {
   throw Error('PDF_READER_OUTPUT');
  }
  for (const line of page.lines) {
   if (typeof line !== 'string' || !line.trim() || /[\r\n]/.test(line)) throw Error('PDF_READER_OUTPUT');
   characters += line.length;
   if (characters > MAX_PDF_TEXT) throw Error('PDF_READER_OUTPUT');
  }
 }
 if ((reason === null) !== (characters > 0)) throw Error('PDF_READER_OUTPUT');
 return { pages: result.pages, imageOnly: characters === 0, unsupportedReason: reason, peakRssBytes: result.peakRssBytes };
}

function runTextWorker(args, input, { signal, timeout, maxBuffer, failureCode }) {
 return new Promise((resolve, reject) => {
  let outcome;
  const reader = execFile(process.execPath, args, {
   env: {}, timeout, signal, killSignal: 'SIGKILL', maxBuffer, windowsHide: true
  }, (error, stdout) => {
   outcome = { error, stdout };
  });
  reader.once('close', () => {
   if (outcome?.error || !outcome) {
    const failure = Error(signal?.aborted ? 'CANCELLED_BY_USER' : outcome?.error?.killed ? failureCode + '_TIMEOUT' : failureCode);
    failure.reaped = reader.pid !== undefined && (reader.exitCode !== null || reader.signalCode !== null);
    reject(failure);
    return;
   }
   resolve(outcome.stdout);
  });
  reader.stdin.on('error', () => {});
  reader.stdin.end(input);
 });
}

async function readPdfText(bytes, { signal } = {}) {
 const expectedSha256 = createHash('sha256').update(bytes).digest('hex');
 const raw = await runTextWorker(PDF_READER_ARGS, JSON.stringify({ bytesBase64: bytes.toString('base64'), expectedSha256 }), {
  signal, timeout: 5000, maxBuffer: 1024 * 1024, failureCode: 'PDF_READER_FAILED'
 });
 return parsePdfTextResult(raw, expectedSha256);
}

function parseCurriculumResult(raw, inputDigest, mediaType, memoryLimit) {
 const result = JSON.parse(raw);
 const isPdf = mediaType === 'application/pdf';
 const invalid = () => { throw Error('CURRICULUM_WORKER_OUTPUT'); };
 if (!result || result.inputDigest !== inputDigest || result.dataOnly !== true ||
     !Number.isSafeInteger(result.peakRssBytes) || result.peakRssBytes <= 0 ||
     (result.totalPages !== null && (!Number.isSafeInteger(result.totalPages) || result.totalPages < 0))) invalid();
 if (result.unsupportedReason !== null && !PDF_RESULTS.has(result.unsupportedReason) &&
     result.unsupportedReason !== 'CURRICULUM_RESOURCE_LIMIT') invalid();
 if (result.peakRssBytes > memoryLimit && result.unsupportedReason !== 'CURRICULUM_RESOURCE_LIMIT') invalid();
 if (!result.coverage) {
  if (!result.unsupportedReason || result.candidates !== undefined) invalid();
  return result;
 }
 const { pagesRead, pagesWithText, omittedCandidates, unreadableLines, oversizedPages } = result.coverage;
 if (![pagesRead, pagesWithText, omittedCandidates, unreadableLines, oversizedPages].every(number => Number.isSafeInteger(number) && number >= 0) ||
     pagesRead !== result.totalPages || pagesRead > MAX_CURRICULUM_PAGES || pagesWithText + oversizedPages > pagesRead ||
     !Array.isArray(result.candidates) || result.candidates.length > MAX_CURRICULUM_CANDIDATES ||
     (result.unsupportedReason && result.candidates.length)) invalid();
 for (const item of result.candidates) {
  const locator = item?.locator;
  const parts = locator?.continuations ?? [];
  const validExcerpt = line => typeof line === 'string' && line.length <= MAX_EVIDENCE_LINE && !/[\r\n]/.test(line);
  if (!Array.isArray(parts) || parts.length > 3 ||
      parts.some((part, index) => !validExcerpt(part?.excerpt) || !Number.isSafeInteger(part.lineIndex) ||
       part.lineIndex !== locator.lineIndex + index + 1) ||
      (locator?.headingExcerpt !== undefined && (!validExcerpt(locator.headingExcerpt) ||
       locator.headingLineIndex !== locator.lineIndex - 1))) invalid();
  if (!item || !KINDS.has(item.value?.kind) || item.field !== 'curriculum.' + item.value.kind.toLowerCase() ||
      item.evidenceState !== 'VALID' || !['SOURCE_STATED','INFERRED_FROM_HEADING'].includes(item.value.interpretation) ||
      typeof item.value.title !== 'string' || !item.value.title.trim() || item.value.title.length > 240 ||
      item.value.entityKey !== item.value.title || !Number.isSafeInteger(item.pageIndex) ||
      item.pageIndex < 0 || item.pageIndex > 2147483647 || (isPdf && item.pageIndex >= pagesRead) ||
      (item.printedLabel !== null && (typeof item.printedLabel !== 'string' || !item.printedLabel.trim() || item.printedLabel.length > 64)) ||
      item.section !== null || item.locator?.kind !== 'structured_curriculum_line' ||
      !Number.isSafeInteger(item.locator.lineIndex) || item.locator.lineIndex < 0 ||
      !validExcerpt(locator.excerpt) || ![locator.excerpt, ...parts.map(part => part.excerpt)].join(' ').includes(item.value.title)) invalid();
 }
 return result;
}

async function readStructuredCurriculum(bytes, mediaType, { signal, memoryLimit = CURRICULUM_WORKER_MEMORY_BYTES } = {}) {
 const inputDigest = createHash('sha256').update(bytes).digest('hex');
 const elapsedStart = performance.now();
 const raw = await runTextWorker([...PDF_READER_ARGS, '--curriculum', mediaType, inputDigest, String(bytes.length), String(memoryLimit)], bytes, {
  signal, timeout: CURRICULUM_WORKER_TIMEOUT_MS, maxBuffer: 6 * 1024 * 1024, failureCode: 'CURRICULUM_WORKER_FAILED'
 });
 try {
  return { ...parseCurriculumResult(raw, inputDigest, mediaType, memoryLimit), elapsedMs: Math.round(performance.now() - elapsedStart) };
 } catch (error) {
  error.reaped = true;
  throw error;
 }
}

module.exports = { MAX_PDF_PAGES, MAX_PDF_TEXT, PDF_READER_VERSION, PDF_READER_ARGS, parsePdfTextResult, readPdfText, readStructuredCurriculum, CURRICULUM_WORKER_MEMORY_BYTES, usesPdfPageTree };
