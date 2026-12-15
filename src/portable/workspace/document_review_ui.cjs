"use strict";
// P5-M05 integrated portable source review UI rendering and form handling; no filesystem path exposure.

const DOC_ACTIONS = Object.freeze(['ImportDocument', 'StartExtraction', 'ReviewCandidate', 'ReopenCandidate']);

function isDocumentAction(action) {
 return DOC_ACTIONS.includes(action);
}

function formatCandidateValue(valueJson) {
 try {
  const v = JSON.parse(valueJson);
  if (typeof v.weightBp === 'number') {
   return (v.weightBp / 100).toFixed(2).replace(/\.?0+$/, '') + '% (' + v.weightBp + ' bp)';
  }
  if (v.kind === 'DATE_ONLY' && v.date) return v.date + ' (date-only)';
  if (v.kind === 'INSTANT' && v.utcMs !== undefined) return new Date(v.utcMs).toISOString() + (v.zoneIfKnown ? ' [' + v.zoneIfKnown + ']' : '');
  if (v.kind === 'LOCAL_UNRESOLVED') return (v.date || v.sourceDate || '') + ' ' + (v.localTime || '') + ' (unresolved time/zone)';
  if (v.kind === 'UNKNOWN') return 'Unknown (' + (v.original || 'missing') + ')';
  if (v.kind === 'IMAGE_ONLY_UNSUPPORTED') return 'Image-only PDF without extractable text layer';
  return String(v.original ?? valueJson);
 } catch {
  return String(valueJson);
 }
}

function excerptFromLocator(locatorJson) {
 try {
  const loc = JSON.parse(locatorJson);
  if (typeof loc.excerpt === 'string' && loc.excerpt) return loc.excerpt;
  if (typeof loc.raw === 'string' && loc.raw) return loc.raw;
  if (typeof loc.reason === 'string' && loc.reason) return loc.reason;
  return null;
 } catch {
  return null;
 }
}

function jobMeta(limitsJson) {
 try {
  const obj = JSON.parse(limitsJson);
  return obj && typeof obj === 'object' ? obj : {};
 } catch {
  return {};
 }
}

