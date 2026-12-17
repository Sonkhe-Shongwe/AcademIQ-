"use strict";
// Deterministic, persistent 9-category classification for AcademIQ calendar entities.
// Keeps event category orthogonal to lifecycle states (PLANNED, COMPLETED, MISSED, LOCKED, CANCELLED, AWAITING_APPROVAL).

const CATEGORIES = Object.freeze([
 'LECTURE',
 'TUTORIAL',
 'STUDY',
 'ASSIGNMENT',
 'DEADLINE',
 'EXAM',
 'PERSONAL',
 'AI_PROPOSED',
 'OTHER'
]);

const COMMITMENT_CATEGORIES = Object.freeze([
 'LECTURE',
 'TUTORIAL',
 'EXAM',
 'PERSONAL',
 'ASSIGNMENT',
 'STUDY',
 'OTHER'
]);

const TAG_RE = /^\[(LECTURE|TUTORIAL|STUDY|ASSIGNMENT|DEADLINE|EXAM|PERSONAL|OTHER)\]\s+(.+)$/i;

function stripCategoryTag(rawLabel) {
 const raw = String(rawLabel ?? '').trim();
 const m = raw.match(TAG_RE);
 if (!m) return { tag: null, clean: raw };
 const tag = m[1].toUpperCase();
 return { tag: CATEGORIES.includes(tag) ? tag : null, clean: m[2].trim() };
}

function inferCategoryFromText(text) {
 const s = String(text ?? '').toLowerCase();
 if (/\b(lecture|seminar|colloquium|class)\b/.test(s)) return 'LECTURE';
 if (/\b(tutorial|lab|practical|workshop|studio|recitation)\b/.test(s)) return 'TUTORIAL';
 if (/\b(exam|test|midterm|quiz|viva|sitting|final paper)\b/.test(s)) return 'EXAM';
 if (/\b(deadline|due|submission|hand-in|handin)\b/.test(s)) return 'DEADLINE';
 if (/\b(assignment|project|coursework|essay|report|deliverable|thesis|dissertation|brief)\b/.test(s)) return 'ASSIGNMENT';
 if (/\b(gym|athletics|personal|commute|doctor|clinic|family|shift|break|lunch|dinner|recovery|sport)\b/.test(s)) return 'PERSONAL';
 if (/\b(study|revision|revise|reading|flashcard|practice|prep)\b/.test(s)) return 'STUDY';
 return 'OTHER';
}

function parseCommitmentLabel(rawLabel) {
 const { tag, clean } = stripCategoryTag(rawLabel);
 if (tag) {
  return {
   category: tag,
   cleanLabel: clean || String(rawLabel ?? '').trim(),
   classificationSource: 'PERSISTED'
  };
 }
 return {
  category: inferCategoryFromText(clean),
  cleanLabel: clean,
  classificationSource: 'RULE_INFERRED'
 };
}

function encodeCommitmentLabel(label, category) {
 const { clean } = stripCategoryTag(label);
 const base = clean || String(label ?? '').trim();
 const cat = typeof category === 'string' ? category.trim().toUpperCase() : '';
 if (!cat || !COMMITMENT_CATEGORIES.includes(cat)) {
  return Array.from(base).slice(0, 160).join('');
 }
 const prefix = `[${cat}] `;
 const maxBase = 160 - Array.from(prefix).length;
 const clipped = Array.from(base).slice(0, Math.max(1, maxBase)).join('');
 return prefix + clipped;
}

function classifySession(session, task, assessment) {
 if (session?.isProposal) {
  return { category: 'AI_PROPOSED', classificationSource: 'SOLVER_PROPOSAL' };
 }
 const kind = assessment?.revision?.kind ?? null;
 if (kind === 'exam') {
  return { category: 'STUDY', classificationSource: 'DERIVED_FROM_EXAM_TASK' };
 }
 if (kind === 'assignment' || kind === 'project') {
  return { category: 'ASSIGNMENT', classificationSource: 'DERIVED_FROM_ASSESSMENT' };
 }
 if (kind === 'practical') {
  return { category: 'TUTORIAL', classificationSource: 'DERIVED_FROM_ASSESSMENT' };
 }
 const title = task?.title ?? '';
 if (/\b(assignment|project|essay|report|deliverable|brief|implementation|lab)\b/i.test(title)) {
  return { category: /\blab\b/i.test(title) ? 'TUTORIAL' : 'ASSIGNMENT', classificationSource: 'RULE_INFERRED' };
 }
 if (session?.taskId === null && session?.moduleId === null) {
  return { category: 'OTHER', classificationSource: 'DEFAULT_INDEPENDENT' };
 }
 return { category: 'STUDY', classificationSource: 'DEFAULT_SESSION' };
}

function classifyDeadline(assessment) {
 if (assessment?.revision?.kind === 'exam') {
  return { category: 'EXAM', classificationSource: 'PERSISTED_ASSESSMENT_KIND' };
 }
 return { category: 'DEADLINE', classificationSource: 'PERSISTED_ASSESSMENT_KIND' };
}

module.exports = {
 CATEGORIES,
 COMMITMENT_CATEGORIES,
 parseCommitmentLabel,
 encodeCommitmentLabel,
 classifySession,
 classifyDeadline
};
