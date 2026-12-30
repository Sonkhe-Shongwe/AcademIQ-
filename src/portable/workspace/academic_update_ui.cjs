"use strict";
// P6-M05 integrated portable academic update review UI rendering; no filesystem path exposure.

const UPDATE_ACTIONS = Object.freeze([
 'PreviewChangeSet',
 'SetChangeDecision',
 'ConfirmChangeSet',
 'RejectChangeSet',
 'PreviewCorrection'
]);

function isUpdateAction(action) {
 return UPDATE_ACTIONS.includes(action);
}

function formatDiffVal(val) {
 if (val === null || val === undefined) return 'None';
 if (typeof val === 'number') return (val / 100).toFixed(2).replace(/\.?0+$/, '') + '% (' + val + ' bp)';
 if (typeof val !== 'object') return String(val);
 if (typeof val.weightBp === 'number') return (val.weightBp / 100).toFixed(2).replace(/\.?0+$/, '') + '% (' + val.weightBp + ' bp)';
 if (val.kind === 'DATE_ONLY' && val.date) return val.date + ' (date-only)';
 if (val.kind === 'INSTANT' && val.utcMs !== undefined) return new Date(val.utcMs).toISOString() + (val.zoneIfKnown ? ' [' + val.zoneIfKnown + ']' : '');
 if (val.kind === 'LOCAL_UNRESOLVED') return (val.date || val.sourceDate || '') + ' ' + (val.localTime || '') + ' (unresolved)';
 if (val.kind === 'UNKNOWN') return 'Unknown (' + (val.original || 'missing') + ')';
 return JSON.stringify(val);
}

function formatCandLabel(c) {
 let val = {};
 try { val = JSON.parse(c.value_json); } catch {}
 return (
  String(val.entityKey ?? 'item') +
  ' · ' +
  c.field +
  ' = ' +
  formatDiffVal(val) +
  ' [' +
  c.evidence_state +
  ', rev ' +
  c.revision_id +
  ', page ' +
  (c.page_index === null ? 'None' : String(c.page_index)) +
  ']'
 );
}

