"use strict";
// P8 opt-in local AI organization UI: explicit consent/revocation, isolated CPU worker telemetry,
// mandatory offline rule/manual fallback, R0 enforcement, and EX-02 exploratory separation.

const { moduleSetupPreview } = require('../core/curriculum_records.cjs');

const ORG_ACTIONS = Object.freeze([
 'GrantAiConsent',
 'RevokeAiConsent',
 'RunRuleOrganization',
 'RequestOrganizationProposal',
 'CancelProposal',
 'StartOrganizationBatch',
 'CancelOrganizationBatch',
 'ReviewOrganizationAlignment',
 'ConfirmOrganizationSetup'
]);

const RULE_OPS = Object.freeze([
 { id: 'MAP_CURRICULUM', label: 'Map curriculum topics and objectives (offline rules)' },
 { id: 'PROPOSE_ORGANIZATION', label: 'Generate offline organization checklist (missing fields / coverage gaps)' }
]);

const AI_OPS = Object.freeze([
 { id: 'MAP_CURRICULUM', label: 'MAP_CURRICULUM (local CPU AI worker — reviewable candidates only)' },
 { id: 'EXTRACT_FACTS', label: 'EXTRACT_FACTS (local CPU AI worker — narrative dates/weights)' },
 { id: 'COMPARE_REVISIONS', label: 'COMPARE_REVISIONS (local CPU AI worker)' },
 { id: 'PROPOSE_ORGANIZATION', label: 'PROPOSE_ORGANIZATION (local CPU AI worker)' }
]);

function isOrganizationAction(action) {
 return ORG_ACTIONS.includes(action);
}

function batchCandidateUrl(batch, jobId, after = '') {
 const query = new URLSearchParams({ area: 'organisation', module: batch.moduleId, organizationBatch: batch.batchId, batchJob: jobId });
 if (after) query.set('afterCandidate', after);
 return '/?' + query;
}

function batchCandidatePage(a, q, batch) {
 const jobId = q.get('batchJob');
 const source = jobId && batch?.sources.find(item => item.jobId === jobId && item.candidateCount > 0);
 if (!source) return null;
 const after = q.get('afterCandidate') ?? '';
 const rows = a.candidatesWithAnchors(batch.moduleId, after, 51, jobId);
 const nextHref = rows.length === 51 ? batchCandidateUrl(batch, jobId, rows[49].id) : null;
 return {
  rows: rows.slice(0, 50), total: source.candidateCount, nextHref,
  firstHref: after ? batchCandidateUrl(batch, jobId) : null
 };
}

function alignmentHref(moduleId, batchId, page = 0) {
 return '/?' + new URLSearchParams({ area: 'organisation', module: moduleId, organizationBatch: batchId,
  alignment: String(page) });
}

const ALIGNMENT_LABELS = Object.freeze({
 PRESCRIBED_CHAPTER: 'Prescribed chapter', OPTIONAL_CHAPTER: 'Optional chapter',
 OBJECTIVE_EQUIVALENT: 'Equivalent objective', SUPPLEMENTARY_OBJECTIVE: 'Supplementary objective',
 UNMATCHED: 'No match found', AMBIGUOUS: 'Ambiguous match', EDITION_CONFLICT: 'Edition or revision conflict', SCOPE_CONFLICT: 'Conflicting reading requirements',
 EXPLICIT_CHAPTER_ID: 'Explicit chapter number', NORMALIZED_OBJECTIVE: 'Equivalent normalized wording',
 OBJECTIVE_TOKEN_OVERLAP: 'Close wording for review', CHAPTER_ID_COLLISION: 'The chapter number occurs in several books',
 CHAPTER_NOT_FOUND: 'No selected textbook contains the specified chapter', OBJECTIVE_NOT_ALIGNED: 'No grounded objective equivalent',
 COMPETING_REVISIONS_OR_EDITIONS: 'More than one edition or revision is in scope',
 CONTRADICTORY_READING_SCOPE: 'The same chapter is marked prescribed and optional',
 UNRESOLVED_READING_REFERENCE: 'The reading reference could not be resolved'
});

