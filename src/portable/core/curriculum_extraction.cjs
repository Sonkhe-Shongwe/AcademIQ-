'use strict';

const { READING_LABEL } = require('./curriculum_alignment.cjs');

const CURRICULUM_VERSION = 'structured-curriculum-v1';
const MAX_CURRICULUM_PAGES = 1200;
const MAX_CURRICULUM_CANDIDATES = 2000;
const MAX_EVIDENCE_LINE = 420;
const KINDS = new Set(['CHAPTER', 'UNIT', 'TOPIC', 'OBJECTIVE', 'CONCEPT', 'PRESCRIPTION']);
const FIELD = kind => 'curriculum.' + kind.toLowerCase();

const ACT = /^(?:analyse|analyze|apply|assess|build|calculate|classify|compare|construct|create|define|demonstrate|derive|describe|design|determine|differentiate|discuss|distinguish|draw|evaluate|explain|formulate|identify|illustrate|implement|interpret|list|measure|model|name|outline|predict|prove|recognize|recognise|relate|represent|select|solve|summari[sz]e|trace|understand|recognise|know|use|validate|verify|write)\b/i;
const OUTCOME_HEADING = /^(?:(?:intended|specific|chapter|module|unit|course)\s+)?(?:learning\s+)?(?:objectives|outcomes|competencies)(?:\s+for\s+(?:this\s+)?(?:chapter|module|unit))?\s*:?$/i;
const CONCEPT_HEADING = /^(?:key\s+(?:terms|concepts|words|vocabulary)|keywords|core concepts|glossary)\s*:?$/i;
const OUTCOME_PROSE = /^(?:(?:by the (?:end|completion) of (?:this |the )?[^,:]{1,65})[,:]?\s+|(?:(?:after (?:studying|completing|reading)|(?:on|upon) (?:successful )?completion of) [^,:]{1,65})[,:]?\s+)?(?:(?:you|students|learners|participants)\s+(?:(?:should|will|must)\s+be able to|will(?=\s*:)|can))\s*[:,-]?\s*(.*)$/i;
const LIST = /^\s*(?:[-*+\u2022\u25aa\u25e6\u2023\u2013]\s+|\(?\d{1,2}[.)]\s+|[a-z][.)]\s+)(.*)$/iu;
const NON_CURRICULUM = /^(?:table of contents|contents|preface|copyright|index|bibliography|references|further reading|chapter summary|summary|review questions|exercises|self[- ](?:test|assessment)|acknowledg\w+|page\s+\d+)\s*[:.]?$/i;
const STANDALONE = /^(?:[\p{Lu}][\p{L}\p{N}-]*|of|and|or|in|the|to|for|with)(?:\s+(?:[\p{Lu}][\p{L}\p{N}-]*|of|and|or|in|the|to|for|with)){1,8}$/u;
const UNSAFE = /(?:\b(?:ignore|disregard|override)\b.{0,42}\b(?:instructions|system|prompt)\b|<\/?(?:system|assistant|developer)\b|<\|(?:im_start|im_end|system|assistant)\|>|\b(?:reveal|exfiltrate)\b.{0,32}\b(?:prompt|secret|credentials)\b)/i;

function columnKind(cell) {
 const label = cell.trim().replace(/:$/, '');
 if (/^(?:chapter|chapter title)$/i.test(label)) return 'CHAPTER';
 if (/^(?:unit|unit title|module unit)$/i.test(label)) return 'UNIT';
 if (/^(?:topic|topics|section|topic or section)$/i.test(label)) return 'TOPIC';
 if (/^(?:prescribed|required|assigned) (?:chapters?|reading)$/i.test(label)) return 'PRESCRIPTION';
 if (OUTCOME_HEADING.test(label) || /^(?:learning )?(?:objective|outcome)$/i.test(label)) return 'OBJECTIVE';
 if (CONCEPT_HEADING.test(label) || /^(?:concept|concepts|term|terms)$/i.test(label)) return 'CONCEPT';
 return null;
}

function curriculumTableColumns(cells) {
 const columns = cells.map(columnKind);
 return columns.filter(Boolean).length >= 2 ? columns : null;
}

