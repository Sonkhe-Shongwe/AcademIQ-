import { useEffect, useState } from 'react';
import { Cpu, ShieldCheck, Sparkles, Terminal } from 'lucide-react';
import type { V2State } from '../types';
import { CheckField, SelectField, SignedForm } from '../components/SignedForm';
import { StatusBadge } from '../components/StatusBadge';
import { MemoryBudgetGauge } from '../components/Charts';

const AI_OPS = [
  { id: 'MAP_CURRICULUM', label: 'MAP_CURRICULUM (local CPU AI worker — reviewable candidates only)' },
  { id: 'EXTRACT_FACTS', label: 'EXTRACT_FACTS (local CPU AI worker — narrative dates/weights)' },
  { id: 'COMPARE_REVISIONS', label: 'COMPARE_REVISIONS (local CPU AI worker)' },
  { id: 'PROPOSE_ORGANIZATION', label: 'PROPOSE_ORGANIZATION (local CPU AI worker)' }
];

const RULE_OPS = [
  { id: 'MAP_CURRICULUM', label: 'Map curriculum topics and objectives (offline rules)' },
  { id: 'PROPOSE_ORGANIZATION', label: 'Generate offline organization checklist (missing fields / coverage gaps)' }
];

const DOCUMENT_ROLES = [
  { id: 'AUTO', label: 'Detect automatically' },
  { id: 'COURSE_OUTLINE', label: 'Course outline or Tutorial Letter 101' },
  { id: 'TEXTBOOK', label: 'Textbook' },
  { id: 'STUDY_GUIDE', label: 'Study guide' },
  { id: 'SUPPLEMENTARY', label: 'Supplementary material' },
  { id: 'UNKNOWN', label: 'Unknown' }
];

interface OrganizationBatch {
  batchId: string;
  state: string;
  alignment?: { state: string };
  sources: {
    revisionId: string;
    state: string;
    role: string;
    roleBasis: string;
    candidateCount: number;
    failureCode: string | null;
    jobId: string | null;
    coverage?: {
      totalPages: number | null;
      pagesRead?: number;
      pagesWithText?: number;
      oversizedPages?: number;
      omittedCandidates?: number;
      unreadableLines?: number;
    };
  }[];
}

interface AlignmentEvidence {
  id: string;
  sourceTitle: string;
  label: string;
  revisionId: string;
  anchorId: string;
  pageIndex: number;
  printedLabel: string | null;
  excerpt: string;
  rejected: boolean;
}

interface AlignmentReviewPage {
  state: string;
  totals?: { prescribed: number; equivalents: number; additionalCandidates: number };
  nextHref: string | null;
  previousHref: string | null;
  unlinked: AlignmentEvidence[];
  rows: {
    index: number;
    label: string;
    reason: string;
    authority: AlignmentEvidence | null;
    materials: AlignmentEvidence[];
    materialCount: number;
    decision: { action: 'SELECT' | 'EXCLUDE'; materialId: string | null } | null;
    selectTicket: string | null;
    excludeTicket: string | null;
  }[];
}

function MappingEvidence({ evidence }: { evidence: AlignmentEvidence }) {
  return (
    <div>
      <p><strong>{evidence.sourceTitle}</strong> / {evidence.label}
        {evidence.printedLabel !== null && ' / printed page ' + evidence.printedLabel}
        {' / page index ' + evidence.pageIndex}
        <small> / Revision {evidence.revisionId} / Anchor {evidence.anchorId}</small>
      </p>
      {evidence.excerpt && <blockquote>{evidence.excerpt}</blockquote>}
    </div>
  );
}

