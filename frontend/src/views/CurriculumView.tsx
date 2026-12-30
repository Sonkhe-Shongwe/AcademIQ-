import { useState } from 'react';
import { AlertCircle, BookOpen, ChevronDown, ChevronRight, GitBranch, Sparkles } from 'lucide-react';
import type { V2State } from '../types';
import { CheckField, Field, SelectField, SignedForm } from '../components/SignedForm';
import { StatusBadge } from '../components/StatusBadge';
import { CoverageRing, StackedCoverageBar } from '../components/Charts';

function TreeNode({
  item,
  byId,
  depth,
  active
}: {
  item: any;
  byId: Map<string, any>;
  depth: number;
  active: boolean;
}) {
  const [expanded, setExpanded] = useState(true);
  if (depth > 32 || item.archived) return null;

  const children = (item.childIds ?? [])
    .map((cid: string) => byId.get(cid))
    .filter((ch: any) => ch && !ch.archived);

  const covState = item.latestCoverage?.state ?? 'UNRECORDED';
  const priorRev = item.applicability === 'COVERED_AT_PRIOR_REVISION';

  return (
    <li style={{ listStyle: 'none', marginTop: 6 }}>
      <div
        className="panel-subtle"
        style={{
          padding: '10px 12px',
          display: 'grid',
          gap: 8
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            {children.length > 0 ? (
              <button
                type="button"
                className="icon-button"
                style={{ width: 26, height: 26 }}
                aria-expanded={expanded}
                aria-label={expanded ? 'Collapse children' : 'Expand children'}
                onClick={() => setExpanded((v) => !v)}
              >
                {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>
            ) : (
              <span style={{ width: 26 }} aria-hidden="true" />
            )}
            <div style={{ minWidth: 0 }}>
              <strong>{item.currentRevision.title}</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 3, fontSize: '0.77rem' }}>
                <span className="state-pill">{item.kind}</span>
                <span className="state-pill">Rev {item.currentRevision.revision_no}</span>
                {item.sharedAcrossParents && (
                  <span className="state-pill" data-tone="royal">
                    Shared objective · counted once in module coverage
                  </span>
                )}
                {priorRev && (
                  <span className="state-pill" data-tone="warning">
                    Prior revision (review applicability)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <StatusBadge state={covState} />
            {active && item.recordCoverageTicket && (
              <SignedForm ticket={item.recordCoverageTicket} className="v2-form" submitLabel="Record coverage" submitSize="sm">
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <select
                    aria-label={`Coverage state for ${item.currentRevision.title}`}
                    name="state"
                    defaultValue={item.latestCoverage?.state ?? 'COVERED'}
                    style={{ width: 'auto', minHeight: 30, padding: '2px 8px', fontSize: '0.8rem' }}
                  >
                    <option value="NOT_STARTED">Not started</option>
                    <option value="IN_PROGRESS">In progress</option>
                    <option value="COVERED">Covered</option>
                  </select>
                </div>
              </SignedForm>
            )}
          </div>
        </div>
      </div>

      {expanded && children.length > 0 && (
        <ul style={{ paddingLeft: 24, margin: 0 }}>
          {children.map((ch: any) => (
            <TreeNode key={ch.id} item={ch} byId={byId} depth={depth + 1} active={active} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function ModuleCurriculumSection({ moduleData }: { moduleData: any }) {
  const { module: m, active, curriculum, organization, tickets } = moduleData;
  const o = curriculum?.outline;
  if (curriculum?.limitError || !o) {
    return (
      <section className="panel" id="module-curriculum" tabIndex={-1}>
        <h2>Curriculum outline and coverage</h2>
        <p className="muted">Curriculum outline is currently unavailable (resource limit).</p>
      </section>
    );
  }

  const byId = new Map<string, any>(o.items.map((it: any) => [it.id, it]));
  const activeItems = o.items.filter((it: any) => !it.archived);
  const itemOpts = activeItems.map((it: any) => ({
    id: it.id,
    label: `${it.currentRevision.title} (${it.kind} · ${it.id})`
  }));
  const evidenceOpts = [
    { id: '', label: 'None (manual origin only)' },
    ...(o.evidenceLinks ?? []).map((ev: any) => ({
      id: ev.evidence_id,
      label: `${ev.source_title} · rev ${ev.revision_id} · page ${ev.page_index ?? 'None'} · label ${ev.printed_label ?? 'None'}`
    }))
  ];
  const topicOpts = [{ id: '', label: 'Choose a topic suggestion' }, ...(o.sourceTopics ?? []).map((topic: any) => ({
    id: topic.id,
    label: `${topic.title} · ${topic.sourceTitle} · ${topic.printedLabel ? `page ${topic.printedLabel}` : `page ${topic.pageIndex + 1}`}`
  }))];

  const scopeText = o.scopeKnown
    ? `Scope known · Denominator: ${o.denominator} distinct active objective(s)`
    : 'Scope unknown — denominator unknown (completeness ratio withheld)';

  return (
    <section className="panel" id="module-curriculum" tabIndex={-1} style={{ display: 'grid', gap: 16 }}>
      <div className="panel-head" style={{ marginBottom: 0 }}>
        <div className="panel-head-title">
          <BookOpen aria-hidden="true" />
          <h2>Curriculum outline and coverage</h2>
        </div>
        <span className="state-pill">{o.distinctObjectiveCount} objective(s)</span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 20 }}>
        {o.scopeKnown && (
          <CoverageRing
            covered={o.coveredCurrentCount}
            inProgress={o.inProgressCount}
            notStarted={o.notStartedCount}
          />
        )}
        <div style={{ flex: '1 1 280px', display: 'grid', gap: 8 }}>
          <p role="status" className="notice-banner" style={{ margin: 0 }}>
            {scopeText} · Distinct active objectives: {o.distinctObjectiveCount} · Covered at current revision: {o.coveredCurrentCount} · Covered at prior revision (review applicability): {o.coveredPriorRevisionCount} · In progress: {o.inProgressCount} · Not started: {o.notStartedCount} · Archived items: {o.archivedItemCount} · Coverage is not mastery or a grade.
          </p>
          <p className="muted" style={{ fontSize: '0.82rem', margin: 0 }}>
            Optional spatial Curriculum Explorer (EX-01) is not enabled and is evaluated separately.
          </p>
          {m && (
            <div className="panel-subtle" style={{ padding: '8px 12px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.83rem' }}>
                <Sparkles size={15} aria-hidden="true" style={{ color: 'var(--ai-accent)' }} />
                <span>
                  {organization?.activeConsent
                    ? 'Local AI curriculum mapping is opted-in for this module.'
                    : 'Local AI & offline rule curriculum mapping can propose topics/objectives for review.'}
                </span>
              </span>
              <a className="btn btn-secondary btn-sm" href={`/?area=organisation&module=${encodeURIComponent(m.id)}`}>
                Open Local AI Studio
              </a>
            </div>
          )}
        </div>
      </div>

      <div>
        <h3 style={{ marginBottom: 8 }}>Module curriculum tree</h3>
        {o.directItems.length === 0 ? (
          <div className="empty-state">No active curriculum items in this module.</div>
        ) : (
          <ul style={{ padding: 0, margin: 0 }}>
            {o.directItems.map((it: any) => (
              <TreeNode key={it.id} item={byId.get(it.id) ?? it} byId={byId} depth={0} active={active} />
            ))}
          </ul>
        )}
      </div>

      {active && (
        <div className="dashboard-grid">
          <div className="panel-subtle">
            <h3 style={{ marginBottom: 10 }}>Create curriculum item</h3>
            <SignedForm ticket={tickets.createCurriculumItem} submitLabel="Create curriculum item">
              <div className="form-grid">
                <SelectField
                  label="Item kind"
                  name="kind"
                  id="cur-create-kind"
                  options={[
                    { id: 'OBJECTIVE', label: 'Objective' },
                    { id: 'TOPIC', label: 'Topic' },
                    { id: 'CHAPTER', label: 'Chapter' },
                    { id: 'UNIT', label: 'Unit' },
                    { id: 'CONCEPT', label: 'Concept' }
                  ]}
                />
                <Field label="Curriculum item title" name="title" required />
              </div>
              <div className="form-grid">
                <SelectField
                  label="Origin"
                  name="origin"
                  id="cur-create-origin"
                  options={[
                    { id: 'MANUAL', label: 'Manual' },
                    { id: 'SOURCE', label: 'Source-linked (evidence required)' }
                  ]}
                />
                <SelectField
                  label="Source evidence (required for Source-linked)"
                  name="evidenceId"
                  id="cur-create-evidence"
                  options={evidenceOpts}
                />
              </div>
            </SignedForm>
          </div>

          {activeItems.length >= 2 && (
            <div className="panel-subtle">
              <h3 style={{ marginBottom: 10 }}>Link curriculum items</h3>
              <SignedForm ticket={tickets.linkCurriculumItems} submitLabel="Link curriculum items" submitVariant="secondary">
                <div className="form-grid">
                  <SelectField label="Parent / source item" name="parentId" id="cur-link-parent" options={itemOpts} />
                  <SelectField label="Child / related item" name="childId" id="cur-link-child" options={itemOpts} defaultValue={itemOpts[1]?.id} />
                </div>
                <div className="form-grid">
                  <SelectField
                    label="Relationship kind"
                    name="kind"
                    id="cur-link-kind"
                    options={[
                      { id: 'CONTAINS', label: 'Contains (hierarchy edge)' },
                      { id: 'RELATED', label: 'Related (non-containment)' }
                    ]}
                  />
                  <SelectField
                    label="Action"
                    name="action"
                    id="cur-link-action"
                    options={[
                      { id: 'ADD', label: 'Add link' },
                      { id: 'REMOVE', label: 'Deactivate link (keep history)' }
                    ]}
                  />
                </div>
              </SignedForm>
            </div>
          )}
        </div>
      )}

      {o.pendingPreviews.length > 0 && (
        <div style={{ display: 'grid', gap: 10 }}>
          <h3>Pending curriculum revision previews</h3>
          {o.pendingPreviews.map((cs: any) => {
            const previous = evidenceOpts.find(option => option.id === cs.impact.before.evidence_id);
            const proposed = evidenceOpts.find(option => option.id === cs.impact.after.evidenceId);
            return <div key={cs.id} className="panel-subtle" style={{ display: 'grid', gap: 8 }}>
              <strong>{cs.impact.before.title} → {cs.impact.after.title}</strong>
              {previous && <small>Current evidence · {previous.label}</small>}
              {proposed && <small>Proposed evidence · {proposed.label}</small>}
              <small className="muted">Target revision {cs.impact.after.revisionNo}{cs.impact.rationale ? ` · ${cs.impact.rationale}` : ''}</small>
              {cs.impact.kind === 'TOPIC' && <p className="muted">This revision keeps the topic’s links and scheduled work.</p>}
              {active && (
                <div className="toolbar">
                  <SignedForm ticket={cs.confirmTicket} submitLabel="Confirm revision" submitSize="sm">
                    <CheckField label="Confirm curriculum revision" name="confirmed" required />
                  </SignedForm>
                  {cs.dismissTicket && <SignedForm ticket={cs.dismissTicket} submitLabel="Dismiss revision" submitVariant="secondary" submitSize="sm" />}
                </div>
              )}
            </div>;
          })}
        </div>
      )}

      {o.items.length > 0 && (
        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 640, color: 'var(--royal)' }}>
            Curriculum item details, revisions &amp; archive ({o.items.length})
          </summary>
          <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
            {o.items.map((it: any) => (
              <div key={it.id} className="panel-subtle" style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <strong>{it.currentRevision.title} ({it.kind}) · Rev {it.currentRevision.revision_no}</strong>
                  <StatusBadge state={it.archived ? 'ARCHIVED' : it.applicability} />
                </div>
                {active && !it.archived && (
                  <SignedForm ticket={it.previewRevisionTicket} submitLabel="Preview revision" submitVariant="secondary" submitSize="sm">
                    <div className="form-grid">
                      <Field label="Revised title" name="title" defaultValue={it.currentRevision.title} required />
                      <SelectField
                        label="Revised origin"
                        name="origin"
                        defaultValue={it.currentRevision.origin}
                        options={[
                          { id: 'MANUAL', label: 'Manual' },
                          { id: 'SOURCE', label: 'Source-linked (evidence required)' }
                        ]}
                      />
                      <SelectField
                        label="Revised evidence link"
                        name="evidenceId"
                        defaultValue={it.currentRevision.evidence_id ?? ''}
                        options={evidenceOpts}
                      />
                      <Field label="Revision rationale" name="rationale" />
                    </div>
                  </SignedForm>
                )}
                {it.previewSourceTopicTicket && (
                  <SignedForm ticket={it.previewSourceTopicTicket} submitLabel="Compare topic with source" submitVariant="secondary" submitSize="sm">
                    <SelectField label="Topic suggestion" name="candidateId" options={topicOpts} required />
                  </SignedForm>
                )}
                {active && (it.archived ? (
                  <SignedForm ticket={it.restoreTicket} submitLabel="Restore curriculum item" submitVariant="secondary" submitSize="sm">
                    <CheckField label="Confirm restore item" name="confirmed" required />
                  </SignedForm>
                ) : (
                  <SignedForm ticket={it.archiveTicket} submitLabel="Archive curriculum item" submitVariant="danger" submitSize="sm">
                    <CheckField label="Confirm archive item" name="confirmed" required />
                  </SignedForm>
                ))}
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

export function CurriculumHubView({ state }: { state: V2State }) {
  const { modules = [] } = state.data;

  const knownModules = modules.filter((m: any) => m.outline?.scopeKnown);
  const totalObj = knownModules.reduce((s: number, m: any) => s + (m.outline?.denominator ?? 0), 0);
  const totalCov = knownModules.reduce((s: number, m: any) => s + (m.outline?.coveredCurrentCount ?? 0), 0);
  const totalProg = knownModules.reduce((s: number, m: any) => s + (m.outline?.inProgressCount ?? 0), 0);
  const totalNot = knownModules.reduce((s: number, m: any) => s + (m.outline?.notStartedCount ?? 0), 0);

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="workspace-hero">
        <div>
          <h1>Curriculum</h1>
          <p>Track recorded curriculum structure and objective coverage across your modules.</p>
        </div>
      </header>

      <section className="panel" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 22 }}>
        <CoverageRing covered={totalCov} inProgress={totalProg} notStarted={totalNot} size={120} />
        <div style={{ flex: '1 1 280px', display: 'grid', gap: 8 }}>
          <h2>Known-scope curriculum coverage</h2>
          <p className="muted" style={{ margin: 0 }}>
            {totalCov} of {totalObj} distinct active objective(s) covered across {knownModules.length} known-scope module(s).
          </p>
          <div className="notice-banner" style={{ marginTop: 4 }}>
            <AlertCircle size={17} aria-hidden="true" style={{ flex: 'none' }} />
            <span>
              Coverage is not mastery or a grade. Modules with unknown scope withhold completeness ratios honestly. Optional spatial Curriculum Explorer (EX-01) is disabled.
            </span>
          </div>
        </div>
      </section>

      {modules.length === 0 ? (
        <div className="empty-state">Register a module in Programmes to track curriculum coverage.</div>
      ) : (
        <div className="cards-grid">
          {modules.map((m: any) => {
            const o = m.outline;
            return (
              <a key={m.id} href={m.href} className="card-link">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="kpi-icon" style={{ width: 34, height: 34 }}>
                    <GitBranch size={17} aria-hidden="true" />
                  </span>
                  {m.code && <span className="state-pill">{m.code}</span>}
                </div>
                <strong style={{ fontSize: '1.08rem', marginTop: 4 }}>{m.title}</strong>
                <small className="muted">{m.programme}</small>
                {!o ? (
                  <p className="muted">Coverage unavailable</p>
                ) : !o.scopeKnown ? (
                  <div className="panel-subtle" style={{ padding: 10, marginTop: 'auto' }}>
                    <span className="state-pill" data-tone="warning">Scope unknown</span>
                    <small className="muted" style={{ display: 'block', marginTop: 4 }}>
                      {o.distinctObjectiveCount} objective(s) recorded · completeness withheld
                    </small>
                  </div>
                ) : o.denominator === 0 ? (
                  <p className="muted" style={{ marginTop: 'auto' }}>No objectives recorded</p>
                ) : (
                  <div style={{ marginTop: 'auto', display: 'grid', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
                      <span>
                        <strong>{o.coveredCurrentCount}</strong> / {o.denominator} covered
                      </span>
                      {o.coveredPriorRevisionCount > 0 && (
                        <span style={{ color: 'var(--warning)', fontSize: '0.78rem' }}>
                          {o.coveredPriorRevisionCount} prior rev
                        </span>
                      )}
                    </div>
                    <StackedCoverageBar
                      covered={o.coveredCurrentCount}
                      inProgress={o.inProgressCount}
                      notStarted={o.notStartedCount}
                    />
                  </div>
                )}
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