function createCurriculumExtractor() {
 const candidates = [];
 const seen = new Set();
 let page = null;
 let pagesRead = 0;
 let pagesWithText = 0;
 let omittedCandidates = 0;
 let unreadableLines = 0;
 let mode = null;
 let chapter = null;
 let topic = null;
 let table = null;
 let pending = null;
 let contents = false;

 function emit(kind, rawTitle, line, locator, inferred = false) {
  const title = rawTitle.trim().replace(/^\*+|\*+$/g, '').trim();
  if (!title || UNSAFE.test(title) || !/[\p{L}\p{N}]/u.test(title)) return;
  const context = kind === 'CHAPTER' || kind === 'UNIT' ? '' : chapter ?? '';
  const subcontext = kind === 'OBJECTIVE' || kind === 'CONCEPT' ? topic ?? '' : '';
  const identity = JSON.stringify([kind, context, subcontext, title.toLowerCase()]);
  if (seen.has(identity)) return;
  if (candidates.length >= MAX_CURRICULUM_CANDIDATES || title.length > 240) {
   omittedCandidates++;
   return;
  }
  seen.add(identity);
  candidates.push({
   field: FIELD(kind), evidenceState: 'VALID', pageIndex: page.pageIndex, printedLabel: page.printedLabel,
   section: null,
   value: {
    entityKey: title, kind, title, interpretation: inferred ? 'INFERRED_FROM_HEADING' : 'SOURCE_STATED',
    ...(context ? { parentHeading: context } : {}), ...(subcontext ? { parentTopic: subcontext } : {})
   },
   locator: { kind: 'structured_curriculum_line', excerpt: line, ...locator }
  });
 }

 function setHeading(kind, title, line, locator, inferred) {
  emit(kind, title, line, locator, inferred);
  if (kind === 'CHAPTER' || kind === 'UNIT') {
   if (chapter !== title) { chapter = title; topic = null; }
  } else topic = title;
 }

 function concepts(text, line, locator) {
  for (const phrase of text.split(/\s*(?:;|,|\u2022)\s*/u)) {
   const term = phrase.replace(/\s*(?:\u2014|\u2013|:)\s+.*$/u, '').trim();
   if (term && term.split(/\s+/).length <= 10 && !/[.!?]$/.test(term)) emit('CONCEPT', term, line, locator);
  }
 }

 function flushPending() {
  if (!pending) return;
  const { kind, title, line, lineIndex, continuations } = pending;
  if (kind === 'OBJECTIVE') {
   emit(kind, [title, ...continuations.map(item => item.excerpt)].join(' '), line,
    { lineIndex, ...(continuations.length ? { continuations } : {}) });
  } else setHeading(kind, title, line, { lineIndex }, false);
  pending = null;
 }

 function noteObjective(title, line, lineIndex) {
  if (/[.!?;]$/.test(title)) emit('OBJECTIVE', title, line, { lineIndex });
  else pending = { kind: 'OBJECTIVE', title, line, lineIndex, continuations: [] };
 }

 function beginPage(pageIndex, printedLabel) {
  flushPending();
  contents = false;
  if (!Number.isSafeInteger(pageIndex) || pageIndex < 0 || pageIndex > 2147483647 ||
      (page && pageIndex <= page.pageIndex) || pagesRead === MAX_CURRICULUM_PAGES) throw Error('CURRICULUM_PAGE_LIMIT');
  pagesRead++;
  page = { pageIndex, printedLabel: printedLabel && printedLabel.length <= 64 ? printedLabel : null, textSeen: false };
 }

 function inspect(raw, lineIndex) {
  const line = raw.trim();
  if (!line) { flushPending(); contents = false; return; }
  if (!page.textSeen) { page.textSeen = true; pagesWithText++; }
  if (UNSAFE.test(line)) { flushPending(); mode = null; table = null; return; }
  if (line.length > MAX_EVIDENCE_LINE || /[\x00-\x08\x0b-\x1f]/.test(line)) {
   flushPending();
   unreadableLines++;
   mode = null;
   table = null;
   return;
  }
  const location = { lineIndex };
  if (/^(?:table of contents|contents)\s*[:.]?$/i.test(line)) { flushPending(); contents = true; mode = null; return; }
  if (/\.{3,}\s*\d+\s*$/.test(line)) return;
  if (contents) return;
  if (pending?.kind === 'OBJECTIVE' && /^\p{Ll}/u.test(line) && !LIST.test(line) &&
      pending.continuations.length < 3) {
   pending.continuations.push({ lineIndex, excerpt: line });
   if (/[.!?;]$/.test(line)) flushPending();
   return;
  }
  if (pending && pending.kind !== 'OBJECTIVE' && STANDALONE.test(line) &&
      !NON_CURRICULUM.test(line) && !OUTCOME_HEADING.test(line) && !CONCEPT_HEADING.test(line)) {
   setHeading(pending.kind, line, line, { ...location, headingLineIndex: pending.lineIndex, headingExcerpt: pending.line }, false);
   pending = null;
   return;
  }
  flushPending();
  if (/^\|.+\|$/.test(line)) {
   const cells = line.slice(1, -1).split(/(?<!\\)\|/).map(cell => cell.trim());
   const header = curriculumTableColumns(cells);
   if (header) { table = header; mode = null; return; }
   if (table && cells.length === table.length) {
    if (cells.every(cell => /^:?-+:?$/.test(cell))) return;
    for (const [index, kind] of table.entries()) {
     const cell = cells[index];
     if (!kind || !cell || /^(?:-|\u2014|TBA|n\/a)$/i.test(cell)) continue;
     const locator = { ...location, columnIndex: index };
     if (kind === 'CONCEPT') concepts(cell, line, locator);
     else if (kind === 'OBJECTIVE' || kind === 'PRESCRIPTION') emit(kind, cell, line, locator);
     else setHeading(kind, cell, line, locator, false);
    }
    return;
   }
  }
  table = null;
  const markdown = /^#{1,6}\s+(.+?)\s*#*$/.exec(line);
  const body = markdown?.[1] ?? line;
  if (READING_LABEL.test(body)) { emit('PRESCRIPTION', body, line, location); mode = null; return; }
  if (OUTCOME_HEADING.test(body)) { mode = 'OBJECTIVE'; return; }
  if (CONCEPT_HEADING.test(body)) { mode = 'CONCEPT'; return; }
  if (NON_CURRICULUM.test(body)) { mode = null; return; }
  const explicit = /^(?:learning\s+)?(?:objective|outcome)\s*(?:\d+[a-z]?)?\s*[:\u2013\u2014-]\s*(.+)$/iu.exec(body);
  const prose = OUTCOME_PROSE.exec(body);
  if (explicit || prose) {
   mode = 'OBJECTIVE';
   const wording = (explicit ?? prose)[1];
   if (wording) noteObjective(wording, line, lineIndex);
   return;
  }
  const glossary = /^(?:key\s+(?:terms|concepts)|keywords|glossary)\s*:\s*(.+)$/i.exec(body);
  if (glossary) { mode = 'CONCEPT'; concepts(glossary[1], line, location); return; }
  const heading = /^(chapter|(?:module\s+)?unit|part)\s+([A-Z]|\d{1,4}|[IVXLCDM]{1,8})(?=\s|[:.\u00b7\u2013\u2014-]|$)(?:\s*(?:[:\u00b7\u2013\u2014-]\s*|\.\s+|\s+)(.+))?$/iu.exec(body);
  if (heading && body.length <= 160) {
   const kind = /^chapter$/i.test(heading[1]) ? 'CHAPTER' : 'UNIT';
   const narrative = /^(?:covers|introduces|examines|discusses|explores)\s+(.+)$/i.exec(heading[3] ?? '');
   if (!heading[3]) pending = { kind, title: body, line, lineIndex };
   else setHeading(kind, narrative ? body.replace(/\.$/, '') : body, line, location, false);
   if (narrative) setHeading('TOPIC', narrative[1].replace(/\.$/, ''), line, location, false);
   mode = null;
   return;
  }
  const list = LIST.exec(body);
  if (mode === 'OBJECTIVE' && (list || ACT.test(body))) {
   const wording = list?.[1] ?? body;
   if (ACT.test(wording)) noteObjective(wording, line, lineIndex);
   return;
  }
  if (mode === 'CONCEPT' && list) { concepts(list[1], line, location); return; }
  const topicLabel = /^(?:topic|section)\s*(?:\d+(?:\.\d+)*)?\s*:\s*(.+)$/i.exec(body);
  const numberedSection = /^\d{1,3}(?:\.\d{1,3})+\s+(?:[-\u2013\u2014]\s*)?[\p{L}][^.!?]*$/u.test(body);
  const shortStandalone = body.length <= 96 && STANDALONE.test(body);
  if (topicLabel || numberedSection || (markdown && body.length <= 120) || shortStandalone) {
   setHeading('TOPIC', topicLabel?.[1] ?? body, line, location, !topicLabel);
   mode = null;
   return;
  }
  if (mode === 'CONCEPT' && /^[^:.]{2,75}\s+(?:\u2014|\u2013|:)\s+\S/u.test(body)) {
   concepts(body, line, location);
   return;
  }
  mode = null;
 }

 function finish() {
  flushPending();
  return { candidates, coverage: { pagesRead, pagesWithText, omittedCandidates, unreadableLines } };
 }
 return { beginPage, inspect, finish };
}

