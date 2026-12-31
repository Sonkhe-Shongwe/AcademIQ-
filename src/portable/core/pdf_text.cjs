"use strict";
const path = require('node:path');
const { execFile } = require('node:child_process');
const { createHash } = require('node:crypto');

const PDF_READER = path.join(__dirname, 'pdf_text_worker.mjs');
const PDF_READER_VERSION = 'pdfjs-serverless@2.1.2';
const PDF_READER_ARGS = Object.freeze([
 '--permission', '--allow-fs-read=' + __dirname, '--max-old-space-size=96', PDF_READER
]);
const MAX_PDF_PAGES = 80;
const MAX_PDF_TEXT = 160_000;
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

function readPdfText(bytes, { signal } = {}) {
 const expectedSha256 = createHash('sha256').update(bytes).digest('hex');
 return new Promise((resolve, reject) => {
  let outcome;
  const reader = execFile(process.execPath, PDF_READER_ARGS, {
   env: {}, timeout: 5000, signal, killSignal: 'SIGKILL', maxBuffer: 1024 * 1024, windowsHide: true
  }, (error, stdout) => {
   outcome = { error, stdout };
  });
  reader.once('close', () => {
   if (outcome?.error || !outcome) {
    const failure = Error(signal?.aborted ? 'CANCELLED_BY_USER' : 'PDF_READER_FAILED');
    failure.reaped = reader.pid !== undefined && (reader.exitCode !== null || reader.signalCode !== null);
    reject(failure);
    return;
   }
   try { resolve(parsePdfTextResult(outcome.stdout, expectedSha256)); }
   catch (resultError) { reject(resultError); }
  });
  reader.stdin.on('error', () => {});
  reader.stdin.end(JSON.stringify({ bytesBase64: bytes.toString('base64'), expectedSha256 }));
 });
}

module.exports = { MAX_PDF_PAGES, MAX_PDF_TEXT, PDF_READER_VERSION, PDF_READER_ARGS, parsePdfTextResult, readPdfText, usesPdfPageTree };
