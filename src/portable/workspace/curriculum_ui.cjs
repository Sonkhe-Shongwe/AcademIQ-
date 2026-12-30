"use strict";
// P7-M03..M04 accessible keyboard curriculum outline, shared-edge DAG tree, and revision/coverage UI.
// No script tags, no raw paths, no mastery/grade fabrication, and EX-01 explicitly omitted/separated.

const CURRICULUM_ACTIONS = Object.freeze([
 'CreateCurriculumItem',
 'LinkCurriculumItems',
 'RecordCoverage',
 'PreviewCurriculumRevision',
 'ConfirmCurriculumRevision',
 'RejectCurriculumRevision',
 'ArchiveCurriculumItem',
 'RestoreCurriculumItem'
]);

function sourceTopic(candidate) {
 if (candidate?.field !== 'curriculum.topic' || candidate.origin !== 'SOURCE' || candidate.evidence_state !== 'VALID' ||
     !candidate.evidence_id || !candidate.anchor_id || !['PENDING', 'CONFIRMED_FOR_REVIEW'].includes(candidate.review_state)) return null;
 const value = JSON.parse(candidate.value_json);
 const title = value?.kind === 'TOPIC' && typeof value.title === 'string' ? value.title.trim() : '';
 return title && title.length <= 160 ? { id: candidate.id, title, evidenceId: candidate.evidence_id, revisionId: candidate.revision_id,
  sourceId: candidate.source_id, printedLabel: candidate.printed_label, pageIndex: candidate.page_index } : null;
}

const ITEM_KINDS = Object.freeze([
 { id: 'OBJECTIVE', label: 'Objective' },
 { id: 'TOPIC', label: 'Topic' },
 { id: 'CHAPTER', label: 'Chapter' },
 { id: 'UNIT', label: 'Unit' },
 { id: 'CONCEPT', label: 'Concept' }
]);

const ORIGINS = Object.freeze([
 { id: 'MANUAL', label: 'Manual' },
 { id: 'SOURCE', label: 'Source-linked (evidence required)' }
]);

const COVERAGE_STATES = Object.freeze([
 { id: 'NOT_STARTED', label: 'Not started' },
 { id: 'IN_PROGRESS', label: 'In progress' },
 { id: 'COVERED', label: 'Covered' }
]);

function isCurriculumAction(action) {
 return CURRICULUM_ACTIONS.includes(action);
}

function formatProvenance(rev) {
 if (!rev || rev.origin === 'MANUAL' || !rev.provenance) return 'Manual';
 const p = rev.provenance;
 return (
  'Source: ' +
  p.source_title +
  ' · Revision ' +
  p.revision_id +
  ' · Page index ' +
  (p.page_index === null ? 'None' : String(p.page_index)) +
  ' · Printed label ' +
  (p.printed_label ?? 'None')
 );
}

