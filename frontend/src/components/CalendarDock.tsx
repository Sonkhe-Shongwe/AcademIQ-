import { useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Eye,
  Filter,
  Layers,
  ListChecks,
  Lock,
  PanelRight,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X
} from 'lucide-react';
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  COMMITMENT_CATEGORY_OPTIONS,
  LIFECYCLE_META,
  type EventCategoryId,
  type LifecycleStatusId,
  minsFromIso
} from '../lib/categories';
import { formatClockMinutes, type TimeFormatChoice } from '../lib/time';
import { CheckField, Field, SelectField, SignedForm } from './SignedForm';
import { StatusBadge } from './StatusBadge';
import { CapacityBar } from './Charts';

export type DockTabId = 'intelligence' | 'filters' | 'plan' | 'commitments' | 'agenda';

interface CalendarDockProps {
  activeTab: DockTabId;
  onTabChange: (tab: DockTabId) => void;
  onClose: () => void;
  dockMode: 'split' | 'overlay';
  canSplit: boolean;
  onToggleDockMode: () => void;
  data: any;
  tickets: Record<string, string | null>;
  visibleCategories: Record<EventCategoryId, boolean>;
  onToggleCategory: (cat: EventCategoryId) => void;
  onResetCategories: () => void;
  showAvailability: boolean;
  onToggleAvailability: (next: boolean) => void;
  showProposedOverlay: boolean;
  onToggleProposedOverlay: (next: boolean) => void;
  categoryCounts: Record<EventCategoryId, number>;
  timeFormat: TimeFormatChoice;
  onInspectSession: (sessionId: string, triggerEl?: HTMLElement | null) => void;
  onInspectCommitment: (commitmentId: string, triggerEl?: HTMLElement | null) => void;
  onInspectProposal: (proposalId: string, sessionId: string, triggerEl?: HTMLElement | null) => void;
}