function renderDocumentReview(a, q, ui, m, active) {
 const { esc, link, input, options, form } = ui;
 const section = (title, body) => '<section><h2>' + esc(title) + '</h2>' + body + '</section>';
 const ul = rows => (rows.length ? '<ul>' + rows.map(r => '<li>' + r + '</li>').join('') + '</ul>' : '<p class="muted">No records.</p>');

 const sources = a.workspaceRead('sources', m.id, '', 50);
 const docSources = sources.filter(s => s.kind === 'DOCUMENT' && !s.archived);
 const handles = ui.documents.listHandles();

 const sourceListHtml = ul(
  sources.map(s => {
   const revs = s.kind === 'DOCUMENT' ? a.revisionsForSource(s.id, m.id, '', 50) : [];
   return esc(s.title) + ' (' + esc(s.kind) + ')' + (revs.length ? ' · ' + revs.length + ' revision(s)' : '');
  })
 );

 const registerForm = active
  ? form('RegisterSource', { moduleId: m.id }, input('title', 'Source title', '', 'text', true), 'Register logical source')
  : '';
 const availableSources = a.list('academic_source', '', 50);
 const associateForm =
  active && availableSources.length
   ? form(
      'AssociateSource',
      { moduleId: m.id },
      '<label for="source-association">Source to associate</label><select id="source-association" name="sourceId">' +
       options(availableSources.map(s => ({ id: s.id, label: s.title }))) +
       '</select>',
      'Associate source'
     )
   : '';

 const importForm =
  active && docSources.length && handles.length
   ? form(
      'ImportDocument',
      { moduleId: m.id },
      '<label for="doc-import-source">Document source</label><select id="doc-import-source" name="sourceId">' +
       options(docSources.map(s => ({ id: s.id, label: s.title }))) +
       '</select>' +
       '<label for="doc-import-handle">Staged document selection</label><select id="doc-import-handle" name="fileSelectionHandle">' +
       options(handles.map(h => ({ id: h.handle, label: h.label }))) +
       '</select>' +
       input('effectiveDate', 'Effective date (optional)', '', 'date'),
      'Import staged document'
     )
   : active
     ? '<p class="muted">Register/associate a DOCUMENT source and stage a file selection handle to import.</p>'
     : '';

 let body = section(
  'Academic sources and private document import',
  sourceListHtml +
   registerForm +
   associateForm +
   importForm +
   '<small>Private staged selection handles only; filesystem paths are never exposed to the workspace.</small>'
 );

 // Revisions + Extraction Jobs
 const revisionArticles = [];
 for (const s of docSources) {
  const revs = a.revisionsForSource(s.id, m.id, '', 50);
  for (const r of revs) {
   revisionArticles.push(
    '<article><h3>' +
     esc(s.title) +
     ' · Revision ' +
     esc(r.id) +
     '</h3><p>Effective date: ' +
     esc(r.effective_date ?? 'Unknown') +
     ' · Previous: ' +
     esc(r.previous_id ?? 'None') +
     '</p>' +
     (active ? form('StartExtraction', { moduleId: m.id, sourceRevisionId: r.id }, '', 'Run bounded extraction') : '') +
     '</article>'
   );
  }
 }

 const jobs = a.listExtractionJobs(m.id, '', 20);
 const candidates = a.candidatesWithAnchors(m.id, '', 50);
 const hasFallbackCondition =
  jobs.some(j => ['FAILED', 'CANCELLED', 'TIMED_OUT'].includes(j.state)) ||
  candidates.some(c => c.evidence_state === 'UNSUPPORTED');

 const fallbackCallout = hasFallbackCondition
  ? '<p role="status" class="status">Manual fallback recommended: review unsupported, timed out, cancelled, or failed extraction manually in the <a href="#manual-assessment-fallback">Assessments</a> section. Prior confirmed assessments were not modified.</p>'
  : '';

 const jobsHtml = ul(
  jobs.map(j => {
   const meta = jobMeta(j.limits_json);
   return (
    'Job ' +
    esc(j.id) +
    ' · State: <strong>' +
    esc(j.state) +
    '</strong> · Attempt ' +
    esc(String(j.attempt)) +
    ' · Revision ' +
    esc(j.revision_id) +
    (meta.failureCode ? ' · Code: ' + esc(meta.failureCode) : '') +
    (meta.manualFallbackRequired ? ' · Manual fallback required' : '')
   );
  })
 );

 body += section(
  'Source revisions and bounded extraction',
  (revisionArticles.length ? revisionArticles.join('') : '<p class="muted">No imported revisions yet.</p>') +
   fallbackCallout +
   '<h3>Extraction jobs</h3>' +
   jobsHtml
 );

 // Evidence-backed candidate review
 const candHtml = candidates.length
  ? candidates
     .map(c => {
      const valueText = formatCandidateValue(c.value_json);
      const excerpt = excerptFromLocator(c.locator_json);
      const anchorSummary =
       'Revision ' +
       c.revision_id +
       ' · Page index ' +
       (c.page_index === null ? 'None' : String(c.page_index)) +
       ' · Printed label ' +
       (c.printed_label ?? 'None') +
       (c.section ? ' · Section ' + c.section : '');

      let actionHtml = '';
      if (active && c.review_state === 'PENDING') {
       const decisionOpts = [
        ...(c.evidence_state === 'VALID' ? [{ id: 'CONFIRM_FOR_REVIEW', label: 'Confirm for review' }] : []),
        { id: 'REJECT', label: 'Reject' },
        { id: 'KEEP_UNKNOWN', label: 'Keep unknown' }
       ];
       actionHtml = form(
        'ReviewCandidate',
        { moduleId: m.id, candidateId: c.id },
        '<label for="decision-' +
         esc(c.id) +
         '">Review decision</label><select id="decision-' +
         esc(c.id) +
         '" name="decision">' +
         options(decisionOpts, decisionOpts[0].id) +
         '</select>' +
         input('rationale', 'Review rationale (optional)', '', 'text', false),
        'Save review decision'
       );
      } else if (active && c.review_state !== 'PENDING') {
       actionHtml = form('ReopenCandidate', { moduleId: m.id, candidateId: c.id }, '', 'Reopen candidate');
      }

      return (
       '<article><h3>Candidate: ' +
       esc(c.field) +
       ' · ' +
       esc(c.evidence_state) +
       '</h3><dl><dt>Candidate value</dt><dd>' +
       esc(valueText) +
       '</dd><dt>Evidence state</dt><dd>' +
       esc(c.evidence_state) +
       '</dd><dt>Review state</dt><dd>' +
       esc(c.review_state) +
       '</dd><dt>Source anchor</dt><dd>' +
       esc(anchorSummary) +
       '</dd><dt>Source excerpt</dt><dd>' +
       esc(excerpt ?? 'None') +
       '</dd></dl>' +
       actionHtml +
       '</article>'
      );
     })
     .join('')
  : '<p class="muted">No extracted candidates yet.</p>';

 body += section(
  'Evidence-backed candidate review (not confirmed)',
  '<p role="status">Candidates are unconfirmed evidence only; confirmed academic assessments are never changed automatically.</p>' + candHtml
 );

 return body;
}

module.exports = {
 isDocumentAction,
 renderDocumentReview
};