function alignmentPage(tx, query, batch) {
 if (!query.has('alignment') || !batch?.alignment) return null;
 const pageSize = 8;
 const asked = query.get('alignment');
 const page = /^\d{1,2}$/.test(asked) ? Number(asked) : 0;
 const start = page * pageSize;
 const { rows, totals, omittedRows, state, unlinkedChapterIds = [] } = batch.alignment;
 const evidenceFor = id => {
  const row = tx.academic.alignmentEvidence(batch.moduleId, id);
  if (!row) return null;
  return {
   id, revisionId: row.revision_id, anchorId: row.anchor_id, evidenceId: row.evidence_id,
   sourceTitle: tx.academic.source(row.source_id)?.title ?? 'Document',
   pageIndex: row.page_index, printedLabel: row.printed_label, rejected: row.review_state === 'REJECTED',
   label: JSON.parse(row.value_json).title, excerpt: JSON.parse(row.locator_json).excerpt
  };
 };
 return {
  state, totals, omittedRows, page,
  previousHref: page > 0 ? alignmentHref(batch.moduleId, batch.batchId, page - 1) : null,
  nextHref: start + pageSize < Math.max(rows.length, unlinkedChapterIds.length) ? alignmentHref(batch.moduleId, batch.batchId, page + 1) : null,
  unlinked: unlinkedChapterIds.slice(start, start + pageSize).map(evidenceFor).filter(Boolean),
  rows: rows.slice(start, start + pageSize).map((row, offset) => {
   const index = start + offset;
   return { ...row, index, label: ALIGNMENT_LABELS[row.kind], reason: ALIGNMENT_LABELS[row.basis],
    authority: evidenceFor(row.authorityId), materials: row.materialIds.map(evidenceFor).filter(Boolean),
    decision: tx.alignmentReview(batch.batchId, index) };
  })
 };
}

function setupHref(moduleId, batchId, receiptId = null) {
 const params = new URLSearchParams({ area: 'organisation', module: moduleId, organizationBatch: batchId, courseSetup: '1' });
 if (receiptId) params.set('setupReceipt', receiptId);
 return '/?' + params;
}

function readSetupPage(tx, query, batch) {
 if (query.get('courseSetup') !== '1' || !batch) return null;
 const receiptId = query.get('setupReceipt');
 if (receiptId && /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(receiptId)) {
  const receipt = tx.readReceipt(receiptId)?.result;
  if (receipt?.moduleId === batch.moduleId && receipt.batchId === batch.batchId && Array.isArray(receipt.items) && Array.isArray(receipt.edges)) {
   return { completed: { added: receipt.items.length, links: receipt.edges.length, excluded: receipt.excludedCount } };
  }
 }
 const plan = moduleSetupPreview(tx, batch);
 if (!plan) return null;
 const expectedVersions = tx.academic.curriculumBaseVersions('module', batch.moduleId);
 return { plan, context: { moduleId: plan.moduleId, batchId: plan.batchId, previewDigest: plan.digest, expectedVersions } };
}

function renderSetup(ui, setup, active) {
 if (!setup) return '';
 const { esc, form } = ui;
 const open = '<section aria-label="Curriculum setup"><h3>Curriculum setup</h3>';
 if (setup.completed) {
  return open + '<p role="status">Curriculum setup confirmed. ' + setup.completed.added + ' items and ' + setup.completed.links + ' links added.</p></section>';
 }
 const { plan, context } = setup;
 const issues = [
  [plan.flags.missingOutline, 'Choose a course outline to propose curriculum from stated scope.'],
  [plan.flags.incompleteSources, 'Some course documents have incomplete evidence.'],
  [plan.flags.competingOutlines, 'Competing revisions of a course outline were excluded.'],
  [plan.flags.incompatibleCandidates, 'Some candidate titles exceed the curriculum item limit.'],
  [plan.flags.existingItems, 'Existing or archived curriculum records were left in place.'],
  [plan.flags.omittedByLimit || plan.flags.evidenceLimitReached, 'The preview reached its processing limit.'],
  [plan.flags.alignmentPartial, 'Some alignment evidence remains unresolved or outside the preview.']
 ].filter(([show]) => show).map(([, label]) => '<p>' + esc(label) + '</p>').join('');
 const titles = new Map(plan.items.map(item => [item.candidateId, item.title]));
 const rows = plan.items.map(item => {
  const parents = plan.edges.filter(edge => edge.child === item.candidateId).map(edge => titles.get(edge.parent));
  return '<li><label><input type="checkbox" name="selectedId" value="' + esc(item.candidateId) + '" checked> ' +
   esc(item.kind) + ' / ' + esc(item.title) + '</label><p>' + esc(item.sourceTitle) +
   ' / page index ' + esc(item.pageIndex) + (item.printedLabel !== null ? ' / printed page ' + esc(item.printedLabel) : '') +
   ' / Anchor ' + esc(item.anchorId) + '</p>' +
   (parents.length ? '<p>Under ' + esc(parents.join(', ')) + '</p>' : '') +
   (item.supportingEvidenceIds.length ? '<p>' + item.supportingEvidenceIds.length + ' supporting source references</p>' : '') +
   '<blockquote>' + esc(item.excerpt) + '</blockquote></li>';
 }).join('');
 return open + '<p>' + plan.items.length + ' proposed items / ' + plan.edges.length + ' proposed links.</p>' +
  (!plan.scopeKnown ? '<p>Complete curriculum coverage is unknown.</p>' : '') + issues +
  (active && rows ? form('ConfirmOrganizationSetup', context,
   '<p>Keep the items you want. A link is added when both items are selected.</p><ul>' + rows + '</ul>' +
   '<label><input type="checkbox" name="confirmed" value="yes" required> Create the selected curriculum items and links</label>',
   'Confirm curriculum setup') : rows ? '<ul>' + rows + '</ul>' : '<p>No new curriculum items are supported by this batch.</p>') + '</section>';
}

