'use strict';

const ALIGNMENT_VERSION = 'grounded-alignment-v1';
const MAX_ALIGNMENT_ROWS = 72;
const MAX_LINKS_PER_ROW = 6;
const MAX_ALIGNMENT_EVIDENCE = 6000;
const SCOPE_ROLE = 'COURSE_OUTLINE';
const CONTENT_ROLES = new Set(['TEXTBOOK', 'STUDY_GUIDE', 'SUPPLEMENTARY']);
const OPTIONAL = /^(?:optional|recommended|additional)\b/i;
const READING_LABEL = /^(?:(?:prescribed|required|assigned|optional|recommended|additional)\s+(?:reading|chapters?)\s*:\s*|read\s+)(?=(?:chapters?\s+)?(?:\d|[ivxlcdm]+\b))/i;
const CHAPTERS = /^[0-9ivxlcdm]+(?:\s*(?:,|&|\u2013|\u2014|-|\band\b|\bto\b)\s*[0-9ivxlcdm]+)*$/i;
const EDITION = /\b(?:(\d+)(?:st|nd|rd|th)?\s+(?:edition|ed)|(?:edition|ed)\.?\s+(\d+))\b/iu;
const STOP = new Set('a an the how that their its of and or in on for to from with between using by as into be is are each under'.split(' '));
const ACTIONS = new Map([
 ['explain','EXPLAIN'], ['describe','EXPLAIN'], ['compare','COMPARE'], ['contrast','COMPARE'],
 ['distinguish','COMPARE'], ['use','APPLY'], ['apply','APPLY'], ['identify','IDENTIFY'],
 ['recognize','IDENTIFY'], ['recognise','IDENTIFY'], ['evaluate','EVALUATE'], ['assess','EVALUATE'],
 ['analyze','ANALYZE'], ['analyse','ANALYZE'], ['define','DEFINE'], ['implement','IMPLEMENT'],
 ['calculate','CALCULATE'], ['derive','DERIVE'], ['design','DESIGN'], ['trace','TRACE']
]);

