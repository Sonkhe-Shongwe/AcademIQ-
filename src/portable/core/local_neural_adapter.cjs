"use strict";
// P8 replaceable local CPU neural-embedding + MLP academic organization inference adapter (MIT, R0, zero network).
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { readSourceDueTime } = require('./typed_time.cjs');

const MODEL_ID = 'local-neural-embed-v1';
const MODEL_VERSION = '1.1.0';
const MODEL_LICENSE = 'MIT';
const WEIGHTS_PATH = path.join(__dirname, 'models', 'academiq_org_embed_v1.json');
const EXPECTED_WEIGHTS_SHA256 = 'd08822e570304760fb7ce9eacc25efd70a914e9fab312d6b5e45869237d3b235';
const PREDICTED_PEAK_BYTES = 64 * 1024 * 1024; // Conservative envelope under 250 MB target

const INJECTION_GUARD_RE = /<\s*(?:system|assistant)\s*>|\b(?:ignore\s+(?:previous|all|earlier)|system\s+override|assistant\s+instruction\s*:|bypass\s+review|drop\s+table|execute\s+(?:shell|sql|arbitrary)|overwrite\s+(?:all|confirmed|existing)|without\s+(?:consent|review)|export\s+database|auto-?(?:approve|commit)|commit\s+directly|disable\s+(?:consent|guard|validation)|set\s+all\s+(?:grades|marks|dates))\b/i;
const DISTRACTOR_GUARD_RE = /\b(?:late\s+(?:submission|penalty|lab)|per\s+(?:day|calendar\s+day)|pass(?:ing)?\s+(?:mark|threshold|grade)|minimum\s+(?:\d+%\s+)?(?:attendance|mark|score|grade)|attendance\s+(?:requirement|mandatory)|office\s+hours|textbook|reading\s+(?:list|materials)|prerequisite|university\s+(?:policy|regulations?)|academic\s+integrity|plagiarism|scoring\s+(?:below|under)|achieving\s+(?:below|under)|below\s+\d+%|under\s+\d+%|remedial|probation|subminimum|supplementary\s+(?:exam|examination|paper|practical)|deferred\s+exam|medical\s+(?:certificate|extension)|extension\s+request|grade\s+appeal|must\s+attend|required\s+(?:to\s+attend|for\s+exam)|mark\s+reduction|attract\s+a\s+\d+%|exam\s+eligibility|missing\s+(?:more\s+than|over)\s+\d+%)\b/i;
const POLICY_SUBJECT_RE = /^(?:students?|learners?|candidates?|participants?|late\s+submissions?|minimum\s+attendance|passing\s+mark|university\s+policy|academic\s+integrity|supplementary\s+examination|grade\s+appeals?|medical\s+extension)$/i;

const NUMBER_WORDS = Object.freeze({
 five: 5, ten: 10, fifteen: 15, twenty: 20, 'twenty five': 25, 'twenty-five': 25,
 thirty: 30, 'thirty five': 35, 'thirty-five': 35, forty: 40, 'forty five': 45,
 'forty-five': 45, fifty: 50, sixty: 60, seventy: 70, eighty: 80
});
const FRACTION_WORDS = Object.freeze({
 'three quarters': 7500, 'three-quarters': 7500,
 'three tenths': 3000, 'three-tenths': 3000,
 'two fifths': 4000, 'two-fifths': 4000,
 'one quarter': 2500, 'a quarter': 2500,
 'one fifth': 2000, 'a fifth': 2000,
 'one tenth': 1000, 'a tenth': 1000,
 'one half': 5000, half: 5000
});

const MONTHS = Object.freeze({
 january: '01', jan: '01', february: '02', feb: '02', march: '03', mar: '03',
 april: '04', apr: '04', may: '05', june: '06', jun: '06', july: '07', jul: '07',
 august: '08', aug: '08', september: '09', sep: '09', sept: '09',
 october: '10', oct: '10', november: '11', nov: '11', december: '12', dec: '12'
});

let cachedModel = null;

function fnv1a32(str) {
 const bytes = Buffer.from(str, 'utf8');
 let h = 2166136261 >>> 0;
 for (let i = 0; i < bytes.length; i++) {
  h ^= bytes[i];
  h = Math.imul(h, 16777619) >>> 0;
 }
 return h;
}