export function CalendarDock({
  activeTab,
  onTabChange,
  onClose,
  dockMode,
  canSplit,
  onToggleDockMode,
  data,
  tickets,
  visibleCategories,
  onToggleCategory,
  onResetCategories,
  showAvailability,
  onToggleAvailability,
  showProposedOverlay,
  onToggleProposedOverlay,
  categoryCounts,
  timeFormat,
  onInspectSession,
  onInspectCommitment,
  onInspectProposal
}: CalendarDockProps) {
  const [rulesMode, setRulesMode] = useState<'commitments' | 'availability'>('commitments');
  const {
    view,
    capacity,
    sessions = [],
    deadlines = [],
    availability = [],
    commitments = [],
    activeProposals = [],
    intelligence
  } = data;

  const capSuff = intelligence?.capacitySufficiency;
  const missedImpact = intelligence?.missedImpact;
  const conflicts = intelligence?.conflicts ?? [];
  const protectedSummary = intelligence?.protectedSummary;
  const aiSignals = intelligence?.aiSignals;

  const hasIntelAlert =
    (missedImpact?.count ?? 0) > 0 ||
    conflicts.length > 0 ||
    activeProposals.length > 0 ||
    capSuff?.sufficient === false;

  const tabs: Array<{ id: DockTabId; label: string; fullLabel: string; icon: any; dot?: boolean }> = [
    { id: 'intelligence', label: 'Intel', fullLabel: 'Intelligence', icon: BrainCircuit, dot: hasIntelAlert },
    { id: 'filters', label: 'Tags', fullLabel: 'Categories & Legend', icon: Filter },
    { id: 'plan', label: 'Plan', fullLabel: 'Smart Plan Generator', icon: Sparkles },
    { id: 'commitments', label: 'Rules', fullLabel: 'Commitments & Availability', icon: SlidersHorizontal },
    { id: 'agenda', label: 'Agenda', fullLabel: 'Chronological Agenda', icon: ListChecks }
  ];

  // Combine agenda chronologically
  type AgendaEntry = {
    key: string;
    sortKey: string;
    kind: 'session' | 'proposal' | 'deadline';
    id: string;
    proposalId?: string;
    title: string;
    subtitle: string;
    date: string;
    category: EventCategoryId;
    lifecycleStatus: LifecycleStatusId;
    url?: string;
    raw: any;
  };
  const rawAgenda: AgendaEntry[] = [
    ...sessions.map((s: any): AgendaEntry => ({
      key: `s-${s.id}`,
      sortKey: s.startLocal,
      kind: 'session',
      id: s.id,
      title: s.title,
      subtitle: `${formatClockMinutes(minsFromIso(s.startLocal), timeFormat)}–${formatClockMinutes(minsFromIso(s.endLocal), timeFormat)} · ${s.moduleCode ?? s.moduleLabel}`,
      date: s.startLocal.slice(0, 10),
      category: (s.category ?? 'STUDY') as EventCategoryId,
      lifecycleStatus: (s.lifecycleStatus ?? s.state) as LifecycleStatusId,
      raw: s
    })),
    ...(showProposedOverlay
      ? activeProposals.flatMap((p: any): AgendaEntry[] =>
          (p.proposedSessions ?? []).map((ps: any): AgendaEntry => ({
            key: `p-${ps.id}`,
            sortKey: ps.startLocal,
            kind: 'proposal',
            id: ps.id,
            proposalId: p.id,
            title: ps.title,
            subtitle: `${formatClockMinutes(minsFromIso(ps.startLocal), timeFormat)}–${formatClockMinutes(minsFromIso(ps.endLocal), timeFormat)} · ${ps.moduleCode ?? ps.moduleLabel}`,
            date: ps.startLocal.slice(0, 10),
            category: 'AI_PROPOSED',
            lifecycleStatus: 'AWAITING_APPROVAL',
            raw: ps
          }))
        )
      : []),
    ...deadlines
      .filter((dl: any) => dl.date && dl.date >= view.date && dl.date < view.end)
      .map((dl: any): AgendaEntry => ({
        key: `d-${dl.assessmentId}`,
        sortKey: `${dl.date}T${dl.localTime ?? '23:59'}`,
        kind: 'deadline',
        id: dl.assessmentId,
        title: dl.title,
        subtitle: `${dl.localTime ? formatClockMinutes(Number(dl.localTime.slice(0, 2)) * 60 + Number(dl.localTime.slice(3, 5)), timeFormat) : 'Date-only'} · ${dl.moduleCode ?? dl.moduleLabel}`,
        date: dl.date,
        category: (dl.category ?? 'DEADLINE') as EventCategoryId,
        lifecycleStatus: 'PLANNED',
        url: dl.url,
        raw: dl
      }))
  ];
  const agendaItems = rawAgenda
    .filter((it) => visibleCategories[it.category] !== false)
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  return (
    <aside
      className={`calendar-dock${dockMode === 'overlay' ? ' is-overlay' : ''}`}
      aria-label="Planner intelligence and controls"
    >
      <div className="calendar-dock-tabs">
        <div className="calendar-dock-tabstrip" role="tablist" aria-label="Dock panels">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                className="dock-tab-btn"
                title={tab.fullLabel}
                aria-label={tab.fullLabel}
                aria-selected={activeTab === tab.id}
                onClick={() => onTabChange(tab.id)}
              >
                <Icon size={11} aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.dot && <span className="dock-alert-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <div className="dock-actions">
          {canSplit && (
            <button
              type="button"
              className="dock-close-btn"
              title={dockMode === 'overlay' ? 'Dock panel side-by-side' : 'Float panel as overlay'}
              aria-label={dockMode === 'overlay' ? 'Dock panel side-by-side' : 'Float panel as overlay'}
              onClick={onToggleDockMode}
            >
              {dockMode === 'overlay' ? <PanelRight size={13} aria-hidden="true" /> : <Layers size={13} aria-hidden="true" />}
            </button>
          )}
          <button
            type="button"
            className="dock-close-btn"
            aria-label="Close contextual panel"
            onClick={onClose}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="calendar-dock-body">
        {activeTab === 'intelligence' && (
          <>
            {/* 1. Active Solver Proposal Comparison */}
            {activeProposals.length > 0 &&
              activeProposals.slice(0, 2).map((prop: any) => (
                <section key={prop.id} className="dock-card" style={{ borderColor: 'var(--ai-border)', background: 'var(--ai-surface)' }}>
                  <div className="dock-card-head">
                    <strong style={{ fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Sparkles size={14} aria-hidden="true" style={{ color: 'var(--ai-accent)' }} />
                      Proposed schedule ({prop.solverStatus})
                    </strong>
                    <span className="provenance-pill" data-kind="SOLVER_PROPOSAL">Awaiting approval</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    Reason: <strong>{String(prop.reason).replace(/_/g, ' ').toLowerCase()}</strong>.{' '}
                    +{prop.comparison.added.length} new · {prop.comparison.removed.length} retired ·{' '}
                    {prop.comparison.protected.length} protected untouched.
                    {prop.shortfallMinutes > 0 && ` (${prop.shortfallMinutes} min unscheduled shortfall.)`}
                  </p>
                  <label className="layer-chip" style={{ justifySelf: 'start', background: 'var(--surface)' }}>
                    <input
                      type="checkbox"
                      checked={showProposedOverlay}
                      onChange={(e) => onToggleProposedOverlay(e.target.checked)}
                    />
                    <Eye size={12} aria-hidden="true" />
                    <span>Overlay {prop.proposedSessions.length} proposed slot(s) on grid</span>
                  </label>
                  {prop.isFresh ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <SignedForm ticket={prop.acceptTicket} submitLabel="Accept plan" submitSize="sm" />
                      <SignedForm ticket={prop.rejectTicket} submitLabel="Reject" submitVariant="secondary" submitSize="sm" />
                    </div>
                  ) : (
                    <p className="muted" style={{ margin: 0, fontSize: '0.75rem' }}>
                      Workspace changed since this proposal was generated; run a fresh Preview plan before accepting.
                    </p>
                  )}
                </section>
              ))}

            {/* 2. Study Capacity & Sufficiency Verdict */}
            <section className="dock-card">
              <div className="dock-card-head">
                <strong style={{ fontSize: '0.84rem' }}>Study capacity verdict</strong>
                <span className="provenance-pill" data-kind="DETERMINISTIC">Deterministic</span>
              </div>
              {capacity.status !== 'READY' ? (
                <p style={{ margin: 0, fontSize: '0.79rem', color: 'var(--warning)' }}>
                  Capacity unresolved ({capacity.reason}). Confirm timezone/recurrence rules before relying on totals.
                </p>
              ) : (
                <>
                  <CapacityBar
                    availabilityMs={capacity.availabilityMs}
                    commitmentMs={capacity.commitmentMs}
                    occupiedMs={capacity.occupiedMs}
                    remainingMs={capacity.remainingMs}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: '0.77rem' }}>
                    <div className="panel" style={{ padding: '6px 8px' }}>
                      <span className="muted" style={{ display: 'block', fontSize: '0.71rem' }}>Free study space</span>
                      <strong>{capSuff?.remainingMinutes ?? 0} min</strong>
                    </div>
                    <div className="panel" style={{ padding: '6px 8px' }}>
                      <span className="muted" style={{ display: 'block', fontSize: '0.71rem' }}>Open task demand</span>
                      <strong>{capSuff?.openEligibleDemandMinutes ?? 0} min</strong>
                    </div>
                  </div>
                  <div
                    className="notice-banner"
                    data-tone={capSuff?.sufficient ? 'ai' : 'warning'}
                    style={{ padding: '7px 9px', fontSize: '0.77rem' }}
                  >
                    {capSuff?.sufficient ? (
                      <>
                        <CheckCircle2 size={14} aria-hidden="true" style={{ flex: 'none', marginTop: 1 }} />
                        <span>
                          <strong>Sufficient capacity</strong> (+{capSuff.surplusOrShortfallMinutes} min spare in this horizon).
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle size={14} aria-hidden="true" style={{ flex: 'none', marginTop: 1 }} />
                        <span>
                          <strong>Capacity shortfall</strong> ({Math.abs(capSuff?.surplusOrShortfallMinutes ?? 0)} min over available space).
                        </span>
                      </>
                    )}
                  </div>
                </>
              )}
            </section>

            {/* 3. Missed Sessions Impact */}
            <section className="dock-card">
              <div className="dock-card-head">
                <strong style={{ fontSize: '0.84rem' }}>Missed-session impact</strong>
                <span className="provenance-pill" data-kind="DETERMINISTIC">Calculated</span>
              </div>
              {missedImpact && missedImpact.count > 0 ? (
                <div style={{ display: 'grid', gap: 7 }}>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    <strong>{missedImpact.count}</strong> missed ({missedImpact.totalMissedMinutes} min). Missed slots do not consume capacity and can be recovered without moving locked/completed work.
                  </p>
                  {missedImpact.sessions.map((ms: any) => (
                    <div key={ms.id} className="panel" style={{ padding: '7px 9px', display: 'grid', gap: 5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: 0, minHeight: 'auto', fontWeight: 700, fontSize: '0.79rem', textAlign: 'left' }}
                          onClick={(e) => onInspectSession(ms.id, e.currentTarget)}
                        >
                          {ms.title}
                        </button>
                        <span className="muted mono" style={{ fontSize: '0.72rem' }}>{ms.durationMinutes}m</span>
                      </div>
                      {ms.linkedAssessment && (
                        <small className="muted" style={{ fontSize: '0.72rem' }}>
                          Impacts: {ms.linkedAssessment.title} (due {ms.linkedAssessment.officialLabel})
                        </small>
                      )}
                      {ms.replanTicket && (
                        <SignedForm ticket={ms.replanTicket} submitLabel="Preview recovery replan" submitVariant="secondary" submitSize="sm" />
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted" style={{ margin: 0, fontSize: '0.78rem' }}>
                  No missed sessions in this date range.
                </p>
              )}
            </section>

            {/* 4. Conflicts & Cutoff Nuances */}
            <section className="dock-card">
              <div className="dock-card-head">
                <strong style={{ fontSize: '0.84rem' }}>Conflicts &amp; cutoff checks ({conflicts.length})</strong>
                <span className="provenance-pill" data-kind="DETERMINISTIC">Verified</span>
              </div>
              {conflicts.length === 0 ? (
                <p className="muted" style={{ margin: 0, fontSize: '0.78rem' }}>
                  No scheduling conflicts or unresolved cutoffs detected in this view.
                </p>
              ) : (
                <ul className="clean-list" style={{ gap: 6 }}>
                  {conflicts.map((cf: any, idx: number) => (
                    <li key={idx} className="panel" style={{ padding: '7px 9px', fontSize: '0.77rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <strong>{cf.title}</strong>
                        <StatusBadge state={cf.severity === 'warning' ? 'HIGH' : 'PENDING'} label={cf.kind.replace(/_/g, ' ')} />
                      </div>
                      <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.74rem' }}>{cf.detail}</p>
                      {cf.sessionId && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ marginTop: 5 }}
                          onClick={(e) => onInspectSession(cf.sessionId, e.currentTarget)}
                        >
                          Inspect session
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* 5. Protected Work & Provenance Trust Boundary */}
            <section className="dock-card">
              <div className="dock-card-head">
                <strong style={{ fontSize: '0.84rem' }}>Protected &amp; AI provenance</strong>
                <span className="provenance-pill" data-kind="CONFIRMED">Trust rules</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5, fontSize: '0.74rem' }}>
                <div className="panel" style={{ padding: '6px 7px' }}>
                  <span className="muted" style={{ display: 'block', fontSize: '0.68rem' }}>Locked</span>
                  <strong>{protectedSummary?.lockedCount ?? 0}</strong>
                </div>
                <div className="panel" style={{ padding: '6px 7px' }}>
                  <span className="muted" style={{ display: 'block', fontSize: '0.68rem' }}>Completed</span>
                  <strong>{protectedSummary?.completedCount ?? 0}</strong>
                </div>
                <div className="panel" style={{ padding: '6px 7px' }}>
                  <span className="muted" style={{ display: 'block', fontSize: '0.68rem' }}>Manual</span>
                  <strong>{protectedSummary?.manualCount ?? 0}</strong>
                </div>
              </div>
              <p className="muted" style={{ margin: 0, fontSize: '0.75rem' }}>
                Protected records remain fixed during automatic replanning.
                {aiSignals && (aiSignals.neuralAiPendingCount > 0 || aiSignals.openChangeSetsCount > 0) ? (
                  <>
                    {' '}Local AI has <strong>{aiSignals.neuralAiPendingCount}</strong> candidate(s) and{' '}
                    <strong>{aiSignals.openChangeSetsCount}</strong> academic change set(s) awaiting review in{' '}
                    <a href="/?area=organisation">Local AI Studio</a>.
                  </>
                ) : (
                  <> All confirmed calendar items reflect committed workspace state.</>
                )}
              </p>
            </section>
          </>
        )}

        {activeTab === 'filters' && (
          <>
            <section className="dock-card">
              <div className="dock-card-head">
                <strong style={{ fontSize: '0.84rem' }}>9 Event Categories</strong>
                <button type="button" className="btn btn-secondary btn-sm" onClick={onResetCategories}>
                  Show all
                </button>
              </div>
              <p className="muted" style={{ margin: 0, fontSize: '0.75rem' }}>
                Every category combines a distinct colour, unique icon, and visual pattern (never colour-only).
              </p>
              <div style={{ display: 'grid', gap: 5 }}>
                {CATEGORY_ORDER.map((catId) => {
                  const meta = CATEGORY_META[catId];
                  const Icon = meta.icon;
                  const active = visibleCategories[catId] !== false;
                  const count = categoryCounts[catId] ?? 0;
                  return (
                    <label
                      key={catId}
                      data-category={catId}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '6px 9px',
                        borderRadius: 8,
                        border: '1px solid var(--cat-border)',
                        background: active ? 'var(--cat-bg)' : 'var(--surface)',
                        color: active ? 'var(--cat-ink)' : 'var(--muted)',
                        opacity: active ? 1 : 0.6,
                        cursor: 'pointer'
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => onToggleCategory(catId)}
                          style={{ margin: 0, accentColor: 'var(--cat-accent)' }}
                        />
                        <Icon size={14} aria-hidden="true" style={{ color: 'var(--cat-accent)' }} />
                        <span style={{ fontSize: '0.8rem', fontWeight: 660 }}>{meta.label}</span>
                      </span>
                      <span className="mono" style={{ fontSize: '0.73rem', fontWeight: 700 }}>{count}</span>
                    </label>
                  );
                })}
              </div>
            </section>

            <section className="dock-card">
              <strong style={{ fontSize: '0.84rem' }}>Canvas layers</strong>
              <label className="layer-chip" style={{ justifySelf: 'stretch' }}>
                <input
                  type="checkbox"
                  checked={showAvailability}
                  onChange={(e) => onToggleAvailability(e.target.checked)}
                />
                <span>Explicit availability backdrop ({availability.filter((r: any) => r.active).length})</span>
              </label>
              <label className="layer-chip" style={{ justifySelf: 'stretch' }}>
                <input
                  type="checkbox"
                  checked={showProposedOverlay}
                  onChange={(e) => onToggleProposedOverlay(e.target.checked)}
                />
                <span>AI / Solver proposed overlay ({activeProposals.reduce((n: number, p: any) => n + p.proposedSessions.length, 0)})</span>
              </label>
            </section>

            <section className="dock-card">
              <strong style={{ fontSize: '0.84rem' }}>Lifecycle statuses (independent)</strong>
              <p className="muted" style={{ margin: 0, fontSize: '0.74rem' }}>
                Statuses track execution state independently from the event category above:
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {(['PLANNED', 'LOCKED', 'COMPLETED', 'MISSED', 'AWAITING_APPROVAL', 'CANCELLED'] as LifecycleStatusId[]).map((st) => (
                  <span key={st} className="state-pill" data-tone={LIFECYCLE_META[st].tone} style={{ fontSize: '0.72rem' }}>
                    {st === 'LOCKED' && <Lock size={11} aria-hidden="true" />}
                    {st === 'MISSED' && <RotateCcw size={11} aria-hidden="true" />}
                    {LIFECYCLE_META[st].label}
                  </span>
                ))}
              </div>
            </section>
          </>
        )}

        {activeTab === 'plan' && (
          <>
            <section className="dock-card">
              <div className="dock-card-head">
                <strong style={{ fontSize: '0.84rem' }}>Deterministic schedule solver</strong>
                <span className="provenance-pill" data-kind="DETERMINISTIC">Rule solver</span>
              </div>
              <p className="muted" style={{ margin: 0, fontSize: '0.76rem' }}>
                Generates a non-destructive preview into explicit availability. Official dates and personal targets stay separate; locked and manual slots remain untouched until you confirm.
              </p>
              <SignedForm ticket={tickets.previewPlan} submitLabel="Preview schedule plan" submitSize="sm">
                <SelectField
                  label="Planning trigger"
                  name="reason"
                  options={[
                    { id: 'INITIAL', label: 'Initial horizon allocation' },
                    { id: 'CHANGED_AVAILABILITY', label: 'Changed availability' },
                    { id: 'CHANGED_ESTIMATE', label: 'Changed task estimate' },
                    { id: 'ACADEMIC_CHANGE', label: 'Confirmed academic change' }
                  ]}
                  defaultValue="INITIAL"
                />
                <details>
                  <summary style={{ cursor: 'pointer', fontSize: '0.78rem', fontWeight: 630, color: 'var(--link-ink)' }}>
                    Buffer &amp; preferred windows
                  </summary>
                  <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                    <Field label="Buffer minutes (0–120)" name="bufferMinutes" type="number" min={0} max={120} />
                    <Field label="Preferred windows (YYYY-MM-DDTHH:MM/YYYY-MM-DDTHH:MM)" name="preferredWindows" />
                  </div>
                </details>
              </SignedForm>
            </section>

            <section className="dock-card">
              <strong style={{ fontSize: '0.84rem' }}>Assessments &amp; cutoffs ({deadlines.length})</strong>
              {deadlines.length === 0 ? (
                <p className="muted" style={{ margin: 0, fontSize: '0.77rem' }}>No pending assessment deadlines.</p>
              ) : (
                <ul className="clean-list" style={{ gap: 6 }}>
                  {deadlines.map((dl: any) => {
                    const meta = CATEGORY_META[(dl.category ?? 'DEADLINE') as EventCategoryId];
                    const Icon = meta.icon;
                    return (
                      <li key={dl.assessmentId} className="panel" style={{ padding: '7px 9px', fontSize: '0.77rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <Icon size={13} aria-hidden="true" style={{ color: 'var(--royal)' }} />
                          <a href={dl.url} style={{ fontWeight: 700, textDecoration: 'none' }}>{dl.title}</a>
                        </div>
                        <small className="muted" style={{ display: 'block', marginTop: 2 }}>
                          Official: {dl.officialLabel}
                          {dl.personalTargetLabel ? ` · Personal target: ${dl.personalTargetLabel}` : ''}
                        </small>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}

        {activeTab === 'commitments' && (
          <>
            <div className="segmented-control" role="tablist" aria-label="Rule types">
              <button
                type="button"
                role="tab"
                aria-pressed={rulesMode === 'commitments'}
                aria-selected={rulesMode === 'commitments'}
                onClick={() => setRulesMode('commitments')}
                style={{ flex: 1 }}
              >
                Commitments ({commitments.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-pressed={rulesMode === 'availability'}
                aria-selected={rulesMode === 'availability'}
                onClick={() => setRulesMode('availability')}
                style={{ flex: 1 }}
              >
                Availability ({availability.length})
              </button>
            </div>

            {rulesMode === 'commitments' ? (
              <>
                <section className="dock-card">
                  <strong style={{ fontSize: '0.84rem' }}>Active &amp; stored commitments</strong>
                  {commitments.length === 0 ? (
                    <p className="muted" style={{ margin: 0, fontSize: '0.77rem' }}>No fixed commitments yet.</p>
                  ) : (
                    <ul className="clean-list" style={{ gap: 6 }}>
                      {commitments.map((r: any) => {
                        const cat = (r.category ?? 'OTHER') as EventCategoryId;
                        const meta = CATEGORY_META[cat];
                        const Icon = meta.icon;
                        return (
                          <li key={r.commitmentId} className="panel" style={{ padding: '8px 9px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ padding: 0, minHeight: 'auto', fontWeight: 700, fontSize: '0.8rem', textAlign: 'left', gap: 5 }}
                                onClick={(e) => onInspectCommitment(r.commitmentId, e.currentTarget)}
                              >
                                <Icon size={13} aria-hidden="true" />
                                <span>{r.label}</span>
                              </button>
                              <StatusBadge state={r.active ? 'VALID' : 'REJECTED'} label={meta.shortLabel} />
                            </div>
                            <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.73rem' }}>{r.description}</p>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                <section className="dock-card">
                  <strong style={{ fontSize: '0.84rem' }}>Add weekly commitment</strong>
                  <SignedForm ticket={tickets.addCommitmentWeekly} submitLabel="Add weekly commitment" submitSize="sm">
                    <SelectField
                      label="Event category (persisted)"
                      name="category"
                      options={COMMITMENT_CATEGORY_OPTIONS}
                      defaultValue="LECTURE"
                    />
                    <Field label="Title" name="label" required />
                    <Field label="Weekdays (1=Mon..7=Sun)" name="weekdays" defaultValue="1,3,5" required />
                    <div className="form-grid">
                      <Field label="Start (HH:MM)" name="startLocal" defaultValue="09:00" required />
                      <Field label="End (HH:MM)" name="endLocal" defaultValue="10:30" required />
                    </div>
                    <div className="form-grid">
                      <Field label="From date" name="fromDate" type="date" defaultValue={view.date} required />
                      <Field label="Until (optional)" name="untilDate" type="date" />
                    </div>
                    <Field label="Excluded dates" name="excludedDates" />
                    <CheckField label="Active" name="active" defaultChecked />
                  </SignedForm>
                </section>
              </>
            ) : (
              <>
                <section className="dock-card">
                  <strong style={{ fontSize: '0.84rem' }}>Study availability rules</strong>
                  {availability.length === 0 ? (
                    <p className="muted" style={{ margin: 0, fontSize: '0.77rem' }}>No explicit availability rules yet.</p>
                  ) : (
                    <ul className="clean-list" style={{ gap: 6 }}>
                      {availability.map((r: any) => (
                        <li key={r.ruleId} className="panel" style={{ padding: '8px 9px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <strong style={{ fontSize: '0.8rem' }}>{r.recurrence.kind} window</strong>
                            <StatusBadge state={r.active ? 'VALID' : 'REJECTED'} label={r.active ? 'Active' : 'Inactive'} />
                          </div>
                          <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.73rem' }}>{r.description}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="dock-card">
                  <strong style={{ fontSize: '0.84rem' }}>Add weekly availability</strong>
                  <SignedForm ticket={tickets.addAvailabilityWeekly} submitLabel="Add weekly availability" submitSize="sm">
                    <Field label="Weekdays (1=Mon..7=Sun)" name="weekdays" defaultValue="1,2,3,4,5" required />
                    <div className="form-grid">
                      <Field label="Start (HH:MM)" name="startLocal" defaultValue="08:00" required />
                      <Field label="End (HH:MM)" name="endLocal" defaultValue="20:00" required />
                    </div>
                    <div className="form-grid">
                      <Field label="From date" name="fromDate" type="date" defaultValue={view.date} required />
                      <Field label="Until (optional)" name="untilDate" type="date" />
                    </div>
                    <Field label="Excluded dates" name="excludedDates" />
                    <CheckField label="Active" name="active" defaultChecked />
                  </SignedForm>
                </section>
              </>
            )}
          </>
        )}

        {activeTab === 'agenda' && (
          <section className="dock-card" style={{ padding: 8 }}>
            <div className="dock-card-head" style={{ padding: '2px 3px' }}>
              <strong style={{ fontSize: '0.84rem' }}>Chronological agenda ({agendaItems.length})</strong>
              <span className="muted" style={{ fontSize: '0.72rem' }}>{view.date}</span>
            </div>
            {agendaItems.length === 0 ? (
              <p className="muted" style={{ margin: 0, fontSize: '0.78rem' }}>No visible events match active filters.</p>
            ) : (
              <ul className="clean-list" style={{ gap: 5 }}>
                {agendaItems.map((it) => {
                  const meta = CATEGORY_META[it.category];
                  const Icon = meta.icon;
                  return (
                    <li
                      key={it.key}
                      className="panel"
                      data-category={it.category}
                      style={{ padding: '7px 9px', borderColor: 'var(--cat-border)', background: 'var(--surface)' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.71rem', fontWeight: 700, color: 'var(--cat-accent)' }}>
                          <Icon size={12} aria-hidden="true" />
                          {meta.shortLabel} · {it.date}
                        </span>
                        <span className="state-pill" data-tone={LIFECYCLE_META[it.lifecycleStatus].tone} style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                          {LIFECYCLE_META[it.lifecycleStatus].label}
                        </span>
                      </div>
                      {it.kind === 'deadline' ? (
                        <a href={it.url} style={{ display: 'block', fontWeight: 700, fontSize: '0.8rem', marginTop: 2, textDecoration: 'none' }}>
                          {it.title}
                        </a>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: 0, minHeight: 'auto', fontWeight: 700, fontSize: '0.8rem', textAlign: 'left', marginTop: 2 }}
                          onClick={(e) =>
                            it.kind === 'proposal' && it.proposalId
                              ? onInspectProposal(it.proposalId, it.id, e.currentTarget)
                              : onInspectSession(it.id, e.currentTarget)
                          }
                        >
                          {it.title}
                        </button>
                      )}
                      <small className="muted" style={{ display: 'block', fontSize: '0.73rem' }}>{it.subtitle}</small>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </div>
    </aside>
  );
}