function renderCurriculum(a, q, ui, m, active) {
 const { esc, input, options, form } = ui;
 const section = (title, body) => '<section><h2>' + esc(title) + '</h2>' + body + '</section>';
 const ul = rows => (rows.length ? '<ul>' + rows.map(r => '<li>' + r + '</li>').join('') + '</ul>' : '<p class="muted">No records.</p>');

 const o = a.curriculumOutline(m.id);
 const byId = new Map(o.items.map(it => [it.id, it]));
 const evidenceOpts = [
  { id: '', label: 'None (manual origin only)' },
  ...a.curriculumEvidenceLinks(m.id).map(ev => ({
   id: ev.evidence_id,
   label:
    ev.source_title +
    ' · rev ' +
    ev.revision_id +
    ' · page ' +
    (ev.page_index === null ? 'None' : String(ev.page_index)) +
    ' · label ' +
    (ev.printed_label ?? 'None')
  }))
 ];
 const topicOpts = [{ id: '', label: 'Choose a topic suggestion' }, ...a.candidatesWithAnchors(m.id, '', 80).map(sourceTopic).filter(Boolean)
  .map(topic => ({ id: topic.id, label: topic.title + ' · ' + (a.source(topic.sourceId)?.title || 'Document') +
   ' · page ' + (topic.printedLabel || String(topic.pageIndex + 1)) }))];

 const scopeText = o.scopeKnown
  ? 'Scope known · Denominator: ' + o.denominator + ' distinct active objective(s)'
  : 'Scope unknown — denominator unknown (completeness ratio withheld)';
 const metricsLine =
  scopeText +
  ' · Distinct active objectives: ' +
  o.distinctObjectiveCount +
  ' · Covered at current revision: ' +
  o.coveredCurrentCount +
  ' · Covered at prior revision (review applicability): ' +
  o.coveredPriorRevisionCount +
  ' · In progress: ' +
  o.inProgressCount +
  ' · Not started: ' +
  o.notStartedCount +
  ' · Archived items: ' +
  o.archivedItemCount +
  ' · Coverage is not mastery or a grade.';

 const summaryHtml =
  '<p role="status" class="status">' +
  esc(metricsLine) +
  '</p><p class="muted">Optional spatial Curriculum Explorer (EX-01) is not enabled and is evaluated separately.</p>';

 function renderTreeNode(item, depth) {
  if (depth > 32 || item.archived) return '';
  const covLabel = item.latestCoverage ? item.latestCoverage.state + ' (rev ' + item.latestCoverage.revision_no + ')' : 'UNRECORDED';
  const sharedTag =
   item.sharedAcrossParents
    ? ' · <strong>Shared objective · ID ' + esc(item.id) + ' · counted once in module coverage</strong>'
    : ' · ID ' + esc(item.id);
  const directTag = depth === 0 && item.parentIds.length === 0 ? ' · Direct module item' : '';
  const relTag = item.relatedIds.length
   ? ' · Related: ' + item.relatedIds.map(id => esc(byId.get(id)?.currentRevision?.title ?? id)).join(', ')
   : '';
  const children = item.childIds
   .map(cid => byId.get(cid))
   .filter(ch => ch && !ch.archived);
  const sub = children.length ? '<ul>' + children.map(ch => renderTreeNode(ch, depth + 1)).join('') + '</ul>' : '';
  return (
   '<li><strong>' +
   esc(item.currentRevision.title) +
   '</strong> (' +
   esc(item.kind) +
   ')' +
   sharedTag +
   directTag +
   ' · Rev ' +
   esc(String(item.currentRevision.revision_no)) +
   ' · Coverage: ' +
   esc(covLabel) +
   ' · Applicability: ' +
   esc(item.applicability) +
   esc(relTag) +
   sub +
   '</li>'
  );
 }

 const outlineHtml = o.directItems.length
  ? '<ul>' + o.directItems.map(it => renderTreeNode(it, 0)).join('') + '</ul>'
  : '<p class="muted">No active curriculum items in this module.</p>';

 const createForm = active
  ? form(
     'CreateCurriculumItem',
     { moduleId: m.id },
     '<label for="cur-create-kind">Item kind</label><select id="cur-create-kind" name="kind">' +
      options(ITEM_KINDS, 'OBJECTIVE') +
      '</select>' +
      input('title', 'Curriculum item title', '', 'text', true) +
      '<label for="cur-create-origin">Origin</label><select id="cur-create-origin" name="origin">' +
      options(ORIGINS, 'MANUAL') +
      '</select>' +
      '<label for="cur-create-evidence">Source evidence (required for Source-linked)</label><select id="cur-create-evidence" name="evidenceId">' +
      options(evidenceOpts, '') +
      '</select>',
     'Create curriculum item'
    )
  : '';

 const activeItems = o.items.filter(it => !it.archived);
 const itemOpts = activeItems.map(it => ({ id: it.id, label: it.currentRevision.title + ' (' + it.kind + ' · ' + it.id + ')' }));
 const linkForm =
  active && activeItems.length >= 2
   ? form(
      'LinkCurriculumItems',
      { moduleId: m.id },
      '<label for="cur-link-parent">Parent / source item</label><select id="cur-link-parent" name="parentId">' +
       options(itemOpts, itemOpts[0].id) +
       '</select>' +
       '<label for="cur-link-child">Child / related item</label><select id="cur-link-child" name="childId">' +
       options(itemOpts, itemOpts[1].id) +
       '</select>' +
       '<label for="cur-link-kind">Relationship kind</label><select id="cur-link-kind" name="kind">' +
       options([
        { id: 'CONTAINS', label: 'Contains (hierarchy edge)' },
        { id: 'RELATED', label: 'Related (non-containment)' }
       ], 'CONTAINS') +
       '</select>' +
       '<label for="cur-link-action">Action</label><select id="cur-link-action" name="action">' +
       options([
        { id: 'ADD', label: 'Add link' },
        { id: 'REMOVE', label: 'Deactivate link (keep history)' }
       ], 'ADD') +
       '</select>',
      'Link curriculum items'
     )
   : '';

 const pendingHtml = o.pendingPreviews.length
  ? o.pendingPreviews
     .map(cs => {
      const imp = cs.impact;
      const confirmForm = active
       ? form(
          'ConfirmCurriculumRevision',
          { moduleId: m.id, previewId: cs.id, previewDigest: cs.previewDigest },
          '<label><input type="checkbox" name="confirmed" value="yes" required> Confirm curriculum revision</label>',
          'Confirm revision'
         )
       : '';
      const dismissForm = active && ui.updates
       ? form('RejectCurriculumRevision', { moduleId: m.id, previewId: cs.id }, '', 'Dismiss revision') : '';
      const proposedEvidence = evidenceOpts.find(option => option.id === imp.after.evidenceId);
      return (
       '<article><h4>Pending revision preview: ' +
       esc(imp.before.title) +
       ' -> ' +
       esc(imp.after.title) +
       '</h4><p>Item ID: ' +
       esc(imp.itemId) +
       ' · Target revision ' +
       esc(String(imp.after.revisionNo)) +
       ' · Rationale: ' +
       esc(imp.rationale || 'None') +
       '</p>' +
       (proposedEvidence ? '<p>Proposed evidence · ' + esc(proposedEvidence.label) + '</p>' : '') +
       confirmForm +
       dismissForm +
       '</article>'
      );
     })
     .join('')
  : '<p class="muted">No pending curriculum revision previews.</p>';

 const itemsHtml = o.items.length
  ? o.items
     .map(it => {
      const uid = esc(it.id);
      const covForm =
       active && !it.archived
        ? form(
           'RecordCoverage',
           { moduleId: m.id, itemId: it.id, revisionNo: it.currentRevision.revision_no },
           '<label for="cov-st-' +
            uid +
            '">Coverage state (Rev ' +
            esc(String(it.currentRevision.revision_no)) +
            ')</label><select id="cov-st-' +
            uid +
            '" name="state">' +
            options(COVERAGE_STATES, it.latestCoverage?.state ?? 'COVERED') +
            '</select>',
           'Record coverage'
          )
        : '';

      const revForm =
       active && !it.archived
        ? form(
           'PreviewCurriculumRevision',
           { moduleId: m.id, itemId: it.id },
           input('title', 'Revised title', it.currentRevision.title, 'text', true) +
            '<label for="rev-ori-' +
            uid +
            '">Revised origin</label><select id="rev-ori-' +
            uid +
            '" name="origin">' +
            options(ORIGINS, it.currentRevision.origin) +
            '</select>' +
            '<label for="rev-evd-' +
            uid +
            '">Revised evidence link</label><select id="rev-evd-' +
            uid +
            '" name="evidenceId">' +
            options(evidenceOpts, it.currentRevision.evidence_id ?? '') +
            '</select>' +
            input('rationale', 'Revision rationale', '', 'text', false),
           'Preview revision'
          )
        : '';

      const topicForm = active && !it.archived && it.kind === 'TOPIC' && topicOpts.length > 1
       ? form('PreviewCurriculumRevision', { moduleId: m.id, itemId: it.id, sourceTopic: true },
          '<label>Topic suggestion <select name="candidateId" required>' + options(topicOpts, '') + '</select></label>',
          'Compare topic with source') : '';

      const lifeForm = active
       ? it.archived
        ? form(
           'RestoreCurriculumItem',
           { moduleId: m.id, itemId: it.id },
           '<label><input type="checkbox" name="confirmed" value="yes" required> Confirm restore item</label>',
           'Restore curriculum item'
          )
        : form(
           'ArchiveCurriculumItem',
           { moduleId: m.id, itemId: it.id },
           '<label><input type="checkbox" name="confirmed" value="yes" required> Confirm archive item</label>',
           'Archive curriculum item'
          )
       : '';

      const revList = ul(
       it.revisionHistory.map(
        r =>
         'Revision ' +
         esc(String(r.revision_no)) +
         ' · ' +
         esc(r.title) +
         ' · ' +
         esc(formatProvenance(r))
       )
      );
      const covList = ul(
       it.coverageHistory.map(
        c =>
         'Event #' +
         esc(String(c.seq)) +
         ' · Rev ' +
         esc(String(c.revision_no)) +
         ' · ' +
         esc(c.state)
       )
      );

      return (
       '<article><h3>Item: ' +
       esc(it.currentRevision.title) +
       ' (' +
       esc(it.kind) +
       ') · ID ' +
       uid +
       ' · Rev ' +
       esc(String(it.currentRevision.revision_no)) +
       ' · ' +
       esc(it.applicability) +
       '</h3><dl><dt>Provenance</dt><dd>' +
       esc(formatProvenance(it.currentRevision)) +
       '</dd><dt>Coverage applicability</dt><dd>' +
       esc(it.applicability) +
       (it.latestCoverage ? ' (' + esc(it.latestCoverage.state) + ' at Rev ' + esc(String(it.latestCoverage.revision_no)) + ')' : '') +
       '</dd></dl>' +
       covForm +
       revForm +
       topicForm +
       lifeForm +
       '<details><summary>Revisions and coverage history (' +
       it.revisionHistory.length +
       ' rev, ' +
       it.coverageHistory.length +
       ' coverage events)</summary>' +
       revList +
       covList +
       '</details></article>'
      );
     })
     .join('')
  : '<p class="muted">No curriculum items recorded yet.</p>';

 return section(
  'Curriculum outline and coverage',
  summaryHtml + outlineHtml + createForm + linkForm + '<h3>Pending curriculum revision previews</h3>' + pendingHtml + '<h3>Curriculum item details and history</h3>' + itemsHtml
 );
}

module.exports = {
 isCurriculumAction,
 sourceTopic,
 renderCurriculum
};
