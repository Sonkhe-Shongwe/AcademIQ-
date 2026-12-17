import { AlertTriangle, ArrowRight, Search } from 'lucide-react';
import type { V2State } from '../types';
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
    return (
      <div style={{ display: 'grid', gap: 18 }}>
        <header className="workspace-hero">
          <div>
            <h1>Review proposed plan</h1>
            <p role="status">Solver status: {r.solverStatus} · Confirmed sessions remain unchanged until you accept.</p>
          </div>
          <a className="btn btn-secondary btn-sm" href={review.cancelHref}>Return to confirmed calendar</a>
        </header>

        {!r.candidate ? (
          <section className="panel">
            <p>Unable to produce an acceptable proposal: <strong>{r.reason ?? 'UNKNOWN'}</strong></p>
          </section>
        ) : (
          <div className="dashboard-grid">
            <section className="panel">
              <h2 style={{ marginBottom: 10 }}>Proposed sessions ({r.candidate.sessions.length})</h2>
              <ul className="clean-list">
                {r.candidate.sessions.slice(0, 30).map((s: any, i: number) => (
                  <li key={i} className="row-card">
                    <div>
                      <strong>{nameOf(s.taskId)}</strong>
                      <small className="muted mono" style={{ display: 'block' }}>
                        {new Date(s.interval.startUtcMs).toISOString().slice(0, 16)} → {new Date(s.interval.endUtcMs).toISOString().slice(0, 16)}
                      </small>
                    </div>
                    <StatusBadge state={s.state} locked={s.locked} />
                  </li>
                ))}
              </ul>
            </section>

            <section className="panel" style={{ display: 'grid', gap: 12 }}>
              <h2>Unscheduled work &amp; decision</h2>
              <p className="muted">
                Total shortfall: {r.candidate.unscheduled.reduce((n: number, u: any) => n + u.remainingMinutes, 0)} minutes
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <SignedForm ticket={review.acceptTicket} submitLabel="Accept proposal" />
                <SignedForm ticket={review.rejectTicket} submitLabel="Reject proposal" submitVariant="secondary" />
              </div>
            </section>
          </div>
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
        <p className="muted">Reason: {i.rationale || 'No reason supplied'}</p>
        <SignedForm ticket={review.confirmTicket} submitLabel={withdraw ? 'Confirm withdrawal' : 'Confirm official correction'}>
          <CheckField label="Confirm reviewed change" name="confirmed" required />
        </SignedForm>
      </section>
    </div>
  );
}

export function ErrorView({ state }: { state: V2State }) {
  const code = state.data?.errorCode ?? 'REQUEST_FAILED';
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
          <p role="alert" style={{ margin: 0, fontWeight: 700 }}>{code}</p>
        </div>
        <div>
          <a className="btn btn-secondary" href="/">Return to workspace</a>
        </div>
      </section>
    </div>
  );
}
