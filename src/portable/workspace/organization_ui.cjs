"use strict";
// P8-M03 accessible organization assistant, disabled optional-AI policy banner, and offline rule-based fallback UI.
// Zero script tags, zero remote transfer, zero paid fallback, EX-02 explicitly separated, and candidate-only output.

const ORG_ACTIONS = Object.freeze([
 'RunRuleOrganization',
 'RequestOrganizationProposal',
 'CancelProposal'
]);

const RULE_OPS = Object.freeze([
 { id: 'MAP_CURRICULUM', label: 'Map curriculum topics and objectives (offline rules from staged revision)' },
 { id: 'PROPOSE_ORGANIZATION', label: 'Generate offline organization checklist (missing fields / coverage gaps)' }
]);

const AI_OPS = Object.freeze([
 { id: 'MAP_CURRICULUM', label: 'MAP_CURRICULUM (disabled)' },
 { id: 'EXTRACT_FACTS', label: 'EXTRACT_FACTS (disabled)' },
 { id: 'COMPARE_REVISIONS', label: 'COMPARE_REVISIONS (disabled)' },
 { id: 'PROPOSE_ORGANIZATION', label: 'PROPOSE_ORGANIZATION (disabled)' }
]);

function isOrganizationAction(action) {
 return ORG_ACTIONS.includes(action);
}

function renderOrganization(a, q, ui, m, active) {
 const { esc, options, form } = ui;
 const section = (title, body) => '<section><h2>' + esc(title) + '</h2>' + body + '</section>';
 const ul = rows => (rows.length ? '<ul>' + rows.map(r => '<li>' + r + '</li>').join('') + '</ul>' : '<p class="muted">No records.</p>');

 const statusBanner =
  '<p role="status" class="status">' +
  'Optional AI provider: Disabled (not admitted under ADR-079) · Offline manual and deterministic rule-based organization active · R0 cost · Zero remote transfer · Confirmed facts cannot be mutated automatically.' +
  '</p><p class="muted">Exploratory natural-language / conversational AI commands (EX-02) are not enabled and are evaluated separately.</p>';

 const sources = a.workspaceRead('sources', m.id, '', 50).filter(s => s.kind === 'DOCUMENT' && !s.archived);
 const revisions = [];
 for (const s of sources) {
  for (const r of a.revisionsForSource(s.id, m.id, '', 50)) {
   revisions.push({ id: r.id, label: s.title + ' · Rev ' + r.id + ' (' + (r.effective_date ?? 'Unknown date') + ')' });
  }
 }
 const revOpts = [{ id: '', label: 'None (checklist only)' }, ...revisions];

 const ruleForm = active
  ? form(
     'RunRuleOrganization',
     { moduleId: m.id },
     '<label for="org-rule-op">Offline rule operation</label><select id="org-rule-op" name="operation">' +
      options(RULE_OPS, 'MAP_CURRICULUM') +
      '</select>' +
      '<label for="org-rule-rev">Staged document revision</label><select id="org-rule-rev" name="sourceRevisionId">' +
      options(revOpts, revisions[0]?.id ?? '') +
      '</select>',
     'Run offline rule-based organization'
    )
  : '';

 const disabledAiForm = active
  ? form(
     'RequestOrganizationProposal',
     { moduleId: m.id },
     '<label for="org-ai-op">Optional AI operation (disabled by policy)</label><select id="org-ai-op" name="operation">' +
      options(AI_OPS, 'MAP_CURRICULUM') +
      '</select>',
     'Attempt optional AI proposal (disabled)'
    )
  : '';

 const ruleCandidates = a
  .candidatesWithAnchors(m.id, '', 50)
  .filter(c => c.field.startsWith('curriculum.') || c.field === 'organization.checklist' || c.field === 'document.text_layer');
 const candList = ul(
  ruleCandidates.map(c => {
   let label = c.field;
   try {
    const v = JSON.parse(c.value_json);
    label = String(v.title ?? v.entityKey ?? c.field);
   } catch {}
   return (
    '<strong>' +
    esc(label) +
    '</strong> (' +
    esc(c.field) +
    ') · Evidence: ' +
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

 return section(
  'Organization assistant and optional AI policy',
  statusBanner + ruleForm + disabledAiForm + '<h3>Offline rule-based candidates (review required)</h3>' + candList
 );
}

module.exports = {
 isOrganizationAction,
 renderOrganization
};
