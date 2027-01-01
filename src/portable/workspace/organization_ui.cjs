"use strict";
// P8 opt-in local AI organization UI: explicit consent/revocation, isolated CPU worker telemetry,
// mandatory offline rule/manual fallback, R0 enforcement, and EX-02 exploratory separation.

const ORG_ACTIONS = Object.freeze([
 'GrantAiConsent',
 'RevokeAiConsent',
 'RunRuleOrganization',
 'RequestOrganizationProposal',
 'CancelProposal',
 'StartOrganizationBatch',
 'CancelOrganizationBatch'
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
    '<p role="status">' + esc(batch.state) + ' ? ' + finished + '/' + batch.sources.length + ' revisions accounted for</p>' +
    '<p><a href="' + esc('/?area=organisation&module=' + encodeURIComponent(m.id) + '&organizationBatch=' + encodeURIComponent(batch.batchId)) +
    '">Refresh progress and suggestions</a></p>' +
    (batch.state === 'RUNNING' ? form('CancelOrganizationBatch', { moduleId: m.id, batchId: batch.batchId }, '', 'Cancel document analysis') : '') +
    ul(batch.sources.map(source => esc(revisionLabels.get(source.revisionId) ?? source.revisionId) +
     ' ? ' + esc(roleOptions.find(option => option.id === source.role)?.label ?? 'Unknown') +
     (source.roleBasis === 'SOURCE_TITLE' ? ' (suggested from title)' : source.roleBasis === 'USER' ? ' (chosen)' : '') +
     ' ? ' + esc(source.state.replaceAll('_', ' ')) + ' ? ' + source.candidateCount + ' reviewable suggestions' +
     (source.failureCode ? ' ? ' + esc(source.failureCode.replaceAll('_', ' ')) : ''))) + '</section>'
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

 const orgCandidates = a
  .candidatesWithAnchors(m.id, '', 50)
  .filter(c => c.field.startsWith('curriculum.') || c.field.startsWith('assessment.') || c.field === 'organization.checklist' || c.field === 'document.text_layer');
 const candList = ul(
  orgCandidates.map(c => {
   let label = c.field;
   let meta = '';
   try {
    const v = JSON.parse(c.value_json);
    label = String(v.title ?? v.entityKey ?? c.field);
    if (v.inferredBy) meta = ' · Inferred by: ' + v.inferredBy + (v.confidence !== undefined ? ' (conf ' + v.confidence + ')' : '');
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
    esc(c.printed_label ?? 'None')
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
   activity +
   '<h3>Organization and fallback candidates (review required)</h3>' +
   candList
 );
}

module.exports = {
 isOrganizationAction,
 renderOrganization
};
