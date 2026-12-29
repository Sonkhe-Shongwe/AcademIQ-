import { createHash } from 'node:crypto';
import pdfText from './pdf_text.cjs';
import extraction from './document_extraction.cjs';

const { MAX_PDF_PAGES, MAX_PDF_TEXT } = pdfText;
const MAX_INPUT = 12 * 1024 * 1024;
const MAX_TEXT_ITEMS = 24_000;

function groupRows(items) {
 const rows = [];
 for (const item of items.sort((a, b) => b.y - a.y || a.x - b.x)) {
  const last = rows.at(-1);
  if (last && Math.abs(last.y - item.y) <= 2) last.items.push(item);
  else rows.push({ y: item.y, items: [item] });
 }
 return rows.map(row => row.items.sort((a, b) => a.x - b.x));
}

function acrossRow(items) {
 const cells = [];
 for (const item of items) {
  const last = cells.at(-1);
  if (last && item.x - last.end < 15) {
   last.text += ' ' + item.text;
   last.end = Math.max(last.end, item.end);
  } else cells.push({ ...item });
 }
 return cells;
}

function renderRows(items) {
 let columns = null;
 let previousY = Infinity;
 const lines = [];
 for (const row of groupRows(items)) {
  if (previousY - row[0].y > 54) columns = null;
  previousY = row[0].y;
  const cells = acrossRow(row);
  if (cells.length === 3 && extraction.assessmentColumns(cells.map(cell => cell.text))) {
   columns = cells.map(cell => cell.x);
   lines.push('| ' + cells.map(cell => cell.text).join(' | ') + ' |');
   continue;
  }
  if (columns) {
   const matched = cells.map(cell => columns.findIndex(x => Math.abs(x - cell.x) <= 9));
   if (cells.length >= 2 && matched.every(index => index >= 0) && new Set(matched).size === matched.length) {
    const aligned = columns.map((_, index) => cells[matched.indexOf(index)]?.text.replaceAll('|', '\\|') ?? '');
    lines.push('| ' + aligned.join(' | ') + ' |');
    continue;
   }
   columns = null;
  }
  lines.push(cells.map(cell => cell.text).join(' '));
 }
 return lines;
}

async function decode(bytes) {
 // Only document bytes reach PDF.js. The viewer, scripting, annotations,
 // links, OCR and rendering are outside this text worker's interface.
 Object.defineProperty(globalThis, 'fetch', {
  value: () => Promise.reject(Error('PDF_NETWORK_DISABLED')), writable: false, configurable: false
 });
 const { getDocument } = await import('./vendor/pdfjs-serverless/index.mjs');
 const task = getDocument({
  data: Uint8Array.from(bytes), verbosity: 0, disableFontFace: true,
  useSystemFonts: false, useWorkerFetch: false, useWasm: false,
  disableRange: true, disableStream: true, enableXfa: false, maxImageSize: 1
 });
 try {
  const pdf = await task.promise;
  if (pdf.numPages > MAX_PDF_PAGES) return { pages: [], unsupportedReason: 'PDF_RESOURCE_LIMIT' };
  const labels = await pdf.getPageLabels();
  const pages = [];
  let characters = 0;
  let textItems = 0;
  for (let i = 0; i < pdf.numPages; i++) {
   const page = await pdf.getPage(i + 1);
   const reader = page.streamTextContent().getReader();
   const items = [];
   try {
    for (;;) {
     const { done, value } = await reader.read();
     if (done) break;
     for (const item of value.items) {
      if (typeof item.str !== 'string') continue;
      const text = item.str.replace(/\s+/g, ' ').trim();
      if (!text) continue;
      textItems++;
      characters += text.length;
      if (characters > MAX_PDF_TEXT / 2 || textItems > MAX_TEXT_ITEMS) {
       return { pages: [], unsupportedReason: 'PDF_RESOURCE_LIMIT' };
      }
      const [,,,, x, y] = item.transform;
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(item.width)) {
       items.push({ x, y, end: x + item.width, text });
      }
     }
    }
   } finally {
    await reader.cancel().catch(() => {});
    page.cleanup();
   }
   const label = labels?.[i]?.trim();
   pages.push({ pageIndex: i, printedLabel: label && label.length <= 64 ? label : null, lines: renderRows(items) });
  }
  if (pages.reduce((total, page) => total + page.lines.reduce((sum, line) => sum + line.length, 0), 0) > MAX_PDF_TEXT) {
   return { pages: [], unsupportedReason: 'PDF_RESOURCE_LIMIT' };
  }
  return { pages, unsupportedReason: pages.some(page => page.lines.length) ? null : 'PDF_NO_EXTRACTABLE_TEXT' };
 } catch (error) {
  if (error.name === 'PasswordException') return { pages: [], unsupportedReason: 'PDF_PASSWORD_REQUIRED' };
  if (error.name === 'InvalidPDFException') return { pages: [], unsupportedReason: 'PDF_UNREADABLE' };
  throw error;
 } finally {
  await task.destroy();
 }
}

async function main() {
 const permission = process.permission;
 if (!permission || permission.has('fs.write') || permission.has('child') || permission.has('worker')) {
  throw Error('PDF_READER_ISOLATION_REQUIRED');
 }
 const chunks = [];
 let size = 0;
 for await (const chunk of process.stdin) {
  size += chunk.length;
  if (size > MAX_INPUT) throw Error('PDF_INPUT_LIMIT');
  chunks.push(chunk);
 }
 const { bytesBase64, expectedSha256 } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
 const bytes = Buffer.from(bytesBase64, 'base64');
 const inputDigest = createHash('sha256').update(bytes).digest('hex');
 if (inputDigest !== expectedSha256) throw Error('PDF_INPUT_MISMATCH');
 const result = await decode(bytes);
 process.stdout.write(JSON.stringify({ inputDigest, ...result, dataOnly: true, peakRssBytes: process.resourceUsage().maxRSS * 1024 }));
}

main().catch(() => { process.exitCode = 1; });