function renderAcademicUpdates(a, q, ui, m, active) {
 const { esc, input, options, form } = ui;
 const section = (title, body) => '<section><h2>' + esc(title) + '</h2>' + body + '</section>';
 const ul = rows => (rows.length ? '<ul>' + rows.map(r => '<li>' + r + '</li>').join('') + '</ul>' : '<p class="muted">No records.</p>');

 const candidates = a.candidatesWithAnchors(m.id, '', 50).filter(c => c.origin === 'SOURCE' && c.review_state !== 'REJECTED');
 const previewForm =
  active && candidates.length
   ? form(
      'PreviewChangeSet',
      { moduleId: m.id },
      '<fieldset><legend>Select extracted source candidates to diff</legend>' +
       candidates
        .map(
         c =>
          '<label><input type="checkbox" name="candidateIds" value="' +
          esc(c.id) +
          '"> ' +
          esc(formatCandLabel(c)) +
          '</label>'
        )
        .join('') +
       '</fieldset>',
      'Preview academic update'
     )
   : '<p class="muted">Extract non-rejected source candidates to preview academic updates.</p>';

 const changeSets = a.listChangeSets(m.id, 20);
 const openSets = changeSets.filter(cs => cs.state === 'READY_FOR_REVIEW');
 const historySets = changeSets.filter(cs => cs.state !== 'READY_FOR_REVIEW');

 const openHtml = openSets.length
  ? openSets
     .map(cs => {
      const pws = cs.impact.protectedWorkSummary ?? { personalTargets: 0, completedTasks: 0, lockedSessions: 0 };
      const workImpact = cs.impact.workloadImpact;
      const workloadHtml = workImpact ? '<section aria-label="Workload impact"><h4>Workload if the proposed deadlines apply</h4>' +
       '<p role="status">' + esc(workImpact.status === 'SHORTFALL' ? workImpact.shortfallMinutes + ' minutes of linked work could not be scheduled.'
        : workImpact.status === 'FEASIBLE' ? 'The planner found time for the linked work.'
        : workImpact.status === 'NO_LINKED_WORK' ? 'No open work is linked to the proposed deadlines.'
        : 'Feasibility could not be determined from this preview.') + ' This preview keeps existing sessions in place.</p>' +
       ul(workImpact.tasks.map(task => esc(task.title + ' · ' + task.requiredMinutes + ' minutes remaining' +
        (task.unscheduledMinutes === null ? '' : ' · ' + task.unscheduledMinutes + ' minutes unscheduled')))) +
       ul(workImpact.sessions.map(session => esc(session.taskTitle + ' · ' + new Date(session.interval.startUtcMs).toISOString() +
        (session.locked ? ' · Locked' : '') + (session.afterProposedDue ? ' · Ends after proposed deadline' : '')))) + '</section>' : '';
      const remCount = (cs.impact.reminderImpact ?? []).length;
      const summaryLine =
       'Personal targets preserved: ' +
       pws.personalTargets +
       ' · Completed tasks preserved: ' +
       pws.completedTasks +
       ' · Locked study sessions preserved: ' +
       pws.lockedSessions +
       ' · Linked reminders to reconcile: ' +
       remCount;

      const itemsHtml = cs.impact.items
       .map(item => {
        const provText = item.provenance.length
         ? item.provenance
            .map(
             p =>
              'Revision ' +
              p.revisionId +
              ' · Page index ' +
              (p.pageIndex === null ? 'None' : String(p.pageIndex)) +
              ' · Printed label ' +
              (p.printedLabel ?? 'None')
            )
            .join(' | ')
         : 'Manual correction provenance';

        const decisionOpts = [
         ...(item.conflictState === 'CLEAR' ? [{ id: 'ACCEPT', label: 'Accept' }] : []),
         { id: 'KEEP_MANUAL', label: 'Keep manual' },
         { id: 'REJECT', label: 'Reject' },
         { id: 'UNRESOLVED', label: 'Unresolved' }
        ];
        const decisionForm = active
         ? form(
            'SetChangeDecision',
            { moduleId: m.id, changeSetId: cs.id, itemId: item.itemId },
            '<label for="chg-dec-' +
             esc(cs.id + '-' + item.itemId) +
             '">Item decision</label><select id="chg-dec-' +
             esc(cs.id + '-' + item.itemId) +
             '" name="decision">' +
             options(decisionOpts, decisionOpts.some(o => o.id === item.decision) ? item.decision : decisionOpts[0].id) +
             '</select>',
            'Save item decision'
           )
         : '';

        return (
         '<article><h4>Update item: ' +
         esc(item.entityKey) +
         ' · ' +
         esc(item.field) +
         ' · ' +
         esc(item.conflictState) +
         '</h4><dl><dt>Kind</dt><dd>' +
         esc(item.kind) +
         '</dd><dt>Before</dt><dd>' +
         esc(formatDiffVal(item.beforeValue)) +
         '</dd><dt>Proposed</dt><dd>' +
         esc(item.conflictState === 'CLEAR' ? formatDiffVal(item.proposedValue) : 'Blocked (' + item.conflictState + ')') +
         '</dd><dt>Source provenance</dt><dd>' +
         esc(provText) +
         '</dd><dt>Current decision</dt><dd>' +
         esc(item.decision) +
         '</dd></dl>' +
         decisionForm +
         '</article>'
        );
       })
       .join('');

      const acceptedIds = cs.impact.items.filter(i => i.decision === 'ACCEPT' && i.conflictState === 'CLEAR').map(i => i.itemId);
      const confirmForm =
       active && acceptedIds.length > 0
        ? form(
           'ConfirmChangeSet',
           { moduleId: m.id, changeSetId: cs.id, previewDigest: cs.previewDigest, selectedItemIds: acceptedIds },
           '',
           'Confirm accepted updates'
          )
        : '';
      const rejectForm = active ? form('RejectChangeSet', { moduleId: m.id, changeSetId: cs.id }, '', 'Reject change set') : '';

      return (
       '<article><h3>Change set ' +
       esc(cs.id) +
       ' · ' +
       esc(cs.state) +
       (cs.impact.supersedesChangeSetId ? ' (Correction of ' + esc(cs.impact.supersedesChangeSetId) + ')' : '') +
       '</h3><p role="status" class="status">' +
       esc(summaryLine) +
       '</p>' +
       workloadHtml +
       itemsHtml +
       confirmForm +
       rejectForm +
       '</article>'
      );
     })
     .join('')
  : '<p class="muted">No active change sets awaiting review.</p>';

 const historyHtml = historySets.length
  ? historySets
     .map(cs => {
      const corrForm =
       active && cs.state === 'ACCEPTED'
        ? form(
           'PreviewCorrection',
           { moduleId: m.id, changeSetId: cs.id },
           input('rationale', 'Correction rationale', '', 'text', true) +
            (candidates.length
             ? '<fieldset><legend>Correction candidates (leave unchecked to revert prior update manually)</legend>' +
               candidates
                .map(
                 c =>
                  '<label><input type="checkbox" name="candidateIds" value="' +
                  esc(c.id) +
                  '"> Correction candidate: ' +
                  esc(formatCandLabel(c)) +
                  '</label>'
                )
                .join('') +
               '</fieldset>'
             : ''),
           'Preview correction'
          )
        : '';
      return (
       '<article><h4>' +
       esc(cs.id) +
       ' · ' +
       esc(cs.state) +
       (cs.impact.rationale ? ' · Reason: ' + esc(cs.impact.rationale) : '') +
       '</h4>' +
       corrForm +
       '</article>'
      );
     })
     .join('')
  : '<p class="muted">No completed or rejected change sets.</p>';

 const outboxOps = typeof ui.updates.listReminderOperations === 'function' ? ui.updates.listReminderOperations() : [];
 const outboxHtml = outboxOps.length
  ? ul(
     outboxOps.map(
      o =>
       esc(o.kind) +
       ' gen ' +
       esc(String(o.generation)) +
       ' · State: <strong>' +
       esc(o.state) +
       '</strong>' +
       (o.native_result ? ' · Native: ' + esc(o.native_result) : '') +
       ' · Attempts: ' +
       esc(String(o.attempts))
     )
    )
  : '<p class="muted">No reminder reconciliation operations queued.</p>';

 return (
  section(
   'Academic updates and diff review',
   previewForm + '<h3>Pending change sets</h3>' + openHtml + '<h3>Change set history and corrections</h3>' + historyHtml
  ) +
  section(
   'Reminder reconciliation outbox (durable intents)',
   '<p class="muted">Reflects durable pending, unknown, or reconciled notification operations without native dispatch assumptions.</p>' + outboxHtml
  )
 );
}

module.exports = {
 isUpdateAction,
 renderAcademicUpdates
};