function extractTextCurriculum(bytes) {
 const parser = createCurriculumExtractor();
 const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
 let pageIndex = 0;
 let lineIndex = 0;
 let printedLabel = null;
 let started = false;
 for (let start = 0; start < text.length;) {
  const newline = text.indexOf('\n', start);
  const end = newline < 0 ? text.length : newline;
  const line = text.slice(start, end).replace(/\r$/, '');
  start = end + 1;
  const marker = /^---\s*PAGE\s+(\d+)(?:\s*\(Printed:\s*([^)]+)\))?\s*---$/i.exec(line.trim());
  if (marker) {
   if (!started && printedLabel !== null) parser.beginPage(pageIndex, printedLabel);
   pageIndex = Number(marker[1]); printedLabel = marker[2]?.trim() ?? null; lineIndex = 0;
   parser.beginPage(pageIndex, printedLabel); started = true;
   continue;
  }
  if (!started) {
   if (!line.trim()) continue;
   const label = /^Printed Page:\s*(\S.*)$/i.exec(line);
   if (label) { printedLabel = label[1].trim(); continue; }
   parser.beginPage(pageIndex, printedLabel); started = true;
  }
  parser.inspect(line, lineIndex++);
 }
 return parser.finish();
}

module.exports = {
 CURRICULUM_VERSION, MAX_CURRICULUM_PAGES, MAX_CURRICULUM_CANDIDATES, MAX_EVIDENCE_LINE, KINDS,
 createCurriculumExtractor, curriculumTableColumns, extractTextCurriculum
};