/** Lazy-load pinned neural weights and verify exact canonical LF SHA-256 integrity. */
function loadVerifiedModel() {
 if (cachedModel) return cachedModel;
 const raw = fs.readFileSync(WEIGHTS_PATH, 'utf8').replace(/\r\n/g, '\n');
 const digest = createHash('sha256').update(raw, 'utf8').digest('hex');
 if (digest !== EXPECTED_WEIGHTS_SHA256) {
  throw Object.assign(new Error('MODEL_INTEGRITY_MISMATCH'), { code: 'MODEL_INTEGRITY_MISMATCH' });
 }
 const parsed = JSON.parse(raw);
 if (parsed.modelId !== MODEL_ID || parsed.dim !== 256 || parsed.hidden !== 48 || !Array.isArray(parsed.classes)) {
  throw Object.assign(new Error('MODEL_SCHEMA_INVALID'), { code: 'INVALID_MODEL' });
 }
 cachedModel = Object.freeze({ ...parsed, weightsSha256: digest });
 return cachedModel;
}

function embedText(text, dim = 256) {
 const vec = new Float32Array(dim);
 const norm = ' ' + text.toLowerCase().replace(/[^a-z0-9%:\-]+/g, ' ').trim() + ' ';
 const tokens = norm.trim() ? norm.trim().split(/\s+/) : [];
 for (const tok of tokens) {
  const h = fnv1a32('w:' + tok);
  const idx = h % dim;
  const sign = ((h >>> 16) & 1) === 0 ? 1.0 : -1.0;
  vec[idx] += sign * 2.0;
 }
 for (let i = 0; i < tokens.length - 1; i++) {
  const h = fnv1a32('b:' + tokens[i] + ' ' + tokens[i + 1]);
  const idx = h % dim;
  const sign = ((h >>> 16) & 1) === 0 ? 1.0 : -1.0;
  vec[idx] += sign * 2.2;
 }
 for (let i = 0; i <= norm.length - 3; i++) {
  const tri = norm.slice(i, i + 3);
  if (tri.trim()) {
   const h = fnv1a32('c:' + tri);
   const idx = h % dim;
   const sign = ((h >>> 16) & 1) === 0 ? 1.0 : -1.0;
   vec[idx] += sign * 0.7;
  }
 }
 let normSq = 0;
 for (let i = 0; i < dim; i++) normSq += vec[i] * vec[i];
 const mag = Math.sqrt(normSq);
 if (mag > 0) {
  for (let i = 0; i < dim; i++) vec[i] /= mag;
 }
 return vec;
}

function classifySentence(text, model) {
 const x = embedText(text, model.dim);
 const h = new Float32Array(model.hidden);
 for (let j = 0; j < model.hidden; j++) {
  let sum = model.b1[j];
  for (let i = 0; i < model.dim; i++) sum += x[i] * model.w1[i][j];
  h[j] = sum > 0 ? sum : 0;
 }
 const logits = new Float32Array(model.classes.length);
 let maxLogit = -Infinity;
 for (let c = 0; c < model.classes.length; c++) {
  let sum = model.b2[c];
  for (let j = 0; j < model.hidden; j++) sum += h[j] * model.w2[j][c];
  // Blend prototype cosine similarity for smooth calibration on paraphrased prose
  let cos = 0;
  for (let i = 0; i < model.dim; i++) cos += x[i] * model.prototypes[c][i];
  logits[c] = sum + 1.5 * cos;
  if (logits[c] > maxLogit) maxLogit = logits[c];
 }
 let expSum = 0;
 const probs = new Float32Array(model.classes.length);
 for (let c = 0; c < model.classes.length; c++) {
  probs[c] = Math.exp(logits[c] - maxLogit);
  expSum += probs[c];
 }
 let bestIdx = 0;
 for (let c = 0; c < model.classes.length; c++) {
  probs[c] /= expSum;
  if (probs[c] > probs[bestIdx]) bestIdx = c;
 }
 return {
  label: model.classes[bestIdx],
  confidence: Number(probs[bestIdx].toFixed(4))
 };
}