function words(text) {
 return text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

function bookName(text) {
 const edition = EDITION.exec(text);
 return { name: words(text.replace(EDITION, '').replace(/^(?:the\s+)?(?:textbook\s*:\s*|the\s+)/i, '')).join(' '),
  edition: edition ? Number(edition[1] ?? edition[2]) : null };
}

function chapterNumber(raw) {
 if (/^\d{1,4}$/.test(raw)) {
  const value = Number(raw);
  return value > 0 ? value : null;
 }
 const roman = raw.toUpperCase();
 if (!/^(?=.)M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/.test(roman)) return null;
 const values = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
 return [...roman].reduce((sum, digit, index) => sum + (values[digit] < values[roman[index + 1]] ? -1 : 1) * values[digit], 0);
}

function readingReference(title) {
 const label = READING_LABEL.exec(title);
 const body = (label ? title.slice(label[0].length) : title).trim();
 if (!label && !/^chapters?\s+/i.test(body)) return null;
 const [, numbers, book = ''] = /^(?:chapters?\s+)?(.+?)(?:\s+(?:of|from|in)\s+(.+))?$/i.exec(body) ?? [];
 const list = numbers?.replace(/[.:]$/, '').trim();
 if (!list || !CHAPTERS.test(list)) return null;
 const references = new Set();
 for (const range of list.split(/\s*(?:,|&|\band\b)\s*/i)) {
  const boundaries = range.split(/\s*(?:-|\u2013|\u2014|\bto\b)\s*/i).map(chapterNumber);
  const [start, end = start] = boundaries;
  if (boundaries.length > 2 || start === null || end === null || end < start || end - start > 15) return null;
  for (let index = start; index <= end; index++) references.add(index);
  if (references.size > 16) return null;
 }
 return { numbers: [...references], book: book ? bookName(book) : null, optional: OPTIONAL.test(title) };
}

function chapterOf(candidate) {
 const exposed = candidate.locator.headingExcerpt ?? candidate.locator.excerpt ?? candidate.title;
 const match = /^(?:#{1,6}\s*)?chapter\s+(\d{1,4}|[ivxlcdm]+)\b/i.exec(exposed) ??
  /^(\d{1,4}|[ivxlcdm]+)$/i.exec(candidate.title);
 return match ? chapterNumber(match[1]) : null;
}

function objectiveOf(title) {
 const canonical = words(title).join(' ')
  .replace(/\bfirst in first out\b/g, 'fifo')
  .replace(/\blast in first out\b/g, 'lifo')
  .replace(/\b(?:database management system|dbms)\b/g, 'dbms');
 const tokens = canonical.split(' ');
 while (/^(?:briefly|critically|accurately|clearly)$/.test(tokens[0])) tokens.shift();
 const action = ACTIONS.get(tokens.shift());
 if (!action) return null;
 const normalized = tokens.filter(token => !STOP.has(token)).map(token => {
  if (/^(?:operation|operates|operating|operate|operations)$/.test(token)) return 'operation';
  if (/^(?:algorithms|queues|processes|transactions|tables|policies)$/.test(token)) return token.replace(/(?:ies|ses|s)$/, ending => ({ ies: 'y', ses: 's', s: '' })[ending]);
  return token;
 });
 if (normalized.length < 2) return null;
 return { action, sequence: normalized.join(' '), tokens: new Set(normalized),
  qualifiers: tokens.filter(token => /^(?:not|without|never|\d+)$/.test(token)).join(' ') };
}

function comparable(scope, material) {
 if (scope.action !== material.action || scope.qualifiers !== material.qualifiers) return null;
 if (scope.sequence === material.sequence) return 'NORMALIZED_OBJECTIVE';
 const shared = [...scope.tokens].filter(token => material.tokens.has(token)).length;
 const union = scope.tokens.size + material.tokens.size - shared;
 return shared >= 3 && 5 * shared >= 4 * union ? 'OBJECTIVE_TOKEN_OVERLAP' : null;
}

function conflicts(items, sources, editionSpecified = false) {
 return items.some(item => {
  const current = item.source;
  return sources.some(source => source.revisionId !== current.revisionId &&
   (source.sourceId === current.sourceId ||
    (!editionSpecified && source.role === 'TEXTBOOK' && current.role === 'TEXTBOOK' && source.book.name && source.book.name === current.book.name &&
     source.book.edition !== current.book.edition)));
 });
}

function alignCurriculum(inputs) {
 const report = {
  version: ALIGNMENT_VERSION, state: 'READY', rows: [], omittedRows: 0,
  totals: { prescribed: 0, optional: 0, equivalents: 0, supplementary: 0, unmatched: 0, ambiguous: 0, conflicts: 0, additionalCandidates: 0 }
 };
 const sources = inputs.map(input => ({ ...input, book: bookName(input.title) }));
 const scope = sources.filter(source => source.role === SCOPE_ROLE);
 const content = sources.filter(source => CONTENT_ROLES.has(source.role));
 if (!scope.length || !content.length) return { ...report, state: 'MISSING_SOURCE_ROLES' };
 const evidenceCount = sources.reduce((total, source) => total + source.candidates.length, 0);
 if (evidenceCount > MAX_ALIGNMENT_EVIDENCE) return { ...report, state: 'EVIDENCE_LIMIT' };
 const usable = new Set(['SUCCEEDED','PARTIAL']);
 const ordered = input => input.candidates.toSorted((a, b) => a.pageIndex - b.pageIndex || a.locator.lineIndex - b.locator.lineIndex || a.id.localeCompare(b.id));
 const valid = source => usable.has(source.state) ? ordered(source) : [];
 const scopeItems = scope.flatMap(source => valid(source).map(item => ({ ...item, source })));
 const contentItems = content.flatMap(source => valid(source).map(item => ({ ...item, source })));
 const chapters = new Map();
 const goals = new Map();
 for (const item of contentItems) {
  if (item.kind === 'CHAPTER' && item.source.role === 'TEXTBOOK') {
   const number = chapterOf(item);
   if (number) {
    if (!chapters.has(number)) chapters.set(number, []);
    chapters.get(number).push(item);
   }
  }
  if (item.kind === 'OBJECTIVE') {
   const objective = objectiveOf(item.title);
   if (!objective) continue;
   if (!goals.has(objective.action)) goals.set(objective.action, []);
   goals.get(objective.action).push({ item, objective });
  }
 }
 const linkedChapters = new Set();
 function row(kind, authority, materials, confidence, chapter = null) {
  const tally = { PRESCRIBED_CHAPTER: 'prescribed', OPTIONAL_CHAPTER: 'optional', OBJECTIVE_EQUIVALENT: 'equivalents',
   SUPPLEMENTARY_OBJECTIVE: 'supplementary', UNMATCHED: 'unmatched', AMBIGUOUS: 'ambiguous', EDITION_CONFLICT: 'conflicts' }[kind];
  report.totals[tally]++;
  if (report.rows.length >= MAX_ALIGNMENT_ROWS) { report.omittedRows++; return; }
  report.rows.push({ kind, authorityId: authority.id, materialIds: materials.slice(0, MAX_LINKS_PER_ROW).map(item => item.id),
   materialCount: materials.length, basis: confidence, ...(chapter === null ? {} : { chapter }) });
 }
 for (const authority of scopeItems) {
  if (authority.kind === 'PRESCRIPTION') {
   const text = Number.isInteger(authority.locator.columnIndex) && CHAPTERS.test(authority.title) ? 'Chapter ' + authority.title : authority.title;
   const reference = readingReference(text);
   if (!reference) { row('UNMATCHED', authority, [], 'UNRESOLVED_READING_REFERENCE'); continue; }
   for (const number of reference.numbers) {
    const matches = (chapters.get(number) ?? []).filter(({ source }) => !reference.book ||
     (reference.book.name === source.book.name && (reference.book.edition === null || reference.book.edition === source.book.edition)));
    for (const match of matches) linkedChapters.add(match.id);
    if (conflicts([authority], sources) || conflicts(matches, content, reference.book?.edition != null)) {
     row('EDITION_CONFLICT', authority, matches, 'COMPETING_REVISIONS_OR_EDITIONS', number);
    } else if (matches.length > 1) {
     row('AMBIGUOUS', authority, matches, 'CHAPTER_ID_COLLISION', number);
    } else if (matches.length === 1) {
     row(reference.optional ? 'OPTIONAL_CHAPTER' : 'PRESCRIBED_CHAPTER', authority, matches, 'EXPLICIT_CHAPTER_ID', number);
    } else row('UNMATCHED', authority, [], 'CHAPTER_NOT_FOUND', number);
   }
  } else if (authority.kind === 'OBJECTIVE') {
   const objective = objectiveOf(authority.title);
   const matches = objective ? (goals.get(objective.action) ?? []).flatMap(({ item, objective: target }) => {
    const basis = comparable(objective, target);
    return basis ? [{ item, basis }] : [];
   }) : [];
   for (const group of ['TEXTBOOK', 'CONTEXT']) {
    const inGroup = matches.filter(({ item }) => (item.source.role === 'TEXTBOOK') === (group === 'TEXTBOOK'));
    if (!inGroup.length) continue;
    const exact = inGroup.filter(match => match.basis === 'NORMALIZED_OBJECTIVE');
    const best = exact.length ? exact : inGroup;
    const materials = best.map(match => match.item);
    for (const match of matches) linkedChapters.add(match.id);
    if (conflicts([authority], sources) || conflicts(materials, content)) row('EDITION_CONFLICT', authority, materials, 'COMPETING_REVISIONS_OR_EDITIONS');
    else if (!exact.length && best.length > 1) row('AMBIGUOUS', authority, materials, 'OBJECTIVE_TOKEN_OVERLAP');
    else row(group === 'TEXTBOOK' ? 'OBJECTIVE_EQUIVALENT' : 'SUPPLEMENTARY_OBJECTIVE', authority, materials, best[0].basis);
   }
   if (!matches.length) row('UNMATCHED', authority, [], 'OBJECTIVE_NOT_ALIGNED');
  }
 }
 const linked = new Map();
 for (const record of report.rows) {
  if (!['PRESCRIBED_CHAPTER', 'OPTIONAL_CHAPTER'].includes(record.kind)) continue;
  const key = record.materialIds[0];
  if (!linked.has(key)) linked.set(key, []);
  linked.get(key).push(record);
 }
 for (const records of linked.values()) {
  if (!records.some(row => row.kind === 'PRESCRIBED_CHAPTER') || !records.some(row => row.kind === 'OPTIONAL_CHAPTER')) continue;
  for (const record of records) {
   report.totals[record.kind === 'PRESCRIBED_CHAPTER' ? 'prescribed' : 'optional']--;
   report.totals.conflicts++;
   record.kind = 'SCOPE_CONFLICT';
   record.basis = 'CONTRADICTORY_READING_SCOPE';
  }
 }
 const unlinked = [...chapters.values()].flat().filter(item => !linkedChapters.has(item.id));
 report.totals.additionalCandidates = unlinked.length;
 report.unlinkedChapterIds = unlinked.slice(0, MAX_ALIGNMENT_ROWS).map(item => item.id);
 if (unlinked.length > report.unlinkedChapterIds.length || report.omittedRows || report.rows.some(row => row.materialCount > row.materialIds.length) ||
     [...scope, ...content].some(source => source.state !== 'SUCCEEDED')) report.state = 'PARTIAL';
 return report;
}

module.exports = { ALIGNMENT_VERSION, MAX_ALIGNMENT_EVIDENCE, READING_LABEL, alignCurriculum };