function AlignmentReview({ page }: { page: AlignmentReviewPage }) {
  return (
    <section aria-label="Cross-source alignment">
      <h3>Cross-source alignment</h3>
      {page.totals && <p>{page.totals.prescribed} prescribed chapter links / {page.totals.equivalents} objective matches /
        {' '}{page.totals.additionalCandidates} textbook chapters without a link</p>}
      {page.state === 'EVIDENCE_LIMIT' && <p>The selected sources exceed the comparison limit.</p>}
      {page.state === 'MISSING_SOURCE_ROLES' && <p>Select a course outline and learning material for comparison.</p>}
      {page.state === 'PARTIAL' && <p>Some evidence or proposed links could not be compared in this batch.</p>}
      {page.rows.length ? (
        <ul className="clean-list">
          {page.rows.map(row => (
            <li key={row.index} className="panel-subtle">
              <h4>{row.label}</h4>
              <p>{row.reason}</p>
              {row.authority && <MappingEvidence evidence={row.authority} />}
              {row.materials.map(item => <MappingEvidence key={item.id} evidence={item} />)}
              {row.materialCount > row.materials.length && <p>Showing {row.materials.length} of {row.materialCount} alternatives.</p>}
              {row.decision && <p>Review choice: {row.decision.action === 'EXCLUDE' ? 'Excluded' :
                row.materials.find(item => item.id === row.decision?.materialId)?.label ?? 'Selected evidence'}</p>}
              {row.selectTicket && (
                <SignedForm ticket={row.selectTicket} submitLabel="Use selected evidence" submitVariant="secondary">
                  <SelectField label="Source evidence to use" name="materialId" defaultValue={row.decision?.materialId ?? undefined}
                    options={row.materials.filter(item => !item.rejected).map(item => ({ id: item.id, label: item.sourceTitle + ' / ' + item.label }))} />
                </SignedForm>
              )}
              <SignedForm ticket={row.excludeTicket} submitLabel="Exclude this mapping" submitVariant="secondary" />
            </li>
          ))}
        </ul>
      ) : <p>No mapping records on this page.</p>}
      {page.unlinked.length > 0 && (
        <div><h4>Textbook chapters without a link</h4>
          {page.unlinked.map(item => <MappingEvidence key={item.id} evidence={item} />)}
        </div>
      )}
      {page.previousHref && <a href={page.previousHref}>Previous mappings</a>}{' '}
      {page.nextHref && <a href={page.nextHref}>Next mappings</a>}
    </section>
  );
}

interface SetupPreview {
  items: {
    candidateId: string;
    kind: string;
    title: string;
    sourceTitle: string;
    pageIndex: number;
    printedLabel: string | null;
    anchorId: string;
    excerpt: string;
    supportingEvidenceIds: string[];
  }[];
  edges: { parent: string; child: string }[];
  scopeKnown: boolean;
  flags: {
    missingOutline: boolean;
    incompleteSources: number;
    competingOutlines: number;
    incompatibleCandidates: number;
    existingItems: number;
    omittedByLimit: number;
    evidenceLimitReached: boolean;
    alignmentPartial: boolean;
  };
}

type SetupState =
  { completed: { added: number; links: number; excluded: number } } |
  { plan: SetupPreview; confirmTicket: string | null };

function SetupReview({ setup }: { setup: SetupState }) {
  if ('completed' in setup) return (
    <section aria-label="Curriculum setup">
      <h3>Curriculum setup</h3>
      <p role="status">Curriculum setup confirmed. {setup.completed.added} items and {setup.completed.links} links added.</p>
    </section>
  );
  const { plan, confirmTicket } = setup;
  const titles = new Map(plan.items.map(item => [item.candidateId, item.title]));
  const parents = new Map<string, string[]>();
  for (const edge of plan.edges) {
    const title = titles.get(edge.parent);
    if (title) parents.set(edge.child, [...(parents.get(edge.child) ?? []), title]);
  }
  return (
    <section aria-label="Curriculum setup">
      <h3>Curriculum setup</h3>
      <p>{plan.items.length} proposed items / {plan.edges.length} proposed links.</p>
      {!plan.scopeKnown && <p>Complete curriculum coverage is unknown.</p>}
      {plan.flags.missingOutline && <p>Choose a course outline to propose curriculum from stated scope.</p>}
      {!!plan.flags.incompleteSources && <p>Some course documents have incomplete evidence.</p>}
      {!!plan.flags.competingOutlines && <p>Competing revisions of a course outline were excluded.</p>}
      {!!plan.flags.incompatibleCandidates && <p>Some candidate titles exceed the curriculum item limit.</p>}
      {!!plan.flags.existingItems && <p>Existing or archived curriculum records were left in place.</p>}
      {(plan.flags.omittedByLimit > 0 || plan.flags.evidenceLimitReached) && <p>The preview reached its processing limit.</p>}
      {plan.flags.alignmentPartial && <p>Some alignment evidence remains unresolved or outside the preview.</p>}
      {confirmTicket ? (
        <SignedForm ticket={confirmTicket} submitLabel="Confirm curriculum setup" submittingLabel="Creating curriculum...">
          <p>Keep the items you want. A link is added when both items are selected.</p>
          <ul className="clean-list">
            {plan.items.map(item => (
              <li key={item.candidateId} className="panel-subtle">
                <CheckField label={item.kind + ' / ' + item.title} name="selectedId" value={item.candidateId} defaultChecked />
                <p>{item.sourceTitle} / page index {item.pageIndex}
                  {item.printedLabel !== null && ' / printed page ' + item.printedLabel}
                  <small> / Anchor {item.anchorId}</small>
                </p>
                {parents.has(item.candidateId) && <p>Under {parents.get(item.candidateId)?.join(', ')}</p>}
                {!!item.supportingEvidenceIds.length && <p>{item.supportingEvidenceIds.length} supporting source references</p>}
                <blockquote>{item.excerpt}</blockquote>
              </li>
            ))}
          </ul>
          <CheckField label="Create the selected curriculum items and links" name="confirmed" required />
        </SignedForm>
      ) : <p>No new curriculum items are available to confirm.</p>}
    </section>
  );
}