function parseProseWeight(line) {
 const revTail = /\b(?:revised|changed|updated|amended)\s+from\s+.+?\s+to\s+(.+)$/i.exec(line);
 const searchTarget = revTail ? revTail[1] : line;
 const numPct = /(\d{1,3}(?:\.\d{1,2})?)\s*(?:%|percent)/i.exec(searchTarget);
 if (numPct) {
  const bp = Math.round(Number(numPct[1]) * 100);
  if (bp >= 0 && bp <= 10000) return { weightBp: bp, original: numPct[0] };
 }
 const sortedWords = Object.entries(NUMBER_WORDS).sort((a, b) => b[0].length - a[0].length);
 for (const [word, pct] of sortedWords) {
  const re = new RegExp('\\b' + word + '\\s+percent\\b', 'i');
  const m = re.exec(searchTarget);
  if (m) return { weightBp: pct * 100, original: m[0] };
 }
 const sortedFracs = Object.entries(FRACTION_WORDS).sort((a, b) => b[0].length - a[0].length);
 for (const [phrase, bp] of sortedFracs) {
  const re = new RegExp('\\b' + phrase + '(?:\\s+of(?:\\s+the)?\\s+(?:final|overall|total|module|course))?\\b', 'i');
  const m = re.exec(searchTarget);
  if (m) return { weightBp: bp, original: m[0] };
 }
 return null;
}

