import { useState } from 'react';
import { ArrowRight, Calendar, FolderKanban, History, Plus } from 'lucide-react';
import type { V2State } from '../types';
import { CheckField, Field, SelectField, SignedForm } from '../components/SignedForm';
import { StatusBadge } from '../components/StatusBadge';

export function ProgrammesView({ state }: { state: V2State }) {
  const { programmes = [] } = state.data;
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="workspace-hero">
        <div>
          <h1>Programmes</h1>
          <p>Organise your degrees, academic periods, registered modules and course material.</p>
        </div>
        <a
          href="#new-programme"
          className="action-link"
          onClick={(e) => {
            e.preventDefault();
            setShowCreate((v) => !v);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          <span>New programme</span>
        </a>
      </header>

      <section className="panel">
        <div className="panel-head">
          <div className="panel-head-title">
            <FolderKanban aria-hidden="true" />
            <h2>Your programmes</h2>
          </div>
          <span className="muted" style={{ fontSize: '0.84rem' }}>{programmes.length} total</span>
        </div>

        {programmes.length === 0 ? (
          <div className="empty-state">
            <strong>No programmes yet</strong>
            <p style={{ marginBottom: 0 }}>Create your first programme below to begin setting up periods and modules.</p>
          </div>
        ) : (
          <div className="cards-grid">
            {programmes.map((p: any) => (
              <a key={p.id} href={`/?programme=${encodeURIComponent(p.id)}`} className="card-link">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="kpi-icon" style={{ width: 34, height: 34 }}>
                    <FolderKanban size={17} aria-hidden="true" />
                  </span>
                  <StatusBadge state={p.archived ? 'ARCHIVED' : 'COMPLETED'} label={p.archived ? 'Archived' : 'Active'} />
                </div>
                <strong style={{ fontSize: '1.08rem', marginTop: 4 }}>{p.label}</strong>
                {(p.institution || p.qualification) && (
                  <small className="muted">
                    {[p.institution, p.qualification].filter(Boolean).join(' · ')}
                  </small>
                )}
                {p.periods.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
                    {p.periods.slice(0, 3).map((per: any) => (
                      <span key={per.id} className="state-pill">
                        {per.label}
                      </span>
                    ))}
                  </div>
                )}
                <div style={{ marginTop: 'auto', paddingTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', color: 'var(--royal)', fontWeight: 640 }}>
                  <span>{p.modulesCount} active module(s)</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </div>
              </a>
            ))}
          </div>
        )}
      </section>

      <details className="panel" id="new-programme" open={showCreate || programmes.length === 0}>
        <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '1.02rem' }}>
          Create programme
        </summary>
        <div style={{ marginTop: 14 }}>
          <SignedForm ticket={state.tickets.createProgramme} submitLabel="Create programme">
            <div className="form-grid">
              <Field label="Programme name" name="label" required />
              <Field label="Institution" name="institution" />
              <Field label="Qualification" name="qualification" />
            </div>
          </SignedForm>
        </div>
      </details>
    </div>
  );
}

