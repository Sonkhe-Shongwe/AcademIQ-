import { AlertTriangle, ArrowRight, CheckCircle2, Lock, RotateCcw, Search, Sparkles } from 'lucide-react';
import type { V2State } from '../types';
import { formatClockMinutes, useTimePreferences } from '../lib/time';
import { minsFromIso } from '../lib/categories';
import { CheckField, Field, SignedForm } from '../components/SignedForm';
import { StatusBadge } from '../components/StatusBadge';

export function SearchView({ state }: { state: V2State }) {
  const { term = '', results = { modules: [], assessments: [], tasks: [], documents: [] } } = state.data;
  const groups = [
    ['modules', 'Modules', (r: any) => `/?module=${encodeURIComponent(r.id)}`],
    ['assessments', 'Assessments', (r: any) => `/?module=${encodeURIComponent(r.module_id)}&assessment=${encodeURIComponent(r.id)}`],
    ['tasks', 'Tasks', (r: any) => `${r.module_id === null ? '/?work=1' : `/?module=${encodeURIComponent(r.module_id)}`}&task=${encodeURIComponent(r.id)}`],
    ['documents', 'Documents', (r: any) => `/?area=documents&module=${encodeURIComponent(r.module_id)}&source=${encodeURIComponent(r.id)}`]
  ] as const;

  const hasAny = groups.some(([k]) => (results[k] ?? []).length > 0);

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="workspace-hero">
        <div>
          <h1>Search</h1>
          <p>Find records across programmes, modules, assessments, tasks and documents.</p>
        </div>
      </header>

      <section className="panel">
        <form action="/" method="get" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'end' }}>
          <div style={{ flex: '1 1 260px' }}>
            <Field label="Search modules, tasks, assessments and documents" name="search" type="search" defaultValue={term} required />
          </div>
          <button type="submit" className="btn">
            <Search size={15} aria-hidden="true" />
            <span>Search</span>
          </button>
        </form>
      </section>

      {term && !hasAny && (
        <div className="empty-state" role="status">
          No records match your search.
        </div>
      )}

      {groups.map(([key, label, hrefFn]) => {
        const list = results[key] ?? [];
        if (!list.length) return null;
        return (
          <section key={key} className="panel">
            <div className="panel-head">
              <h2>{label}</h2>
              <span className="muted">{list.length}</span>
            </div>
            <ul className="clean-list">
              {list.map((r: any) => (
                <li key={`${key}-${r.id}-${r.module_id ?? ''}`}>
                  <a className="row-card" href={hrefFn(r)}>
                    <div>
                      <strong>{r.title}</strong>
                      <small className="muted" style={{ display: 'block' }}>
                        {r.code ? `${r.code} · ` : ''}{r.module ?? r.programme ?? 'Independent work'}
                      </small>
                    </div>
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function ReviewPreviewView({ state }: { state: V2State }) {
  const { review } = state.data;

  if (review.kind === 'plan') {
    const r = review.result;
    const names = review.labels ?? {};
    const nameOf = (id: string | null) => (id === null ? 'Independent session' : names[id] ?? id);
    const cmp = review.comparison;
    const zone = review.zone ?? 'UTC';
    const { timeFormat } = useTimePreferences(zone);

    const diffBadge = (diffKind: string) => {
      if (diffKind === 'NEW') return { tone: 'ai', label: 'New slot' };
      if (diffKind === 'RETIRED') return { tone: 'danger', label: 'Replaced' };
      if (diffKind === 'PROTECTED') return { tone: 'success', label: 'Protected' };
      return { tone: 'neutral', label: 'Unchanged' };
    };

    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <header className="workspace-hero">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span className="provenance-pill" data-kind="SOLVER_PROPOSAL">Deterministic solver proposal</span>
              <StatusBadge state={r.solverStatus} />
            </div>
            <h1>Review proposed schedule</h1>
            <p role="status">
              Confirmed sessions remain unchanged until you accept. Zone: {zone}
              {review.viewRange ? ` · ${review.viewRange.date} to ${review.viewRange.end}` : ''}.
            </p>
          </div>
          <a className="btn btn-secondary btn-sm" href={review.cancelHref}>Return to confirmed calendar</a>
        </header>

        {r.preferences && (
          <section className="notice-banner" data-tone="ai">
            <Sparkles size={16} aria-hidden="true" style={{ flex: 'none', marginTop: 2 }} />
            <span>
              Scheduling preferences applied to newly generated work: <strong>{r.preferences.bufferMinutes} min buffer</strong>
              {r.preferences.preferredWindows?.length
                ? ` · ${r.preferences.preferredWindows.length} preferred window(s) (soft bias only)`
                : ' · No preferred windows specified'}
              . Protected sessions remain unchanged.
            </span>
          </section>
        )}

        {!r.candidate ? (
          <section className="panel" style={{ display: 'grid', gap: 12 }}>
            <div className="notice-banner" data-tone="warning">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>Unable to produce an acceptable proposal: <strong>{r.reason ?? 'UNKNOWN'}</strong></span>
            </div>
            <div>
              <a className="btn btn-secondary" href={review.cancelHref}>Return to calendar</a>
            </div>
          </section>
        ) : (
          <>
            {cmp && (
              <div className="kpi-strip" style={{ marginBottom: 0 }}>
                <div className="kpi-tile">
                  <span className="kpi-icon is-ai"><Sparkles size={17} aria-hidden="true" /></span>
                  <div>
                    <span className="kpi-label">New proposed sessions</span>
                    <strong className="kpi-value">+{cmp.added.length}</strong>
                  </div>
                </div>
                <div className="kpi-tile">
                  <span className="kpi-icon"><RotateCcw size={17} aria-hidden="true" /></span>
                  <div>
                    <span className="kpi-label">Replaced unconfirmed</span>
                    <strong className="kpi-value">{cmp.removed.length}</strong>
                  </div>
                </div>
                <div className="kpi-tile">
                  <span className="kpi-icon"><Lock size={17} aria-hidden="true" /></span>
                  <div>
                    <span className="kpi-label">Protected untouched</span>
                    <strong className="kpi-value">{cmp.protected.length}</strong>
                  </div>
                </div>
                <div className="kpi-tile">
                  <span className="kpi-icon"><CheckCircle2 size={17} aria-hidden="true" /></span>
                  <div>
                    <span className="kpi-label">Unscheduled shortfall</span>
                    <strong className="kpi-value">{cmp.shortfallMinutes ?? 0} min</strong>
                  </div>
                </div>
              </div>
            )}

            <section className="panel" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <strong>Confirm or reject this proposal</strong>
                <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.84rem' }}>
                  {cmp
                    ? `Active planned study minutes: ${cmp.baselineMinutes} min → ${cmp.proposedMinutes} min.`
                    : `${r.candidate.sessions.length} session(s) in proposed horizon.`}
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <SignedForm ticket={review.acceptTicket} submitLabel="Accept proposal" />
                <SignedForm ticket={review.rejectTicket} submitLabel="Reject proposal" submitVariant="secondary" />
              </div>
            </section>

            {cmp && cmp.days.length > 0 && (
              <section className="panel" style={{ display: 'grid', gap: 12 }}>
                <div className="panel-head" style={{ marginBottom: 0 }}>
                  <div className="panel-head-title">
                    <Sparkles aria-hidden="true" />
                    <h2>Visual before vs. proposed comparison</h2>
                  </div>
                  <span className="muted" style={{ fontSize: '0.82rem' }}>{cmp.days.length} day(s) affected</span>
                </div>

                <div className="plan-compare-days">
                  {cmp.days.map((dayGroup: any) => (
                    <div key={dayGroup.date} className="plan-compare-day-card">
                      <strong style={{ fontSize: '0.9rem' }}>{dayGroup.date}</strong>
                      <div className="plan-compare-cols">
                        <div className="plan-compare-col">
                          <span className="muted" style={{ fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase' }}>
                            Current confirmed ({dayGroup.before.length})
                          </span>
                          {dayGroup.before.length === 0 ? (
                            <span className="muted" style={{ fontSize: '0.8rem' }}>No confirmed sessions</span>
                          ) : (
                            dayGroup.before.map((item: any, idx: number) => {
                              const b = diffBadge(item.diffKind);
                              return (
                                <div key={`${item.id}-${idx}`} className="plan-diff-row" data-diff={item.diffKind}>
                                  <div style={{ minWidth: 0 }}>
                                    <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {item.title}
                                    </strong>
                                    <small className="muted mono">
                                      {formatClockMinutes(minsFromIso(item.startLocal), timeFormat)}–{formatClockMinutes(minsFromIso(item.endLocal), timeFormat)} ({item.durationMinutes}m)
                                    </small>
                                  </div>
                                  <span className="state-pill" data-tone={b.tone} style={{ fontSize: '0.7rem' }}>{b.label}</span>
                                </div>
                              );
                            })
                          )}
                        </div>

                        <div className="plan-compare-col">
                          <span className="muted" style={{ fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--royal)' }}>
                            Proposed schedule ({dayGroup.after.length})
                          </span>
                          {dayGroup.after.length === 0 ? (
                            <span className="muted" style={{ fontSize: '0.8rem' }}>No sessions</span>
                          ) : (
                            dayGroup.after.map((item: any, idx: number) => {
                              const b = diffBadge(item.diffKind);
                              return (
                                <div key={`${item.id}-${idx}`} className="plan-diff-row" data-diff={item.diffKind}>
                                  <div style={{ minWidth: 0 }}>
                                    <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {item.title}
                                    </strong>
                                    <small className="muted mono">
                                      {formatClockMinutes(minsFromIso(item.startLocal), timeFormat)}–{formatClockMinutes(minsFromIso(item.endLocal), timeFormat)} ({item.durationMinutes}m)
                                    </small>
                                  </div>
                                  <span className="state-pill" data-tone={b.tone} style={{ fontSize: '0.7rem' }}>{b.label}</span>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {cmp && cmp.unscheduled.length > 0 && (
              <section className="panel" style={{ display: 'grid', gap: 10 }}>
                <h2>Unscheduled shortfall ({cmp.shortfallMinutes} min)</h2>
                <ul className="clean-list">
                  {cmp.unscheduled.map((u: any, idx: number) => (
                    <li key={idx} className="row-card">
                      <div>
                        <strong>{u.title ?? nameOf(u.taskId)}</strong>
                        <small className="muted" style={{ display: 'block' }}>Reason: {u.reason}</small>
                      </div>
                      <span className="state-pill" data-tone="warning">{u.remainingMinutes} min</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    );
  }

  if (review.kind === 'task') {
    const split = review.op === 'SplitTask';
    return (
      <div style={{ display: 'grid', gap: 18 }}>
        <header className="workspace-hero">
          <div>
            <h1>{review.title}</h1>
            <p role="status">Preview only. Nothing has been changed.</p>
          </div>
          <a className="btn btn-secondary btn-sm" href={review.cancelHref}>Return without applying</a>
        </header>
        <section className="panel" style={{ display: 'grid', gap: 12 }}>
          {split && (
            <ul className="clean-list">
              {review.review.parts.map((p: any, i: number) => (
                <li key={i} className="row-card">
                  <strong>{p.title}</strong>
                  <span>{p.remainingMinutes} minutes</span>
                </li>
              ))}
            </ul>
          )}
          <SignedForm ticket={review.confirmTicket} submitLabel={split ? 'Confirm task split' : 'Confirm task archive'}>
            <CheckField label="Confirm reviewed task change" name="confirmed" required />
          </SignedForm>
        </section>
      </div>
    );
  }

  const i = review.result.impact;
  const withdraw = i.operation === 'PreviewWithdrawal';
  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="workspace-hero">
        <div>
          <h1>{review.title}</h1>
          <p role="status">Preview only. No assessment facts or status have changed.</p>
        </div>
        <a className="btn btn-secondary btn-sm" href={review.cancelHref}>Return without applying</a>
      </header>
      <section className="panel" style={{ display: 'grid', gap: 12 }}>
        <dl className="clean-list">
          {review.changes.map(({ label, before, after }: { label: string; before: string; after: string }) => (
            <div className="row-card" key={label}>
              <dt><strong>{label}</strong></dt>
              <dd style={{ margin: 0 }}>Before: {before} · After: {after}</dd>
            </div>
          ))}
        </dl>
        <p className="muted">Reason: {i.rationale || 'No reason supplied'}</p>
        <p className="muted">If AcademIQ restarts or the assessment changes, return to the assessment and create a fresh review.</p>
        <SignedForm ticket={review.confirmTicket} submitLabel={withdraw ? 'Confirm withdrawal' : 'Confirm official correction'}>
          <CheckField label="Confirm reviewed change" name="confirmed" required />
        </SignedForm>
      </section>
    </div>
  );
}

export function ErrorView({ state }: { state: V2State }) {
  const code = state.data?.errorCode ?? 'REQUEST_FAILED';
  const recoveryMessages: Record<string, string> = {
    DOCUMENT_REJECTED: 'Choose a valid PDF, text or Markdown file up to 8 MiB.',
    STALE_VERSION: 'This record changed after you opened it. Reopen it from the workspace and review the latest values.',
    INVALID_FORM: 'Check the form fields and try again from the workspace.',
    INVALID_INPUT: 'Check the values you entered and try again from the workspace.',
  };
  const message = recoveryMessages[code] ?? state.data?.message ?? code;
  return (
    <div style={{ display: 'grid', gap: 18, maxWidth: 640 }}>
      <header className="workspace-hero">
        <div>
          <h1>Request not completed</h1>
        </div>
      </header>
      <section className="panel" style={{ display: 'grid', gap: 14 }}>
        <div className="notice-banner" data-tone="danger">
          <AlertTriangle size={18} aria-hidden="true" />
          <p role="alert" style={{ margin: 0, fontWeight: 700 }}>{message}</p>
        </div>
        <div>
          <a className="btn btn-secondary" href="/">Return to workspace</a>
        </div>
      </section>
    </div>
  );
}