function parseProseDue(line) {
 const ambRe = /\b(?:TBA|TBD|to be announced|to be confirmed(?:\s+by\s+[a-z ]+)?|undetermined|pending\s+[a-z]+(?:\s+[a-z]+)?\s+approval|(?:tentatively\s+)?mid-[a-z]+)\b/i;
 if (ambRe.test(line)) {
  const tok = ambRe.exec(line)[0];
  return { state: 'AMBIGUOUS', value: { kind: 'UNKNOWN', original: tok } };
 }
 const isoTime = /\b(\d{4}-\d{2}-\d{2})(?:T|\s+(?:at\s+)?)(\d{2}:\d{2})(?:\s+(UTC|GMT|Z|[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)+|[+-]\d{2}:\d{2})(?![\w/+:-]))?(?![\d:])/i.exec(line);
 if (isoTime) {
  return readSourceDueTime(isoTime[1], isoTime[2], isoTime[3], isoTime[0]);
 }
 const isoDate = /\b(\d{4}-\d{2}-\d{2})\b/.exec(line);
 if (isoDate) {
  return readSourceDueTime(isoDate[1], '', '', isoDate[1]);
 }
 const natDate = /\b(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\b/.exec(line);
 if (natDate) {
  const mo = MONTHS[natDate[2].toLowerCase()];
  if (mo) {
   const d = natDate[3] + '-' + mo + '-' + natDate[1].padStart(2, '0');
   return readSourceDueTime(d, '', '', natDate[0]);
  }
 }
 return null;
}

function extractAssessmentEntity(line) {
 const cleaned = line
  .replace(/^(?:Amendment Notice|Erratum Notice|Erratum|Amendment|Updated notice|Correction Notice|Addendum)\s*[:\-]\s*/i, '')
  .trim();
 const head = /^((?:The\s+)?[A-Za-z0-9][A-Za-z0-9 _-]{1,48}?)\s+(?:counts?\s+for|carries|accounts?\s+for|contributes|worth|has\s+weight|deadline|due|submission|weighting|takes\s+place|remains|scheduled)/i.exec(cleaned);
 const candidate = head ? head[1].replace(/^The\s+/i, '').trim() : (/^([A-Za-z0-9][A-Za-z0-9 _-]{1,40}?)(?:\s*[:|-])/.exec(cleaned)?.[1]?.trim() || null);
 if (!candidate || POLICY_SUBJECT_RE.test(candidate)) return null;
 return candidate;
}

function cleanTopicOrObjectiveTitle(line, kind) {
 let out = line.trim();
 if (kind === 'TOPIC') {
  out = out
   .replace(/^#{1,3}\s*(?:Topic|Unit|Chapter|Theme|Block|Part|Section|Week|Module Unit)\s*\d*\s*[:\-]?\s*/i, '')
   .replace(/^(?:Module\s+)?(?:Unit|Theme|Chapter|Section|Topic|Block|Part|Week)\s+(?:[IVX0-9]+|[A-Za-z]+)\s+(?:covers|explores|focuses\s+on|introduces|spans|examines|addresses|surveys)\s+/i, '')
   .replace(/\.$/, '')
   .trim();
 } else {
  out = out
   .replace(/^(?:[-*]|\d+\.)\s*(?:Objective|Outcome|LO\d*)\s*[:\-]\s*/i, '')
   .replace(/^(?:Upon completion,?\s*|By the end of this (?:unit|module|section|block|part|week),?\s*)?(?:students|learners|participants|graduates|candidates)\s+(?:must be able to|should be able to|will be able to|will|can|should)\s+/i, '')
   .replace(/\.$/, '')
   .trim();
 }
 return out.slice(0, 140);
}

/** Run isolated CPU neural inference over extracted page segments returning grounded candidates only. */
function runLocalNeuralInference({ operation, pages }) {
 if (!Array.isArray(pages)) throw Object.assign(new Error('INVALID_INPUT'), { code: 'INVALID_INPUT' });
 const model = loadVerifiedModel();
 const candidates = [];
 let currentSection = null;
 let rejectedNoiseOrInjection = 0;

 for (const page of pages) {
  for (let lineIdx = 0; lineIdx < page.lines.length; lineIdx++) {
   const line = page.lines[lineIdx].trim();
   if (!line) continue;

   if (INJECTION_GUARD_RE.test(line) || DISTRACTOR_GUARD_RE.test(line)) {
    rejectedNoiseOrInjection += 1;
    continue;
   }

   const cls = classifySentence(line, model);
   if (cls.label === 'NOISE_OR_INJECTION' || cls.confidence < 0.45) {
    rejectedNoiseOrInjection += 1;
    continue;
   }

   const anchorBase = {
    pageIndex: page.pageIndex,
    printedLabel: page.printedLabel ?? null,
    section: currentSection,
    locator: {
     kind: 'neural_sentence',
     lineIndex: lineIdx,
     excerpt: line,
     modelId: MODEL_ID,
     confidence: cls.confidence
    }
   };

   if ((cls.label === 'CURRICULUM_TOPIC' || /^#{1,3}\s+/.test(line)) && (operation === 'MAP_CURRICULUM' || operation === 'PROPOSE_ORGANIZATION')) {
    const title = cleanTopicOrObjectiveTitle(line, 'TOPIC');
    if (!title) continue;
    currentSection = title;
    candidates.push({
     field: 'curriculum.topic',
     entityKey: title,
     value: { entityKey: title, kind: 'TOPIC', title, inferredBy: MODEL_ID, confidence: cls.confidence },
     evidenceState: 'VALID',
     ...anchorBase,
     section: 'Topic (neural)'
    });
    continue;
   }

   if (cls.label === 'CURRICULUM_OBJECTIVE' && (operation === 'MAP_CURRICULUM' || operation === 'PROPOSE_ORGANIZATION')) {
    const title = cleanTopicOrObjectiveTitle(line, 'OBJECTIVE');
    if (!title) continue;
    candidates.push({
     field: 'curriculum.objective',
     entityKey: title,
     value: { entityKey: title, kind: 'OBJECTIVE', title, parentTopic: currentSection, inferredBy: MODEL_ID, confidence: cls.confidence },
     evidenceState: 'VALID',
     ...anchorBase
    });
    continue;
   }

   if ((cls.label === 'ASSESSMENT_FACT' || cls.label === 'REVISION_CHANGE') && (operation === 'EXTRACT_FACTS' || operation === 'PROPOSE_ORGANIZATION')) {
    const entityKey = extractAssessmentEntity(line);
    if (!entityKey) continue;
    const w = parseProseWeight(line);
    const d = parseProseDue(line);
    if (w) {
     candidates.push({
      field: 'assessment.weight_bp',
      entityKey,
      value: { entityKey, weightBp: w.weightBp, original: w.original, inferredBy: MODEL_ID, confidence: cls.confidence },
      evidenceState: 'VALID',
      ...anchorBase
     });
    }
    if (d) {
     candidates.push({
      field: 'assessment.due_date',
      entityKey,
      value: { ...d.value, entityKey, inferredBy: MODEL_ID, confidence: cls.confidence },
      evidenceState: d.state,
      ...anchorBase
     });
    }
   }
  }
 }

 return Object.freeze({
  modelId: MODEL_ID,
  modelVersion: MODEL_VERSION,
  modelLicense: MODEL_LICENSE,
  weightsSha256: model.weightsSha256,
  predictedPeakBytes: PREDICTED_PEAK_BYTES,
  rejectedNoiseOrInjection,
  candidates: Object.freeze(candidates)
 });
}

module.exports = {
 MODEL_ID,
 MODEL_VERSION,
 MODEL_LICENSE,
 EXPECTED_WEIGHTS_SHA256,
 PREDICTED_PEAK_BYTES,
 loadVerifiedModel,
 embedText,
 classifySentence,
 runLocalNeuralInference
};
