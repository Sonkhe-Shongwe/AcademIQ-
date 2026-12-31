import { ArrowRight, CheckCircle2, FileText, GitCompare, ShieldAlert, Sparkles, Upload } from 'lucide-react';
import type { V2State } from '../types';
import { Field, SelectField, SignedForm } from '../components/SignedForm';
import { StatusBadge } from '../components/StatusBadge';

function formatCandidateValue(val: any): string {
  if (!val || typeof val !== 'object') return String(val ?? '');
  if (typeof val.weightBp === 'number') {
    return `${(val.weightBp / 100).toFixed(2).replace(/\.?0+$/, '')}% (${val.weightBp} bp)`;
  }
  if (val.kind === 'DATE_ONLY' && val.date) return `${val.date} (date-only)`;
  if (val.kind === 'INSTANT' && val.utcMs !== undefined) {
    return `${new Date(val.utcMs).toISOString()}${val.zoneIfKnown ? ` [${val.zoneIfKnown}]` : ''}`;
  }
  if (val.kind === 'LOCAL_UNRESOLVED') return `${val.date || val.sourceDate || ''} ${val.localTime || ''} (unresolved time/zone)`;
  if (val.kind === 'UNKNOWN') return `Unknown (${val.original || 'missing'})`;
  if (val.kind === 'IMAGE_ONLY_UNSUPPORTED') return 'Image-only PDF without extractable text layer';
  if (typeof val.title === 'string') return val.title;
  return String(val.original ?? JSON.stringify(val));
}

function formatDiffValue(val: any): string {
  if (val === null || val === undefined) return 'None';
  if (typeof val === 'number') return `${(val / 100).toFixed(2).replace(/\.?0+$/, '')}% (${val} bp)`;
  if (typeof val !== 'object') return String(val);
  return formatCandidateValue(val);
}

function excerptFromLocator(loc: any): string | null {
  if (!loc || typeof loc !== 'object') return null;
  return loc.excerpt || loc.raw || loc.reason || null;
}

function WorkloadImpact({ impact }: { impact: any }) {
  const message = impact.status === 'SHORTFALL' ? `${impact.shortfallMinutes} minutes of linked work could not be scheduled.`
    : impact.status === 'FEASIBLE' ? 'The planner found time for the linked work.'
    : impact.status === 'NO_LINKED_WORK' ? 'No open work is linked to the proposed deadlines.'
    : impact.reason === 'DEADLINE_TIME_UNRESOLVED' ? 'Feasibility is unresolved until the relevant dates have exact times.'
    : impact.reason === 'OUTSIDE_PLANNING_HORIZON' ? 'The proposed deadline is outside the planning horizon.'
    : 'Feasibility could not be determined from this preview.';
  return (
    <section className="panel" aria-label="Workload impact">
      <h4>Workload if the proposed deadlines apply</h4>
      <p role="status">{message} This preview keeps existing sessions in place.</p>
      {impact.tasks.length > 0 && <ul className="clean-list" aria-label="Linked open tasks">
        {impact.tasks.map((task: any) => <li key={task.id}>
          {task.title} · {task.requiredMinutes} minutes remaining
          {task.unscheduledMinutes !== null && ` · ${task.unscheduledMinutes} minutes unscheduled`}
        </li>)}
      </ul>}
      {impact.sessions.length > 0 && <ul className="clean-list" aria-label="Existing linked sessions">
        {impact.sessions.map((session: any) => <li key={session.id}>
          {session.taskTitle} · {new Date(session.interval.startUtcMs).toISOString().slice(0, 16).replace('T', ' ')} UTC
          {session.locked && ' · Locked'}{session.afterProposedDue && ' · Ends after proposed deadline'}
        </li>)}
      </ul>}
      {(impact.taskCount > impact.tasks.length || impact.sessionCount > impact.sessions.length) &&
        <small>Showing {impact.tasks.length} of {impact.taskCount} tasks and {impact.sessions.length} of {impact.sessionCount} sessions.</small>}
    </section>
  );
}