function renderAlignment(ui, moduleId, batch, page, active) {
 if (!page) return '';
 const { esc, form, options } = ui;
 const evidence = item => item ? '<p><strong>' + esc(item.sourceTitle) + '</strong> / ' + esc(item.label) +
  (item.printedLabel !== null ? ' / printed page ' + esc(item.printedLabel) : '') +
  ' / page index ' + esc(item.pageIndex) +
  '<small> / Revision ' + esc(item.revisionId) + ' / Anchor ' + esc(item.anchorId) + '</small></p>' +
  (item.excerpt ? '<blockquote>' + esc(item.excerpt) + '</blockquote>' : '') : '';
 const rows = page.rows.map(row => {
  const context = { moduleId, batchId: batch.batchId, index: row.index, revision: row.decision?.revision ?? 0, page: page.page };
  const selectable = row.authority && !row.authority.rejected ? row.materials.filter(item => !item.rejected) : [];
  const decision = row.decision ? '<p>Review choice: ' + (row.decision.action === 'EXCLUDE' ? 'Excluded' :
   esc(row.materials.find(item => item.id === row.decision.materialId)?.label ?? 'Selected evidence')) + '</p>' : '';
  const select = selectable.length ? '<label>Source evidence to use<select name="materialId">' +
   options(selectable.map(item => ({ id: item.id, label: item.sourceTitle + ' / ' + item.label })), row.decision?.materialId) + '</select></label>' : '';
  return '<li><h4>' + esc(row.label) + '</h4><p>' + esc(row.reason) + '</p>' + evidence(row.authority) +
   row.materials.map(evidence).join('') + decision +
   (row.materialCount > row.materials.length ? '<p>Showing ' + row.materials.length + ' of ' + row.materialCount + ' alternatives.</p>' : '') +
   (active && select ? form('ReviewOrganizationAlignment', { ...context, action: 'SELECT' }, select, 'Use selected evidence') : '') +
   (active ? form('ReviewOrganizationAlignment', { ...context, action: 'EXCLUDE' }, '', 'Exclude this mapping') : '') + '</li>';
 });
 return '<section aria-label="Cross-source alignment"><h3>Cross-source alignment</h3>' +
  (page.totals ? '<p>' + page.totals.prescribed + ' prescribed chapter links / ' + page.totals.equivalents + ' objective matches / ' +
    page.totals.additionalCandidates + ' textbook chapters without a link</p>' : '') +
  (page.state === 'EVIDENCE_LIMIT' ? '<p>The selected sources exceed the comparison limit.</p>' :
   page.state === 'MISSING_SOURCE_ROLES' ? '<p>Select a course outline and learning material for comparison.</p>' :
   page.state === 'PARTIAL' ? '<p>Some evidence or proposed links could not be compared in this batch.</p>' : '') +
  (rows.length ? '<ul>' + rows.join('') + '</ul>' : '<p>No mapping records on this page.</p>') +
  (page.unlinked.length ? '<h4>Textbook chapters without a link</h4>' + page.unlinked.map(evidence).join('') : '') +
  (page.previousHref ? '<a href="' + esc(page.previousHref) + '">Previous mappings</a> ' : '') +
  (page.nextHref ? '<a href="' + esc(page.nextHref) + '">Next mappings</a>' : '') + '</section>';
}

