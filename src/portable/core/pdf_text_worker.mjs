import { createHash } from 'node:crypto';
import pdfText from './pdf_text.cjs';
import extraction from './document_extraction.cjs';
import curriculum from './curriculum_extraction.cjs';
import custody from './file_custody.cjs';

const { MAX_PDF_PAGES, MAX_PDF_TEXT } = pdfText;
const MAX_INPUT = 12 * 1024 * 1024;
const MAX_TEXT_ITEMS = 24_000;
const { MAX: MAX_DOCUMENT_BYTES } = custody;
const { createCurriculumExtractor, extractTextCurriculum, curriculumTableColumns, MAX_CURRICULUM_PAGES } = curriculum;
const MAX_PAGE_CHARACTERS = 48_000;
const MAX_PAGE_TEXT_ITEMS = 8_000;
const MAX_DOCUMENT_CHARACTERS = 10_000_000;
const MAX_DOCUMENT_TEXT_ITEMS = 450_000;

function hasMemoryHeadroom(memoryLimit) {
 return process.resourceUsage().maxRSS * 1024 <= memoryLimit;
}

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

function renderRows(items, structured) {
 let columns = null;
 let previousY = Infinity;
 const lines = [];
 for (const row of groupRows(items)) {
  if (previousY - row[0].y > 54) columns = null;
  previousY = row[0].y;
  const cells = acrossRow(row);
  const values = cells.map(cell => cell.text);
  if ((cells.length === 3 && extraction.assessmentColumns(values)) || (structured && curriculumTableColumns(values))) {
   columns = cells.map(cell => cell.x);
   lines.push('| ' + cells.map(cell => cell.text).join(' | ') + ' |');
   continue;
  }
  if (columns) {
   const matched = cells.map(cell => columns.findIndex(x => Math.abs(x - cell.x) <= 9));
   if (cells.length >= (structured ? 1 : 2) && matched.every(index => index >= 0) && new Set(matched).size === matched.length) {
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

async function decode(bytes, memoryLimit = null) {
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
  const structured = memoryLimit !== null;
  const extractor = structured ? createCurriculumExtractor() : null;
  const totalPages = pdf.numPages;
  if (totalPages > (structured ? MAX_CURRICULUM_PAGES : MAX_PDF_PAGES)) {
   return structured ? { totalPages, unsupportedReason: 'PDF_RESOURCE_LIMIT' } : { pages: [], unsupportedReason: 'PDF_RESOURCE_LIMIT' };
  }
  const labels = await pdf.getPageLabels();
  const pages = [];
  let characters = 0;
  let textItems = 0;
  let oversizedPages = 0;
  for (let i = 0; i < pdf.numPages; i++) {
   const page = await pdf.getPage(i + 1);
   const reader = page.streamTextContent().getReader();
   const items = [];
   let pageCharacters = 0;
   let pageItems = 0;
   let oversized = false;
   try {
    readPage: for (;;) {
     const { done, value } = await reader.read();
     if (done) break;
     if (structured && !hasMemoryHeadroom(memoryLimit)) return { totalPages, unsupportedReason: 'PDF_RESOURCE_LIMIT' };
     for (const item of value.items) {
      if (typeof item.str !== 'string') continue;
      const text = item.str.replace(/\s+/g, ' ').trim();
      if (!text) continue;
      textItems++;
      characters += text.length;
      if (structured) {
       if (characters > MAX_DOCUMENT_CHARACTERS || textItems > MAX_DOCUMENT_TEXT_ITEMS) {
        return { totalPages, unsupportedReason: 'PDF_RESOURCE_LIMIT' };
       }
       pageCharacters += text.length;
       pageItems++;
       if (pageCharacters > MAX_PAGE_CHARACTERS || pageItems > MAX_PAGE_TEXT_ITEMS) {
        oversized = true;
        break readPage;
       }
      } else if (characters > MAX_PDF_TEXT / 2 || textItems > MAX_TEXT_ITEMS) {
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
   const printedLabel = label && label.length <= 64 ? label : null;
   if (structured) {
    extractor.beginPage(i, printedLabel);
    if (oversized) oversizedPages++;
    else renderRows(items, true).forEach((line, lineIndex) => extractor.inspect(line, lineIndex));
   } else pages.push({ pageIndex: i, printedLabel, lines: renderRows(items, false) });
  }
  if (structured) {
   const { candidates, coverage } = extractor.finish();
   return {
    totalPages, coverage: { ...coverage, oversizedPages }, candidates,
    unsupportedReason: coverage.pagesWithText || oversizedPages ? null : 'PDF_NO_EXTRACTABLE_TEXT'
   };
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
 if (process.argv[2] === '--curriculum') {
  await structuredMain();
  return;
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

async function structuredMain() {
 const [, , , mediaType, expectedSha256, length, memory] = process.argv;
 const size = Number(length);
 const memoryLimit = Number(memory);
 if (!['application/pdf', 'text/plain', 'text/markdown'].includes(mediaType) || !/^[0-9a-f]{64}$/.test(expectedSha256 ?? '') ||
     !Number.isSafeInteger(size) || size < 1 || size > MAX_DOCUMENT_BYTES ||
     !Number.isSafeInteger(memoryLimit) || memoryLimit < 1 || memoryLimit > 200_000_000) throw Error('CURRICULUM_INPUT');
 const bytes = Buffer.allocUnsafe(size);
 let written = 0;
 for await (const chunk of process.stdin) {
  if (written + chunk.length > size) throw Error('CURRICULUM_INPUT');
  chunk.copy(bytes, written);
  written += chunk.length;
 }
 if (written !== size) throw Error('CURRICULUM_INPUT');
 const inputDigest = createHash('sha256').update(bytes).digest('hex');
 if (inputDigest !== expectedSha256) throw Error('PDF_INPUT_MISMATCH');
 let result;
 if (mediaType === 'application/pdf') result = await decode(bytes, memoryLimit);
 else {
  try {
   const { candidates, coverage } = extractTextCurriculum(bytes);
   result = { candidates, coverage: { ...coverage, oversizedPages: 0 }, totalPages: coverage.pagesRead, unsupportedReason: null };
  } catch (error) {
   if (error.message !== 'CURRICULUM_PAGE_LIMIT') throw error;
   result = { totalPages: null, unsupportedReason: 'CURRICULUM_RESOURCE_LIMIT' };
  }
 }
 const peakRssBytes = process.resourceUsage().maxRSS * 1024;
 if (peakRssBytes > memoryLimit) result = { totalPages: result.totalPages ?? null, unsupportedReason: 'CURRICULUM_RESOURCE_LIMIT' };
 process.stdout.write(JSON.stringify({ inputDigest, ...result, dataOnly: true, peakRssBytes }));
}

main().catch(() => { process.exitCode = 1; });