export function ModuleUpdatesSection({
  moduleData
}: {
  moduleData: any;
}) {
  const { module: m, active, documents, updates, tickets } = moduleData;
  const candidates = (documents?.candidates ?? []).filter(
    (c: any) => c.origin === 'SOURCE' && c.review_state !== 'REJECTED'
  );
  const changeSets = updates?.changeSets ?? [];
  const openSets = changeSets.filter((cs: any) => cs.state === 'READY_FOR_REVIEW');
  const historySets = changeSets.filter((cs: any) => cs.state !== 'READY_FOR_REVIEW');
  const reminderOps = updates?.reminderOps ?? [];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="panel" id="module-updates" tabIndex={-1}>
        <div className="panel-head">
          <div className="panel-head-title">
            <GitCompare aria-hidden="true" />
            <h2>Academic updates and diff review</h2>
          </div>
          <span className="state-pill">{openSets.length} pending change set(s)</span>
        </div>

        {active && candidates.length > 0 ? (
          <SignedForm ticket={tickets.previewChangeSet} submitLabel="Preview academic update">
            <fieldset className="v2-fieldset">
              <legend>Select extracted source candidates to diff</legend>
              {candidates.map((c: any) => (
                <label key={c.id} className="check-label">
                  <input type="checkbox" name="candidateIds" value={c.id} />
                  <span>
                    {String(c.value?.entityKey ?? 'item')} · {c.field} = {formatCandidateValue(c.value)} [{c.evidence_state}, rev {c.revision_id}, page {c.page_index ?? 'None'}]
                  </span>
                </label>
              ))}
            </fieldset>
          </SignedForm>
        ) : (
          <p className="muted">Extract non-rejected source candidates to preview academic updates.</p>
        )}

        <div style={{ marginTop: 18, display: 'grid', gap: 14 }}>
          <h3>Pending change sets</h3>
          {openSets.length === 0 ? (
            <div className="empty-state">No active change sets awaiting review.</div>
          ) : (
            openSets.map((cs: any) => {
              const pws = cs.impact.protectedWorkSummary ?? { personalTargets: 0, completedTasks: 0, lockedSessions: 0 };
              const remCount = (cs.impact.reminderImpact ?? []).length;
              return (
                <div key={cs.id} className="panel-subtle" style={{ display: 'grid', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <strong>
                      Change set {cs.id}
                      {cs.impact.supersedesChangeSetId ? ` (Correction of ${cs.impact.supersedesChangeSetId})` : ''}
                    </strong>
                    <StatusBadge state={cs.state} />
                  </div>
                  <p role="status" className="notice-banner" style={{ margin: 0 }}>
                    Personal targets preserved: {pws.personalTargets} · Completed tasks preserved: {pws.completedTasks} · Locked study sessions preserved: {pws.lockedSessions} · Linked reminders to reconcile: {remCount}
                  </p>
                  {cs.impact.workloadImpact && <WorkloadImpact impact={cs.impact.workloadImpact} />}

                  {cs.impact.items.map((item: any) => {
                    const isClear = item.conflictState === 'CLEAR';
                    const decisionOpts = [
                      ...(isClear ? [{ id: 'ACCEPT', label: 'Accept' }] : []),
                      { id: 'KEEP_MANUAL', label: 'Keep manual' },
                      { id: 'REJECT', label: 'Reject' },
                      { id: 'UNRESOLVED', label: 'Unresolved' }
                    ];
                    return (
                      <div key={item.itemId} className="panel" style={{ padding: 14, display: 'grid', gap: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <strong>{item.entityKey} · {item.field}</strong>
                          <StatusBadge state={item.conflictState} />
                        </div>
                        <div className="diff-grid">
                          <div className="diff-box">
                            <small className="muted">Before (Confirmed)</small>
                            <div style={{ fontWeight: 620, marginTop: 3 }}>{formatDiffValue(item.beforeValue)}</div>
                          </div>
                          <div className="diff-box">
                            <small className="muted">Proposed ({item.kind})</small>
                            <div style={{ fontWeight: 620, marginTop: 3 }}>
                              {isClear ? formatDiffValue(item.proposedValue) : `Blocked (${item.conflictState})`}
                            </div>
                          </div>
                        </div>
                        <small className="muted">
                          Current decision: <strong>{item.decision}</strong> · Provenance:{' '}
                          {item.provenance?.length
                            ? item.provenance.map((p: any) => `Rev ${p.revisionId} · Page ${p.pageIndex ?? 'None'} · Label ${p.printedLabel ?? 'None'}`).join(' | ')
                            : 'Manual correction'}
                        </small>
                        {active && (
                          <SignedForm ticket={cs.itemDecisions?.[item.itemId]} submitLabel="Save item decision" submitVariant="secondary" submitSize="sm">
                            <SelectField
                              label="Item decision"
                              name="decision"
                              options={decisionOpts}
                              defaultValue={decisionOpts.some((o) => o.id === item.decision) ? item.decision : decisionOpts[0].id}
                            />
                          </SignedForm>
                        )}
                      </div>
                    );
                  })}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    {cs.confirmTicket && (
                      <SignedForm ticket={cs.confirmTicket} submitLabel="Confirm accepted updates" />
                    )}
                    {cs.rejectTicket && (
                      <SignedForm ticket={cs.rejectTicket} submitLabel="Reject change set" submitVariant="danger" />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div style={{ marginTop: 18, display: 'grid', gap: 10 }}>
          <h3>Change set history and corrections</h3>
          {historySets.length === 0 ? (
            <p className="muted">No completed or rejected change sets.</p>
          ) : (
            historySets.map((cs: any) => (
              <div key={cs.id} className="panel-subtle" style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{cs.id}{cs.impact.rationale ? ` · ${cs.impact.rationale}` : ''}</strong>
                  <StatusBadge state={cs.state} />
                </div>
                {active && cs.state === 'ACCEPTED' && (
                  <SignedForm ticket={cs.previewCorrectionTicket} submitLabel="Preview correction" submitVariant="secondary" submitSize="sm">
                    <Field label="Correction rationale" name="rationale" required />
                    {candidates.length > 0 && (
                      <fieldset className="v2-fieldset">
                        <legend>Correction candidates (leave unchecked to revert prior update manually)</legend>
                        {candidates.map((c: any) => (
                          <label key={c.id} className="check-label">
                            <input type="checkbox" name="candidateIds" value={c.id} />
                            <span>Correction candidate: {c.field} ({c.revision_id})</span>
                          </label>
                        ))}
                      </fieldset>
                    )}
                  </SignedForm>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      <section className="panel">
        <h2 style={{ marginBottom: 8 }}>Reminder reconciliation outbox (durable intents)</h2>
        <p className="muted" style={{ fontSize: '0.84rem', marginBottom: 12 }}>
          Reflects durable pending, unknown, or reconciled notification operations without native dispatch assumptions.
        </p>
        {reminderOps.length === 0 ? (
          <p className="muted">No reminder reconciliation operations queued for {m.label}.</p>
        ) : (
          <ul className="clean-list">
            {reminderOps.map((o: any, i: number) => (
              <li key={i} className="row-card">
                <span>
                  {o.kind} gen {o.generation} {o.native_result ? `· Native: ${o.native_result}` : ''} · Attempts: {o.attempts}
                </span>
                <StatusBadge state={o.state} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function ModuleDocumentsSection({
  moduleData,
  focusedLibrary = false,
  query = {}
}: {
  moduleData: any;
  focusedLibrary?: boolean;
  query?: Record<string, string>;
}) {
  const { module: m, active, documents, organization, tickets } = moduleData;
  const { sources = [], availableSources = [], docSources = [], revisions = [], jobs = [], candidates = [], handles = [], localFileImport = false } = documents;

  const find = query.find ?? '';
  const filter = query.review ?? 'all';
  const selectedSourceId = query.source;

  const bySource = new Map<string, { source: any; revisions: any[]; evidence: any[]; jobs: any[] }>(
    docSources.map((s: any) => [s.id, { source: s, revisions: [], evidence: [], jobs: [] }])
  );
  const byRev = new Map<string, any>();
  for (const r of revisions) {
    const entry = bySource.get(r.source_id);
    if (entry) {
      entry.revisions.push(r);
      byRev.set(r.id, entry);
    }
  }
  for (const c of candidates) byRev.get(c.revision_id)?.evidence.push(c);
  for (const j of jobs) byRev.get(j.revision_id)?.jobs.push(j);

  const rowState = (row: any) =>
    row.evidence.some((c: any) => c.review_state === 'PENDING')
      ? 'pending'
      : row.evidence.length > 0
        ? 'recorded'
        : 'no-evidence';

  const needle = find.trim().toLowerCase();
  const filteredRows = [...bySource.values()].filter(
    (row) =>
      (filter === 'all' || filter === rowState(row)) &&
      [row.source.title, row.source.issuer].some((s) => String(s ?? '').toLowerCase().includes(needle))
  );
  const current = selectedSourceId ? bySource.get(selectedSourceId) : filteredRows[0];

  // Top Local AI suggestion for selected source
  const topSuggestion = (() => {
    let best: any = null;
    for (const c of current?.evidence ?? []) {
      if (c.review_state !== 'PENDING' || c.evidence_state !== 'VALID') continue;
      if (typeof c.value?.inferredBy === 'string' && typeof c.value?.title === 'string') {
        const score = Number.isFinite(c.value.confidence) ? c.value.confidence : -1;
        if (!best || score > best.score) best = { candidate: c, score };
      }
    }
    return best;
  })();

  const hasFallback =
    jobs.some((j: any) => ['FAILED', 'CANCELLED', 'TIMED_OUT'].includes(j.state)) ||
    candidates.some((c: any) => c.evidence_state === 'UNSUPPORTED');

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {focusedLibrary && (
        <>
          <section className="panel">
            <form method="get" action="/" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'end' }}>
              <input type="hidden" name="area" value="documents" />
              <input type="hidden" name="module" value={m.id} />
              <div style={{ flex: '1 1 220px' }}>
                <Field label="Search source titles or issuers" name="find" type="search" defaultValue={find} />
              </div>
              <div style={{ flex: '0 1 190px' }}>
                <SelectField
                  label="Review status"
                  name="review"
                  defaultValue={filter}
                  options={[
                    { id: 'all', label: 'All statuses' },
                    { id: 'pending', label: 'Review pending' },
                    { id: 'recorded', label: 'Review recorded' },
                    { id: 'no-evidence', label: 'No review evidence' }
                  ]}
                />
              </div>
              <button type="submit" className="btn">Filter</button>
              <a className="btn btn-secondary" href={`/?area=documents&module=${encodeURIComponent(m.id)}`}>
                Clear filters
              </a>
            </form>
          </section>

          <div className="split-workbench">
            <section className="panel">
              <h2 style={{ marginBottom: 4 }}>Document sources</h2>
              <p className="muted" style={{ fontSize: '0.82rem', marginBottom: 12 }}>
                {filteredRows.length} matching {filteredRows.length === 1 ? 'source' : 'sources'}
              </p>
              {filteredRows.length === 0 ? (
                <div className="empty-state">No matching document sources.</div>
              ) : (
                <ul className="library-list">
                  {filteredRows.map((row) => {
                    const isCurrent = current?.source.id === row.source.id;
                    const st = rowState(row);
                    const href = `/?area=documents&module=${encodeURIComponent(m.id)}&find=${encodeURIComponent(find)}&review=${encodeURIComponent(filter)}&source=${encodeURIComponent(row.source.id)}`;
                    return (
                      <li key={row.source.id}>
                        <a href={href} aria-current={isCurrent ? 'true' : undefined}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <strong>{row.source.title}</strong>
                            <StatusBadge
                              state={st === 'pending' ? 'PENDING' : st === 'recorded' ? 'VALID' : 'UNKNOWN'}
                              label={st === 'pending' ? 'Review pending' : st === 'recorded' ? 'Review recorded' : 'No evidence'}
                            />
                          </div>
                          {row.source.issuer && <small className="muted">{row.source.issuer}</small>}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <div style={{ display: 'grid', gap: 16 }}>
              <section className="panel">
                <h2>Source details</h2>
                {!current ? (
                  <p className="muted" style={{ marginTop: 8 }}>Choose a source to inspect its revisions and evidence.</p>
                ) : (
                  <div style={{ display: 'grid', gap: 12, marginTop: 10 }}>
                    <div>
                      <h3>{current.source.title}</h3>
                      <p className="muted" style={{ fontSize: '0.84rem' }}>
                        {current.source.issuer ? `${current.source.issuer} · ` : ''}
                        {current.revisions.length} revision(s) shown
                      </p>
                    </div>

                    {(() => {
                      const ex = current.evidence
                        .map((c: any) => ({ c, text: excerptFromLocator(c.locator) }))
                        .filter((x: any) => x.text)
                        .sort((a: any, b: any) => b.text.length - a.text.length)[0];
                      return ex ? (
                        <div className="panel-subtle" style={{ display: 'grid', gap: 6 }}>
                          <strong style={{ fontSize: '0.84rem' }}>Source evidence excerpt</strong>
                          <blockquote style={{ margin: 0, fontStyle: 'italic', color: 'var(--ink-secondary)' }}>
                            {ex.text}
                          </blockquote>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <span className="state-pill">Page index: {ex.c.page_index ?? 'Unknown'}</span>
                            <span className="state-pill">Printed label: {ex.c.printed_label ?? 'Unknown'}</span>
                          </div>
                        </div>
                      ) : (
                        <p className="muted">No source excerpt is available yet.</p>
                      );
                    })()}

                    <div>
                      <h3 style={{ marginBottom: 8 }}>Revisions</h3>
                      {current.revisions.length === 0 ? (
                        <p className="muted">No revisions imported for this source yet.</p>
                      ) : (
                        <ul className="clean-list">
                          {current.revisions.map((r: any) => {
                            const revisionJobs = current.jobs.filter((j: any) => j.revision_id === r.id);
                            const running = revisionJobs.find((j: any) => j.cancelTicket);
                            const lastJob = running ?? revisionJobs.at(-1);
                            return (
                              <li key={r.id} className="row-card">
                                <div>
                                  <strong>{r.effective_date ?? new Date(r.recorded_at_ms).toISOString().slice(0, 10)}</strong>
                                  <small className="muted" style={{ display: 'block' }}>
                                    Rev {r.id} · {lastJob ? `Last run: ${lastJob.state}` : 'No extraction run shown'}
                                  </small>
                                </div>
                                {running ? (
                                  <SignedForm ticket={running.cancelTicket} submitLabel="Cancel extraction" submitVariant="secondary" submitSize="sm" />
                                ) : active && (
                                  <SignedForm
                                    ticket={r.startExtractionTicket}
                                    submitLabel="Run bounded extraction"
                                    submittingLabel="Extracting structured facts…"
                                    submitSize="sm"
                                  />
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </section>

              <section className="panel-subtle" style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="panel-head-title">
                    <Sparkles size={17} aria-hidden="true" style={{ color: 'var(--ai-accent)' }} />
                    <h2>Local organisation</h2>
                  </div>
                  <StatusBadge
                    state={organization?.activeConsent ? 'GRANTED' : 'PENDING'}
                    label={organization?.activeConsent ? 'Opt-in active' : 'currently OFF'}
                    tone={organization?.activeConsent ? 'ai' : 'neutral'}
                  />
                </div>
                {topSuggestion ? (
                  <div className="panel" style={{ padding: 12 }}>
                    <small className="muted">Local model suggestion</small>
                    <strong style={{ display: 'block', margin: '3px 0' }}>{topSuggestion.candidate.value.title}</strong>
                    <small className="muted">
                      {topSuggestion.candidate.value.inferredBy} · Model score {topSuggestion.candidate.value.confidence.toFixed(2)}
                    </small>
                    <div style={{ marginTop: 8 }}>
                      <a href={`#candidate-${encodeURIComponent(topSuggestion.candidate.id)}`}>Review candidate</a>
                    </div>
                  </div>
                ) : (
                  <p className="muted" style={{ fontSize: '0.86rem' }}>
                    No pending local model suggestion in the source evidence shown.
                  </p>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <a className="btn btn-secondary btn-sm" href="#module-organization">
                    Open organisation tools
                  </a>
                  <a className="btn btn-sm" href={`/?area=organisation&module=${encodeURIComponent(m.id)}`}>
                    Open Local AI Studio
                  </a>
                </div>
                <small className="muted">On-demand local CPU inference · Offline rules available</small>
              </section>
            </div>
          </div>
        </>
      )}

      <section className="panel" id="library-import" tabIndex={-1}>
        <div className="panel-head">
          <div className="panel-head-title">
            <Upload aria-hidden="true" />
            <h2>Academic sources and private document import</h2>
          </div>
          <span className="muted" style={{ fontSize: '0.82rem' }}>{sources.length} source(s)</span>
        </div>

        {sources.length > 0 && (
          <ul className="clean-list" style={{ marginBottom: 14 }}>
            {sources.map((s: any) => (
              <li key={s.id} className="row-card">
                <span>
                  <strong>{s.title}</strong> <span className="muted">({s.kind})</span>
                </span>
                <span className="state-pill">
                  {revisions.filter((r: any) => r.source_id === s.id).length} revision(s)
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="dashboard-grid">
          {tickets.importDocument ? (
            <div className="panel-subtle">
              <h3 style={{ marginBottom: 10 }}>{localFileImport ? 'Import a local document' : 'Import staged document'}</h3>
              <SignedForm ticket={tickets.importDocument} encType={localFileImport ? 'multipart/form-data' : undefined}
                submitLabel={localFileImport ? 'Import document' : 'Import staged document'}>
                <SelectField
                  label="Document source"
                  name="sourceId"
                  id="doc-import-source"
                  options={docSources.map((s: any) => ({ id: s.id, label: s.title }))}
                />
                {localFileImport ? (
                  <label className="field-label" htmlFor="doc-import-file">
                    <span>Local file (PDF, TXT or MD, up to 8 MiB)</span>
                    <input id="doc-import-file" type="file" name="document" accept=".pdf,.txt,.md" required />
                  </label>
                ) : (
                  <SelectField
                    label="Staged document selection"
                    name="fileSelectionHandle"
                    id="doc-import-handle"
                    options={handles.map((h: any) => ({ id: h.handle, label: h.label }))}
                  />
                )}
                <Field label="Effective date (optional)" name="effectiveDate" type="date" />
              </SignedForm>
            </div>
          ) : active ? (
            <div className="empty-state">
              {localFileImport ? 'Register or associate a document source before importing a file.' :
                'Register or associate a document source and stage a file to import.'}
            </div>
          ) : null}

          {active && (
            <div className="panel-subtle" style={{ display: 'grid', gap: 14 }}>
              <SignedForm ticket={tickets.registerSource} submitLabel="Register logical source" submitVariant="secondary" submitSize="sm">
                <Field label="Source title" name="title" required />
              </SignedForm>
              {availableSources.length > 0 && (
                <SignedForm ticket={tickets.associateSource} submitLabel="Associate source" submitVariant="secondary" submitSize="sm">
                  <SelectField
                    label="Source to associate"
                    name="sourceId"
                    id="source-association"
                    options={availableSources.map((s: any) => ({ id: s.id, label: s.title }))}
                  />
                </SignedForm>
              )}
            </div>
          )}
        </div>
        <small className="muted" style={{ display: 'block', marginTop: 10 }}>
          {localFileImport ? 'Files are imported into this workspace on your device.' :
            'Staged selections keep filesystem paths private.'}
        </small>
      </section>

      {!focusedLibrary && (
        <section className="panel">
          <h2 style={{ marginBottom: 12 }}>Source revisions and bounded extraction</h2>
          {revisions.length === 0 ? (
            <p className="muted">No imported revisions yet.</p>
          ) : (
            <ul className="clean-list">
              {revisions.map((r: any) => (
                <li key={r.id} className="row-card">
                  <div>
                    <strong>{r.sourceTitle} · Revision {r.id}</strong>
                    <small className="muted" style={{ display: 'block' }}>
                      Effective date: {r.effective_date ?? 'Unknown'} · Previous: {r.previous_id ?? 'None'}
                    </small>
                  </div>
                  {active && (
                    <SignedForm ticket={r.startExtractionTicket} submitLabel="Run bounded extraction" submitSize="sm" />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {hasFallback && (
        <div className="notice-banner" data-tone="warning">
          <ShieldAlert size={18} aria-hidden="true" />
          <span>
            Manual fallback recommended: review unsupported, timed out, cancelled, or failed extraction manually in{' '}
            <a href={`/?module=${encodeURIComponent(m.id)}#manual-assessment-fallback`}>Assessments</a>. Prior confirmed assessments were not modified.
          </span>
        </div>
      )}

      <section className="panel" id="candidate-review" tabIndex={-1}>
        <div className="panel-head">
          <div className="panel-head-title">
            <CheckCircle2 aria-hidden="true" />
            <h2>Evidence-backed candidate review (not confirmed)</h2>
          </div>
          <span className="muted" style={{ fontSize: '0.84rem' }}>{candidates.length} candidate(s)</span>
        </div>
        <p role="status" className="muted" style={{ fontSize: '0.85rem', marginBottom: 12 }}>
          Candidates require review before they can inform academic changes.
        </p>

        {candidates.length === 0 ? (
          <div className="empty-state">No extracted candidates yet.</div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {candidates.map((c: any) => {
              const excerpt = excerptFromLocator(c.locator);
              const decisionOpts = [
                ...(c.evidence_state === 'VALID' ? [{ id: 'CONFIRM_FOR_REVIEW', label: 'Confirm for review' }] : []),
                { id: 'REJECT', label: 'Reject' },
                { id: 'KEEP_UNKNOWN', label: 'Keep unknown' }
              ];
              return (
                <article key={c.id} id={`candidate-${c.id}`} tabIndex={-1} className="panel-subtle" style={{ display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <strong>{c.field} · {formatCandidateValue(c.value)}</strong>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <StatusBadge state={c.evidence_state} />
                      <StatusBadge state={c.review_state} />
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: '0.8rem' }}>
                    <span className="state-pill">Revision {c.revision_id}</span>
                    <span className="state-pill">Page index: {c.page_index ?? 'None'}</span>
                    <span className="state-pill">Printed label: {c.printed_label ?? 'None'}</span>
                    {c.section && <span className="state-pill">Section: {c.section}</span>}
                  </div>
                  {excerpt && (
                    <blockquote style={{ margin: 0, padding: '8px 12px', background: 'var(--surface)', borderRadius: 6, border: '1px solid var(--line)', fontSize: '0.85rem' }}>
                      {excerpt}
                    </blockquote>
                  )}
                  {c.reviewTicket && (
                    <SignedForm ticket={c.reviewTicket} submitLabel="Save review decision" submitSize="sm">
                      <div className="form-grid">
                        <SelectField label="Review decision" name="decision" id={`decision-${c.id}`} options={decisionOpts} />
                        <Field label="Review rationale (optional)" name="rationale" />
                      </div>
                    </SignedForm>
                  )}
                  {c.reopenTicket && (
                    <SignedForm ticket={c.reopenTicket} submitLabel="Reopen candidate" submitVariant="secondary" submitSize="sm" />
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function DocumentsHubView({ state }: { state: V2State }) {
  const {
    find = '',
    page = 0,
    items = [],
    hasMore = false,
    recentCandidates = [],
    openChangeSets = []
  } = state.data;
  const modules = state.summary?.modules ?? [];
  const pendingCands = recentCandidates.filter((c: any) => c.review_state === 'PENDING');

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="workspace-hero">
        <div>
          <h1>Document library</h1>
          <p>Find course materials, inspect revisions, review grounded excerpts and manage academic updates.</p>
        </div>
        <a className="action-link" href="/?area=organisation">
          <Sparkles size={16} aria-hidden="true" />
          <span>Local AI studio</span>
        </a>
      </header>

      <section className="kpi-strip">
        <div className="kpi-tile">
          <span className="kpi-icon"><FileText size={20} aria-hidden="true" /></span>
          <div>
            <span className="kpi-label">Document sources</span>
            <strong className="kpi-value">{state.summary?.counts.documents ?? items.length}</strong>
          </div>
        </div>
        <div className="kpi-tile">
          <span className="kpi-icon"><CheckCircle2 size={20} aria-hidden="true" /></span>
          <div>
            <span className="kpi-label">Pending candidates</span>
            <strong className="kpi-value">{pendingCands.length}</strong>
          </div>
        </div>
        <div className="kpi-tile">
          <span className="kpi-icon"><GitCompare size={20} aria-hidden="true" /></span>
          <div>
            <span className="kpi-label">Open change sets</span>
            <strong className="kpi-value">{openChangeSets.length}</strong>
          </div>
        </div>
        <div className="kpi-tile">
          <span className="kpi-icon is-ai"><Sparkles size={20} aria-hidden="true" /></span>
          <div>
            <span className="kpi-label">Staged upload handles</span>
            <strong className="kpi-value">{state.data.handles?.length ?? 0}</strong>
          </div>
        </div>
      </section>

      <section className="panel">
        <form action="/" method="get" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'end' }}>
          <input type="hidden" name="area" value="documents" />
          <div style={{ flex: '1 1 240px' }}>
            <Field label="Search document library" name="find" type="search" defaultValue={find} />
          </div>
          <button type="submit" className="btn">Filter</button>
          {find && (
            <a className="btn btn-secondary" href="/?area=documents">Clear filters</a>
          )}
        </form>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div className="panel-head-title">
            <FileText aria-hidden="true" />
            <h2>Sources across modules</h2>
          </div>
          <span className="muted">{items.length} shown</span>
        </div>
        {items.length === 0 ? (
          <div className="empty-state">
            {find ? 'No documents match your search.' : 'No document sources registered yet.'}
          </div>
        ) : (
          <ul className="clean-list">
            {items.map((doc: any) => (
              <li key={`${doc.id}-${doc.module_id}`}>
                <a className="row-card" href={doc.href}>
                  <div>
                    <strong>{doc.title}</strong>
                    <small className="muted" style={{ display: 'block' }}>
                      {doc.code ? `${doc.code} · ` : ''}{doc.module} · {doc.issuer ?? 'Issuer unknown'}
                    </small>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="state-pill">{doc.revisions} revision(s)</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}
        {(page > 0 || hasMore) && (
          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            {page > 0 && <a className="btn btn-secondary btn-sm" href={`/?area=documents&find=${encodeURIComponent(find)}&page=${page - 1}`}>Previous page</a>}
            {hasMore && <a className="btn btn-secondary btn-sm" href={`/?area=documents&find=${encodeURIComponent(find)}&page=${page + 1}`}>Next page</a>}
          </div>
        )}
      </section>

      {modules.length > 0 && (
        <details className="panel">
          <summary style={{ cursor: 'pointer', fontWeight: 680, color: 'var(--royal)' }}>
            Browse or import within a module
          </summary>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {modules.map((m) => (
              <a key={m.id} className="btn btn-secondary btn-sm" href={`/?area=documents&module=${encodeURIComponent(m.id)}`}>
                {m.label}{m.code ? ` · ${m.code}` : ''}
              </a>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