function renderOrganization(a, q, ui, m, active) {
 const { esc, options, form } = ui;
 const section = (title, body) => '<section><h2>' + esc(title) + '</h2>' + body + '</section>';
 const ul = rows => (rows.length ? '<ul>' + rows.map(r => '<li>' + r + '</li>').join('') + '</ul>' : '<p class="muted">No records.</p>');

 const provider = ui.organization.provider;
 const activeConsent = a.activeAiConsent ? a.activeAiConsent(m.id, provider.id, provider.modelDigest) : null;

 const statusBanner =
  '<p role="status" class="status">' +
  'Local AI status: ' +
  (activeConsent
   ? 'Opted-in active (' + esc(provider.id) + '@' + esc(provider.version) + ' · License: ' + esc(provider.license) + ' · Consent: ' + esc(activeConsent.id) + ')'
   : 'Opt-in available (currently OFF — consent required)') +
  ' · Mandatory manual and deterministic rule-based organization active · R0 cost ($0.00) · Zero remote transfer · Confirmed facts cannot be mutated automatically.</p>' +
  '<p class="muted">Exploratory natural-language / conversational AI commands (EX-02) are not enabled and are evaluated separately.</p>';

 const sources = a.workspaceRead('sources', m.id, '', 50).filter(s => s.kind === 'DOCUMENT' && !s.archived);
 const revisions = [];
 for (const s of sources) {
  for (const r of a.revisionsForSource(s.id, m.id, '', 50)) {
   revisions.push({ id: r.id, recordedAt: r.recorded_at_ms, label: s.title + ' · Rev ' + r.id + ' (' + (r.effective_date ?? 'Unknown date') + ')' });
  }
 }
 const revOpts = [{ id: '', label: 'None (checklist / unconsented probe)' }, ...revisions];

 const consentForm = active
  ? activeConsent
   ? form(
      'RevokeAiConsent',
      { moduleId: m.id, consentId: activeConsent.id },
      '<label><input type="checkbox" name="confirmed" value="yes" required> Revoke local AI consent for ' + esc(provider.id) + '</label>',
      'Revoke local AI consent'
     )
   : form(
      'GrantAiConsent',
      { moduleId: m.id },
      '<label><input type="checkbox" name="confirmed" value="yes" required> Grant opt-in offline local AI consent (' +
       esc(provider.id) +
       ' · digest ' +
       esc(provider.modelDigest.slice(0, 12)) +
       ' · license ' +
       esc(provider.license) +
       ' · R0 offline CPU worker &lt; 250 MB target)</label>',
      'Grant local AI consent'
     )
  : '';

 const aiForm = active
  ? form(
     'RequestOrganizationProposal',
     { moduleId: m.id, consentId: activeConsent?.id ?? '' },
     '<label for="org-ai-op">Local AI operation (candidate-only isolated worker)</label><select id="org-ai-op" name="operation">' +
      options(AI_OPS, 'MAP_CURRICULUM') +
      '</select>' +
      '<label for="org-ai-rev">Staged document revision for local AI inference</label><select id="org-ai-rev" name="sourceRevisionId">' +
      options(revOpts, revisions[0]?.id ?? '') +
      '</select>',
     'Run local AI organization'
    )
  : '';

 const roleOptions = [
  { id: 'AUTO', label: 'Detect automatically' }, { id: 'COURSE_OUTLINE', label: 'Course outline or Tutorial Letter 101' },
  { id: 'TEXTBOOK', label: 'Textbook' }, { id: 'STUDY_GUIDE', label: 'Study guide' },
  { id: 'SUPPLEMENTARY', label: 'Supplementary material' }, { id: 'UNKNOWN', label: 'Unknown' }
 ];
 const batchOptions = revisions.toSorted((a, b) => b.recordedAt - a.recordedAt).slice(0, 100);
 const batchForm = active && activeConsent && batchOptions.length
  ? form(
     'StartOrganizationBatch',
     { moduleId: m.id, consentId: activeConsent.id },
     '<fieldset><legend>Document revisions to analyze (up to 20)</legend>' +
      '<p>Choose any available course documents. Correct a role before starting, or leave automatic detection enabled.</p>' +
      (revisions.length > batchOptions.length ? '<p>The 100 most recent revisions are shown for batch analysis.</p>' : '') +
      batchOptions.map(r => '<div><label><input type="checkbox" name="sourceRevisionId" value="' + esc(r.id) +
       '"> ' + esc(r.label) + '</label><label>Role for ' + esc(r.label) +
       '<select name="role.' + esc(r.id) + '">' + options(roleOptions, 'AUTO') + '</select></label></div>').join('') +
      '</fieldset>',
     'Analyze selected documents'
    )
  : '';
 const batch = ui.organization.batch;
 const revisionLabels = new Map(revisions.map(r => [r.id, r.label]));
 const finished = batch?.sources.filter(source => !['RUNNING', 'QUEUED'].includes(source.state)).length;
 const batchSummary = batch?.moduleId === m.id
  ? '<section aria-label="Document analysis results"><h3>Document analysis results</h3>' +
    '<p role="status">' + esc(batch.state) + ' / ' + finished + '/' + batch.sources.length + ' revisions accounted for</p>' +
    '<p><a href="' + esc('/?area=organisation&module=' + encodeURIComponent(m.id) + '&organizationBatch=' + encodeURIComponent(batch.batchId)) +
    '">Refresh progress and suggestions</a></p>' +
    (batch.state === 'RUNNING' ? form('CancelOrganizationBatch', { moduleId: m.id, batchId: batch.batchId }, '', 'Cancel document analysis') : '') +
    ul(batch.sources.map(source => esc(revisionLabels.get(source.revisionId) ?? source.revisionId) +
     ' / ' + esc(roleOptions.find(option => option.id === source.role)?.label ?? 'Unknown') +
     (source.roleBasis === 'SOURCE_TITLE' ? ' (suggested from title)' : source.roleBasis === 'USER' ? ' (chosen)' : '') +
     ' / ' + esc(source.state.replaceAll('_', ' ')) + ' / ' + source.candidateCount + ' reviewable suggestions' +
     (source.coverage?.totalPages != null ? ' / ' + (source.coverage.pagesRead ?? 0) + '/' + source.coverage.totalPages + ' pages inspected' : '') +
     (source.coverage?.pagesWithText != null && source.coverage.pagesWithText < (source.coverage.pagesRead ?? 0)
      ? ' / ' + source.coverage.pagesWithText + ' pages with usable text' : '') +
     (source.coverage?.oversizedPages ? ' / ' + source.coverage.oversizedPages + ' pages exceeded the page limit' : '') +
     (source.coverage?.unreadableLines ? ' / ' + source.coverage.unreadableLines + ' lines could not be inspected' : '') +
     (source.coverage?.omittedCandidates ? ' / ' + source.coverage.omittedCandidates + ' suggestions beyond the result limit' : '') +
     (source.candidateCount ? ' <a href="' + esc(batchCandidateUrl(batch, source.jobId)) + '">Browse source suggestions</a>' : '') +
     (source.failureCode ? ' / ' + esc(source.failureCode.replaceAll('_', ' ')) : ''))) + '</section>'
  : '';

 const ruleForm = active
  ? form(
     'RunRuleOrganization',
     { moduleId: m.id },
     '<label for="org-rule-op">Offline rule fallback operation (zero model required)</label><select id="org-rule-op" name="operation">' +
      options(RULE_OPS, 'MAP_CURRICULUM') +
      '</select>' +
      '<label for="org-rule-rev">Staged document revision for offline rules</label><select id="org-rule-rev" name="sourceRevisionId">' +
      options(revOpts, revisions[0]?.id ?? '') +
      '</select>',
     'Run offline rule-based organization'
    )
  : '';

 const jobs = a.listExtractionJobs(m.id, '', 50).filter(j => j.adapter_version.startsWith(provider.id));
 const jobsHtml = jobs.length
  ? ul(
     jobs.map(j => {
      let lim = {};
      try { lim = JSON.parse(j.limits_json); } catch {}
      const tel = lim.telemetry;
      const rssBytes = tel?.peakObservedWorkerRssBytes || tel?.workerPeakRssBytes;
      const rssMb = rssBytes ? (rssBytes / 1_000_000).toFixed(1) + ' MB RSS' : 'N/A';
      const latMs = tel?.inferenceMs !== undefined ? String(tel.inferenceMs) + ' ms infer' : '';
      return (
       'Worker job ' +
       esc(j.id) +
       ' · Adapter: ' +
       esc(j.adapter_version) +
       ' · State: <strong>' +
       esc(j.state) +
       '</strong>' +
       (lim.reaped ? ' · OS PID reaped' : '') +
       (tel ? ' · ' + esc(rssMb) + (latMs ? ' · ' + esc(latMs) : '') : '') +
       ' · Cost $0.00' +
       (j.state === 'RUNNING' && j.adapter_version === provider.id + '@' + provider.version
        ? form('CancelProposal', { moduleId: m.id, jobId: j.id }, '', 'Cancel local AI run') : '')
      );
     })
    )
  : '<p class="muted">No local AI worker runs recorded yet.</p>';

 const candidatePage = batchCandidatePage(a, q, batch);
 const orgCandidates = (candidatePage?.rows ?? a.candidatesWithAnchors(m.id, '', 50))
  .filter(c => c.field.startsWith('curriculum.') || c.field.startsWith('assessment.') || c.field === 'organization.checklist' || c.field === 'document.text_layer');
 const candList = ul(
  orgCandidates.map(c => {
   let label = c.field;
   let meta = '';
   let excerpt = '';
   try {
    const locator = JSON.parse(c.locator_json);
    if (locator.kind === 'structured_curriculum_line') {
     excerpt = [locator.headingExcerpt, locator.excerpt, ...(locator.continuations ?? []).map(part => part.excerpt)].filter(Boolean).join(' ');
    }
    const v = JSON.parse(c.value_json);
    label = String(v.title ?? v.entityKey ?? c.field);
    if (v.interpretation) meta = v.interpretation === 'SOURCE_STATED' ? ' / Stated in the source' : ' / Inferred from a heading';
    else if (v.inferredBy) meta = ' · Inferred by: ' + v.inferredBy + (v.confidence !== undefined ? ' (conf ' + v.confidence + ')' : '');
   } catch {}
   return (
    '<strong>' +
    esc(label) +
    '</strong> (' +
    esc(c.field) +
    ')' +
    esc(meta) +
    ' · Evidence: ' +
    esc(c.evidence_state) +
    ' · Review state: <strong>' +
    esc(c.review_state) +
    '</strong> · Revision ' +
    esc(c.revision_id) +
    ' · Page index ' +
    esc(c.page_index === null ? 'None' : String(c.page_index)) +
    ' · Printed label ' +
    esc(c.printed_label ?? 'None') + (excerpt ? '<blockquote>' + esc(excerpt) + '</blockquote>' : '')
   );
  })
 );

 const focused=q.get('area')==='documents';
 const controls=focused?'<div class="organization-actions"><div><h3>Local neural organisation</h3>'+aiForm+'</div><div><h3>Offline rules</h3>'+ruleForm+'</div></div>':aiForm+ruleForm;
 const activity=focused?'<details class="diagnostic-disclosure"><summary>Worker runs and resource measurements</summary>'+jobsHtml+'</details>':'<h3>Isolated local AI worker runs</h3>'+jobsHtml;
 return section(
  'Organization assistant and local AI opt-in (ADR-080)',
  statusBanner +
   consentForm +
   controls +
   batchForm +
   batchSummary +
   (batch?.alignment ? '<p><a href="' + esc(alignmentHref(m.id, batch.batchId)) + '">Review cross-source alignment</a></p>' : '') +
   renderAlignment(ui, m.id, batch, ui.organization.alignmentPage, active) +
   (batch && ['SUCCEEDED','PARTIAL'].includes(batch.state) ? '<p><a href="' + esc(setupHref(m.id,batch.batchId)) + '">Preview curriculum setup</a></p>' : '') +
   renderSetup(ui, ui.organization.setupPage, active) +
   activity +
   '<h3>Organization and fallback candidates (review required)</h3>' +
   (candidatePage ? '<p>Showing ' + candidatePage.rows.length + ' suggestions on this page of ' + candidatePage.total + '.</p>' : '') +
   candList +
   (candidatePage?.firstHref ? '<a href="' + esc(candidatePage.firstHref) + '">First suggestions</a> ' : '') +
   (candidatePage?.nextHref ? '<a href="' + esc(candidatePage.nextHref) + '">Next suggestions</a>' : '')
 );
}

module.exports = {
 isOrganizationAction,
 batchCandidatePage,
 alignmentPage,
 alignmentHref,
 readSetupPage,
 setupHref,
 renderOrganization
};