export function ProgrammeDetailView({ state }: { state: V2State }) {
  const { programme, periods = [], activePeriods, modules = [], impact, history = [] } = state.data;

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="workspace-hero">
        <div>
          <h1>{programme.label}{programme.archived ? ' (Archived)' : ''}</h1>
          <p>{[programme.institution, programme.qualification].filter(Boolean).join(' · ') || 'Academic programme workspace'}</p>
        </div>
        <StatusBadge state={programme.archived ? 'ARCHIVED' : 'COMPLETED'} label={programme.archived ? 'Archived' : 'Active'} />
      </header>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-head">
            <div className="panel-head-title">
              <Calendar aria-hidden="true" />
              <h2>Academic periods</h2>
            </div>
            <span className="muted">{periods.length}</span>
          </div>
          {periods.length === 0 ? (
            <div className="empty-state">No periods created yet.</div>
          ) : (
            <ul className="clean-list">
              {periods.map((per: any) => (
                <li key={per.id}>
                  <a className="row-card" href={`/?period=${encodeURIComponent(per.id)}`}>
                    <div>
                      <strong>{per.label}{per.archived ? ' (Archived)' : ''}</strong>
                      <small className="muted" style={{ display: 'block' }}>
                        {per.start_date ?? 'Unknown start'} → {per.end_date ?? 'Unknown end'} {per.zone ? `· ${per.zone}` : ''}
                      </small>
                    </div>
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div className="panel-head-title">
              <FolderKanban aria-hidden="true" />
              <h2>All module records</h2>
            </div>
            <span className="muted">{modules.length}</span>
          </div>
          {modules.length === 0 ? (
            <div className="empty-state">No modules registered yet.</div>
          ) : (
            <ul className="clean-list">
              {modules.map((m: any) => (
                <li key={m.id}>
                  <a className="row-card" href={`/?module=${encodeURIComponent(m.id)}`}>
                    <div>
                      <strong>{m.label}{m.archived ? ' (Archived)' : ''}</strong>
                      <small className="muted" style={{ display: 'block' }}>
                        {m.code ?? 'No code'} · {m.credits_milli !== null ? `${m.credits_milli / 1000} credits` : 'Credits unset'}
                      </small>
                    </div>
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {!programme.archived && (
        <div className="dashboard-grid">
          <section className="panel">
            <h2 style={{ marginBottom: 12 }}>Create period</h2>
            <SignedForm ticket={state.tickets.createPeriod} submitLabel="Create period">
              <Field label="Period name" name="label" required />
              <div className="form-grid">
                <Field label="Start date" name="startDate" type="date" />
                <Field label="End date" name="endDate" type="date" />
              </div>
              <Field label="Time zone (optional)" name="zone" placeholder="e.g. UTC or Africa/Johannesburg" />
            </SignedForm>
          </section>

          <section className="panel">
            <h2 style={{ marginBottom: 12 }}>Register module</h2>
            {activePeriods === null ? (
              <p role="status" className="muted">Period choices exceed the safe form limit.</p>
            ) : activePeriods.length === 0 ? (
              <div className="empty-state">Create an active period first to register a module.</div>
            ) : (
              <SignedForm ticket={state.tickets.registerModule} submitLabel="Register module">
                <div className="form-grid">
                  <Field label="Module name" name="label" required />
                  <Field label="Module code" name="code" />
                </div>
                <div className="form-grid">
                  <Field label="Credits (thousandths, optional)" name="creditsMilli" type="number" />
                  <SelectField
                    label="Home period"
                    name="homePeriodId"
                    options={activePeriods.map((p: any) => ({ id: p.id, label: p.label }))}
                  />
                </div>
                <div className="form-grid">
                  <Field label="Module start date" name="startDate" type="date" />
                  <Field label="Module end date" name="endDate" type="date" />
                </div>
                <CheckField label="Curriculum scope known" name="scopeKnown" />
              </SignedForm>
            )}
          </section>
        </div>
      )}

      <div className="dashboard-grid">
        {!programme.archived && (
          <section className="panel">
            <h2 style={{ marginBottom: 12 }}>Edit programme</h2>
            <SignedForm ticket={state.tickets.editProgramme} submitLabel="Save programme">
              <Field label="Programme name" name="label" defaultValue={programme.label} required />
              <Field label="Institution" name="institution" defaultValue={programme.institution ?? ''} />
              <Field label="Qualification" name="qualification" defaultValue={programme.qualification ?? ''} />
            </SignedForm>
          </section>
        )}

        <section className="panel">
          <h2 style={{ marginBottom: 12 }}>Programme lifecycle</h2>
          {programme.archived ? (
            <SignedForm ticket={state.tickets.restoreProgramme} submitLabel="Restore programme" />
          ) : impact?.blocked ? (
            <p className="muted">Archive blocked: archive active periods and modules first.</p>
          ) : (
            <SignedForm ticket={state.tickets.archiveProgramme} submitLabel="Archive programme" submitVariant="danger">
              <CheckField label="Confirm archive" name="confirmed" required />
            </SignedForm>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div className="panel-head-title">
            <History aria-hidden="true" />
            <h2>Record history</h2>
          </div>
        </div>
        {history.length === 0 ? (
          <p className="muted">No history events.</p>
        ) : (
          <ul className="clean-list">
            {history.map((h: any, i: number) => (
              <li key={i} className="row-card">
                <span>{h.event_kind}</span>
                <span className="mono muted">version {h.version}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function PeriodDetailView({ state }: { state: V2State }) {
  const { programme, period, modules = [], impact, history = [] } = state.data;

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="workspace-hero">
        <div>
          <h1>{period.label}{period.archived ? ' (Archived)' : ''}</h1>
          <p>
            {programme.label} · {period.start_date ?? 'Unknown start'} to {period.end_date ?? 'Unknown end'}
          </p>
        </div>
        <a className="btn btn-secondary btn-sm" href={`/?programme=${encodeURIComponent(programme.id)}`}>
          Back to programme
        </a>
      </header>

      <section className="panel">
        <h2 style={{ marginBottom: 12 }}>Active modules</h2>
        {modules.length === 0 ? (
          <div className="empty-state">No active modules assigned to this period.</div>
        ) : (
          <div className="cards-grid">
            {modules.map((m: any) => (
              <a key={m.id} href={`/?module=${encodeURIComponent(m.id)}`} className="card-link">
                <strong>{m.label}</strong>
                <small className="muted">{m.code ?? 'No code'} · {m.is_home ? 'Home period' : 'Additional period'}</small>
              </a>
            ))}
          </div>
        )}
      </section>

      <div className="dashboard-grid">
        {!period.archived && !programme.archived && (
          <section className="panel">
            <h2 style={{ marginBottom: 12 }}>Edit period</h2>
            <SignedForm ticket={state.tickets.editPeriod} submitLabel="Save period">
              <Field label="Period name" name="label" defaultValue={period.label} required />
              <div className="form-grid">
                <Field label="Start date" name="startDate" type="date" defaultValue={period.start_date ?? ''} />
                <Field label="End date" name="endDate" type="date" defaultValue={period.end_date ?? ''} />
              </div>
              <Field label="Time zone (optional)" name="zone" defaultValue={period.zone ?? ''} />
            </SignedForm>
          </section>
        )}

        <section className="panel">
          <h2 style={{ marginBottom: 12 }}>Period lifecycle</h2>
          {period.archived ? (
            <SignedForm ticket={state.tickets.restorePeriod} submitLabel="Restore period" />
          ) : impact?.blocked ? (
            <p className="muted">Archive blocked: archive active descendant modules first.</p>
          ) : (
            <SignedForm ticket={state.tickets.archivePeriod} submitLabel="Archive period" submitVariant="danger">
              <CheckField label="Confirm archive" name="confirmed" required />
            </SignedForm>
          )}
        </section>
      </div>

      <section className="panel">
        <h2 style={{ marginBottom: 12 }}>Record history</h2>
        <ul className="clean-list">
          {history.map((h: any, i: number) => (
            <li key={i} className="row-card">
              <span>{h.event_kind}</span>
              <span className="mono muted">version {h.version}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