export function ModuleOrganizationSection({ moduleData }: { moduleData: any }) {
  const { module: m, active, documents, organization, tickets } = moduleData;
  const { provider, activeConsent, aiJobs = [], orgCandidates = [], candidatePage, alignment, setup } = organization;
  const [batch, setBatch] = useState<OrganizationBatch | null>(organization.batch ?? null);
  const batchRunning = batch?.state === 'RUNNING' || batch?.state === 'CANCELLING';
  const batchId = batch?.batchId;
  const moduleId: string = m.id;
  useEffect(() => {
    if (!batchRunning || !batchId) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ module: moduleId, organizationBatch: batchId });
    let timer = 0;
    async function refresh() {
      try {
        const response = await fetch('/organization-batch?' + query, { signal: controller.signal });
        if (!response.ok) return;
        const current: OrganizationBatch = await response.json();
        if (controller.signal.aborted) return;
        setBatch(current);
        if (current.state === 'RUNNING' || current.state === 'CANCELLING') {
          timer = window.setTimeout(refresh, 850);
        }
      } catch {
        // The refresh link still works if the page loses its local connection.
      }
    }
    timer = window.setTimeout(refresh, 850);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [batchId, batchRunning, moduleId]);

  const revOpts = [
    { id: '', label: 'None (checklist / unconsented probe)' },
    ...(documents?.revisions ?? []).map((r: any) => ({
      id: r.id,
      recordedAt: r.recorded_at_ms as number,
      label: `${r.sourceTitle} · Rev ${r.id} (${r.effective_date ?? 'Unknown date'})`
    }))
  ];

  const batchOptions = revOpts.slice(1).sort((a, b) =>
    ('recordedAt' in b ? b.recordedAt : 0) - ('recordedAt' in a ? a.recordedAt : 0)
  ).slice(0, 100);

  return (
    <section className="panel" id="module-organization" tabIndex={-1} style={{ display: 'grid', gap: 16 }}>
      <div className="panel-head" style={{ marginBottom: 0 }}>
        <div className="panel-head-title">
          <Sparkles aria-hidden="true" style={{ color: 'var(--ai-accent)' }} />
          <h2>Organization assistant and local AI opt-in (ADR-080)</h2>
        </div>
        <StatusBadge
          state={activeConsent ? 'GRANTED' : 'PENDING'}
          label={activeConsent ? 'Opt-in active' : 'Opt-in OFF'}
          tone={activeConsent ? 'ai' : 'neutral'}
        />
      </div>

      <div className="notice-banner" data-tone="ai" role="status">
        <ShieldCheck size={18} aria-hidden="true" style={{ flex: 'none', marginTop: 2 }} />
        <div>
          <strong>
            Local AI status:{' '}
            {activeConsent
              ? `Opted-in active (${provider.id}@${provider.version} · License: ${provider.license} · Consent: ${activeConsent.id})`
              : 'Opt-in available (currently OFF — consent required)'}
          </strong>
          <div style={{ marginTop: 4 }}>
            Mandatory manual and deterministic rule-based organization active · R0 cost ($0.00) · Zero remote transfer · Confirmed facts cannot be mutated automatically.
          </div>
          <small className="muted" style={{ display: 'block', marginTop: 4 }}>
            Exploratory natural-language / conversational AI commands (EX-02) are not enabled and are evaluated separately.
          </small>
        </div>
      </div>

      {active && (
        <div className="panel-subtle">
          {activeConsent ? (
            <SignedForm ticket={tickets.revokeAiConsent} submitLabel="Revoke local AI consent" submitVariant="danger" submitSize="sm">
              <CheckField
                label={`Revoke local AI consent for ${provider.id}`}
                name="confirmed"
                required
              />
            </SignedForm>
          ) : (
            <SignedForm ticket={tickets.grantAiConsent} submitLabel="Grant local AI consent">
              <CheckField
                label={`Grant opt-in offline local AI consent (${provider.id} · digest ${provider.modelDigest.slice(0, 12)} · license ${provider.license} · R0 offline CPU worker < 250 MB target)`}
                name="confirmed"
                required
              />
            </SignedForm>
          )}
        </div>
      )}

      {active && (
        <div className="dashboard-grid">
          <div className="panel-subtle">
            <h3 style={{ marginBottom: 10 }}>Local neural organisation</h3>
            <SignedForm
              ticket={tickets.requestOrganizationProposal}
              submitLabel="Run local AI organization"
              submittingLabel="Running isolated local CPU worker…"
            >
              <SelectField
                label="Local AI operation (candidate-only isolated worker)"
                name="operation"
                id="org-ai-op"
                options={AI_OPS}
                defaultValue="MAP_CURRICULUM"
              />
              <SelectField
                label="Staged document revision for local AI inference"
                name="sourceRevisionId"
                id="org-ai-rev"
                options={revOpts}
                defaultValue={revOpts[1]?.id ?? ''}
              />
            </SignedForm>
          </div>

          <div className="panel-subtle">
            <h3 style={{ marginBottom: 10 }}>Offline deterministic rules</h3>
            <SignedForm
              ticket={tickets.runRuleOrganization}
              submitLabel="Run offline rule-based organization"
              submittingLabel="Applying offline rule engine…"
              submitVariant="secondary"
            >
              <SelectField
                label="Offline rule fallback operation (zero model required)"
                name="operation"
                id="org-rule-op"
                options={RULE_OPS}
                defaultValue="MAP_CURRICULUM"
              />
              <SelectField
                label="Staged document revision for offline rules"
                name="sourceRevisionId"
                id="org-rule-rev"
                options={revOpts}
                defaultValue={revOpts[1]?.id ?? ''}
              />
            </SignedForm>
          </div>
        </div>
      )}

      {active && activeConsent && batchOptions.length > 0 && (
        <SignedForm
          ticket={tickets.startOrganizationBatch}
          submitLabel="Analyze selected documents"
          submittingLabel="Starting document analysis…"
          submitDisabled={batchRunning}
        >
          <fieldset id="org-batch-selection">
            <legend>Document revisions to analyze (up to 20)</legend>
            <p>Choose any available course documents. Correct a role before starting, or leave automatic detection enabled.</p>
            {revOpts.length - 1 > batchOptions.length && <p>The 100 most recent revisions are shown for batch analysis.</p>}
            {batchOptions.map(revision => (
              <div key={revision.id} className="panel-subtle">
                <CheckField label={revision.label} name="sourceRevisionId" value={revision.id} />
                <SelectField label={'Role for ' + revision.label} name={'role.' + revision.id} options={DOCUMENT_ROLES} />
              </div>
            ))}
          </fieldset>
        </SignedForm>
      )}

      {batch && (
        <section aria-label="Document analysis results">
          <h3>Document analysis results</h3>
          <p role="status">
            <StatusBadge state={batch.state} />{' '}
            {batch.sources.filter(source => !['QUEUED', 'RUNNING'].includes(source.state)).length}/{batch.sources.length} revisions accounted for
          </p>
          <a href={window.location.pathname + window.location.search}>Refresh progress and suggestions</a>
          {batch.state === 'RUNNING' && (
            <SignedForm ticket={organization.cancelBatchTicket} submitLabel="Cancel document analysis" submitVariant="secondary" />
          )}
          <ul className="clean-list">
            {batch.sources.map(source => (
              <li key={source.revisionId}>
                {revOpts.find(revision => revision.id === source.revisionId)?.label ?? source.revisionId}
                {' · '}{DOCUMENT_ROLES.find(role => role.id === source.role)?.label ?? 'Unknown'}
                {source.roleBasis === 'SOURCE_TITLE' ? ' (suggested from title)' : source.roleBasis === 'USER' ? ' (chosen)' : ''}
                {' · '}<StatusBadge state={source.state} />{' · '}{source.candidateCount} reviewable suggestions
                {source.coverage?.totalPages != null &&
                  <span> / {source.coverage.pagesRead ?? 0}/{source.coverage.totalPages} pages inspected</span>}
                {source.coverage?.pagesWithText != null && source.coverage.pagesWithText < (source.coverage.pagesRead ?? 0) &&
                  <span> / {source.coverage.pagesWithText} pages with usable text</span>}
                {!!source.coverage?.oversizedPages && <span> / {source.coverage.oversizedPages} pages exceeded the page limit</span>}
                {!!source.coverage?.unreadableLines && <span> / {source.coverage.unreadableLines} lines could not be inspected</span>}
                {!!source.coverage?.omittedCandidates &&
                  <span> / {source.coverage.omittedCandidates} suggestions beyond the result limit</span>}
                {source.jobId && source.candidateCount > 0 && (
                  <> <a href={'/?' + new URLSearchParams({ area: 'organisation', module: moduleId,
                    organizationBatch: batch.batchId, batchJob: source.jobId })}>Browse source suggestions</a></>
                )}
                {source.failureCode && <small> · {source.failureCode.replaceAll('_', ' ').toLowerCase()}</small>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {batch?.alignment && (
        <p><a href={'/?' + new URLSearchParams({ area: 'organisation', module: moduleId,
          organizationBatch: batch.batchId, alignment: '0' })}>Review cross-source alignment</a></p>
      )}
      {alignment && <AlignmentReview page={alignment} />}
      {batch && ['SUCCEEDED', 'PARTIAL'].includes(batch.state) && (
        <p><a href={'/?' + new URLSearchParams({ area: 'organisation', module: moduleId,
          organizationBatch: batch.batchId, courseSetup: '1' })}>Preview curriculum setup</a></p>
      )}
      {setup && <SetupReview setup={setup} />}

      <div>
        <h3 style={{ marginBottom: 8 }}>Isolated local AI worker runs</h3>
        {aiJobs.length === 0 ? (
          <p className="muted">No local AI worker runs recorded yet.</p>
        ) : (
          <ul className="clean-list">
            {aiJobs.map((j: any) => {
              const tel = j.limits?.telemetry;
              const rssBytes = tel?.peakObservedWorkerRssBytes || tel?.workerPeakRssBytes;
              const rssMb = rssBytes ? rssBytes / 1_000_000 : null;
              const latMs = tel?.inferenceMs !== undefined ? `${tel.inferenceMs} ms infer` : '';
              return (
                <li key={j.id} className="panel-subtle" style={{ display: 'grid', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <span>
                      Worker job <span className="mono">{j.id}</span> · Adapter: {j.adapter_version} · State: <strong>{j.state}</strong>
                      {j.limits?.reaped ? ' · OS PID reaped' : ''}
                      {rssMb !== null ? ` · ${rssMb.toFixed(1)} MB RSS` : ''}
                      {latMs ? ` · ${latMs}` : ''}
                      {' · Cost $0.00'}
                    </span>
                    <StatusBadge state={j.state} />
                  </div>
                  {rssMb !== null && <MemoryBudgetGauge usedMb={rssMb} />}
                  {j.cancelTicket && <SignedForm ticket={j.cancelTicket} submitLabel="Cancel local AI run" submitVariant="secondary" submitSize="sm" />}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div>
        <h3 style={{ marginBottom: 8 }}>Organization and fallback candidates (review required)</h3>
        {candidatePage && <p>Showing {orgCandidates.length} suggestions on this page of {candidatePage.total}.</p>}
        {orgCandidates.length === 0 ? (
          <p className="muted">No organization or fallback candidates generated for {m.label} yet.</p>
        ) : (
          <ul className="clean-list">
            {orgCandidates.map((c: any) => {
              const title = String(c.value?.title ?? c.value?.entityKey ?? c.field);
              const meta = c.value?.inferredBy
                ? ` · Inferred by: ${c.value.inferredBy}${c.value.confidence !== undefined ? ` (conf ${c.value.confidence})` : ''}`
                : '';
              const provenance = c.locator?.kind === 'structured_curriculum_line'
                ? [c.locator.headingExcerpt, c.locator.excerpt, ...(c.locator.continuations ?? []).map((part: { excerpt: string }) => part.excerpt)].filter(Boolean).join(' ')
                : '';
              return (
                <li key={c.id} className="row-card">
                  <div>
                    <strong>{title}</strong> ({c.field}){meta}
                    {c.value?.interpretation && (
                      <small> / {c.value.interpretation === 'SOURCE_STATED' ? 'Stated in the source' : 'Inferred from a heading'}</small>
                    )}
                    {provenance && <blockquote>{provenance}</blockquote>}
                    <small className="muted" style={{ display: 'block', marginTop: 2 }}>
                      Evidence: {c.evidence_state} · Review state: <strong>{c.review_state}</strong> · Revision {c.revision_id} · Page index {c.page_index ?? 'None'} · Printed label {c.printed_label ?? 'None'}
                    </small>
                  </div>
                  <StatusBadge state={c.review_state} />
                </li>
              );
            })}
          </ul>
        )}
        {candidatePage?.firstHref && <a href={candidatePage.firstHref}>First suggestions</a>}{' '}
        {candidatePage?.nextHref && <a href={candidatePage.nextHref}>Next suggestions</a>}
      </div>
    </section>
  );
}

export function LocalAiStudioView({ state }: { state: V2State }) {
  const { modules = [], recentJobs = [], recentCandidates = [] } = state.data;
  const provider = state.provider;
  const activeCount = modules.filter((m: any) => m.consented).length;

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="workspace-hero">
        <div>
          <h1>Local AI</h1>
          <p>On-demand CPU-only academic intelligence, explicit per-module consent, deterministic rule fallback and worker telemetry.</p>
        </div>
        <a className="btn btn-secondary btn-sm" href="/?area=documents">Open library</a>
      </header>

      <div className="notice-banner" data-tone="ai" role="status">
        <ShieldCheck size={18} aria-hidden="true" style={{ flex: 'none', marginTop: 2 }} />
        <div>
          <strong>
            Primary local model: {provider.id}@{provider.version} ({provider.license}) · R0 cost ($0.00) · Zero remote transfer
          </strong>
          <div style={{ marginTop: 4 }}>
            The isolated CPU worker exits after each job. Its memory target is below 250 MB. Review suggestions before applying them to academic records.
          </div>
          <small className="muted" style={{ display: 'block', marginTop: 4 }}>
            Exploratory natural-language / conversational AI commands (EX-02) are not enabled.
          </small>
        </div>
      </div>

      <section className="panel" aria-label="Local AI capability overview">
        <div className="panel-head" style={{ marginBottom: 10 }}>
          <div className="panel-head-title">
            <Cpu aria-hidden="true" />
            <h2>What Local AI Can Do</h2>
          </div>
          <span className="muted" style={{ fontSize: '0.8rem' }}>Review-only proposals · Human approval required</span>
        </div>
        <div className="cards-grid">
          {[
            ['Curriculum Mapping', 'Proposes module topics, learning objectives and hierarchy edges from staged documents.'],
            ['Fact Extraction', 'Extracts narrative dates, weights and syllabus anchors with printed page provenance.'],
            ['Revision Comparison', 'Compares newly imported syllabus revisions against confirmed academic facts without overwriting work.'],
            ['Organisation Audit', 'Detects missing metadata or coverage gaps alongside offline deterministic rule checklists.']
          ].map(([title, desc]) => (
            <div key={title} className="panel-subtle" style={{ padding: '10px 12px', display: 'grid', gap: 4 }}>
              <strong style={{ fontSize: '0.88rem' }}>{title}</strong>
              <small className="muted">{desc}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="kpi-strip">
        <div className="kpi-tile">
          <span className="kpi-icon is-ai"><Sparkles size={20} aria-hidden="true" /></span>
          <div>
            <span className="kpi-label">Modules opted-in</span>
            <strong className="kpi-value">{activeCount} / {modules.length}</strong>
          </div>
        </div>
        <div className="kpi-tile">
          <span className="kpi-icon"><Cpu size={20} aria-hidden="true" /></span>
          <div>
            <span className="kpi-label">Worker runs recorded</span>
            <strong className="kpi-value">{recentJobs.length}</strong>
          </div>
        </div>
        <div className="kpi-tile">
          <span className="kpi-icon"><Terminal size={20} aria-hidden="true" /></span>
          <div>
            <span className="kpi-label">Reviewable suggestions</span>
            <strong className="kpi-value">{recentCandidates.length}</strong>
          </div>
        </div>
        <div className="kpi-tile">
          <span className="kpi-icon"><ShieldCheck size={20} aria-hidden="true" /></span>
          <div>
            <span className="kpi-label">External cost &amp; egress</span>
            <strong className="kpi-value">$0.00 · Offline</strong>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div className="panel-head-title">
            <Sparkles aria-hidden="true" />
            <h2>Per-module AI consent &amp; quick launch</h2>
          </div>
        </div>

        {modules.length === 0 ? (
          <div className="empty-state">Register a module in Programmes to manage local AI consent.</div>
        ) : (
          <div className="cards-grid">
            {modules.map((m: any) => (
              <div key={m.id} className="panel-subtle" style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <a href={m.href} style={{ fontWeight: 700 }}>{m.title}</a>
                  <StatusBadge
                    state={m.consented ? 'GRANTED' : 'PENDING'}
                    label={m.consented ? 'Local AI enabled' : 'Manual & rules'}
                    tone={m.consented ? 'ai' : 'neutral'}
                  />
                </div>
                <small className="muted">{m.programme} {m.code ? `· ${m.code}` : ''}</small>

                {m.consented ? (
                  <SignedForm ticket={m.revokeTicket} submitLabel="Revoke local AI consent" submitVariant="danger" submitSize="sm">
                    <CheckField label="Confirm revoke" name="confirmed" required />
                  </SignedForm>
                ) : (
                  <SignedForm ticket={m.grantTicket} submitLabel="Grant local AI consent" submitSize="sm">
                    <CheckField label="Grant opt-in local CPU AI consent ($0.00)" name="confirmed" required />
                  </SignedForm>
                )}

                {m.revisions.length > 0 && (
                  <SignedForm
                    ticket={m.consented ? m.runAiTicket : m.runRuleTicket}
                    submitLabel={m.consented ? 'Run local AI organization' : 'Run offline rule-based organization'}
                    submittingLabel={m.consented ? 'Running isolated local CPU worker…' : 'Applying offline rule engine…'}
                    submitVariant="secondary"
                    submitSize="sm"
                  >
                    <SelectField label="Operation" name="operation" options={m.consented ? AI_OPS : RULE_OPS} />
                    <SelectField label="Revision" name="sourceRevisionId" options={m.revisions} />
                  </SignedForm>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="dashboard-grid">
        <section className="panel">
          <h2 style={{ marginBottom: 12 }}>Worker telemetry</h2>
          {recentJobs.length === 0 ? (
            <div className="empty-state">No isolated local AI worker runs recorded yet.</div>
          ) : (
            <ul className="clean-list">
              {recentJobs.slice(0, 10).map((j: any) => {
                const tel = j.limits?.telemetry;
                const rssBytes = tel?.peakObservedWorkerRssBytes || tel?.workerPeakRssBytes;
                const rssMb = rssBytes ? rssBytes / 1_000_000 : null;
                return (
                  <li key={j.id} className="panel-subtle" style={{ display: 'grid', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong>{j.module_code || j.module_label} · {j.source_title}</strong>
                      <StatusBadge state={j.state} />
                    </div>
                    <small className="muted">
                      {j.adapter_version} {j.limits?.reaped ? '· OS PID reaped' : ''} {tel?.inferenceMs !== undefined ? `· ${tel.inferenceMs} ms` : ''} · $0.00
                    </small>
                    {rssMb !== null && <MemoryBudgetGauge usedMb={rssMb} />}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2 style={{ marginBottom: 12 }}>Recent grounded suggestions</h2>
          {recentCandidates.length === 0 ? (
            <div className="empty-state">No organization suggestions generated yet.</div>
          ) : (
            <ul className="clean-list">
              {recentCandidates.slice(0, 12).map((c: any) => (
                <li key={c.id} className="row-card">
                  <div style={{ minWidth: 0 }}>
                    <strong>{String(c.value?.title ?? c.value?.entityKey ?? c.field)}</strong>
                    <small className="muted" style={{ display: 'block' }}>
                      {c.module_code || c.module_label} · {c.field}
                      {c.value?.inferredBy ? ` · ${c.value.inferredBy}` : ''}
                    </small>
                  </div>
                  <StatusBadge state={c.review_state} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
