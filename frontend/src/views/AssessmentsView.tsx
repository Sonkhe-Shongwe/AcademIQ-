import { useState } from 'react';
import { ArrowRight, ClipboardCheck, Plus } from 'lucide-react';
import type { V2State } from '../types';
import { formatTypedTimeDisplay, useTimePreferences } from '../lib/time';
import { Field, SelectField, SignedForm } from '../components/SignedForm';
import { StatusBadge } from '../components/StatusBadge';

export function AssessmentsHubView({ state }: { state: V2State }) {
  const { find = '', status = '', page = 0, items = [], hasMore = false, registerTicketsByModule = {} } = state.data;
  const { timeFormat, activeZone } = useTimePreferences(state.summary?.workspace?.zone);
  const modules = state.summary?.modules ?? [];
  const counts = state.summary?.counts;
  const [selectedModId, setSelectedModId] = useState(modules[0]?.id ?? '');
  const [weightPct, setWeightPct] = useState('');

  const totalPortfolio = counts?.assessments ?? 0;
  const statuses = [
    ['PENDING', 'Pending', counts?.assessmentsPending ?? 0, '#f59e0b'],
    ['SUBMITTED', 'Submitted', counts?.assessmentsSubmitted ?? 0, '#2563eb'],
    ['COMPLETED', 'Completed', counts?.assessmentsCompleted ?? 0, '#16a34a'],
    ['WITHDRAWN', 'Withdrawn', counts?.assessmentsWithdrawn ?? 0, '#e11d48']
  ] as const;

  const bpValue =
    weightPct.trim() === ''
      ? ''
      : String(Math.min(10000, Math.max(0, Math.round(Number(weightPct) * 100))));

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="workspace-hero">
        <div>
          <h1>Assessments</h1>
          <p>Official deadlines, submission status and assessment weighting across your modules.</p>
        </div>
        {modules.length > 0 && (
          <a href="#register-assessment" className="action-link">
            <Plus size={16} aria-hidden="true" />
            <span>Register assessment</span>
          </a>
        )}
      </header>

      <section className="panel">
        <div className="panel-head">
          <div className="panel-head-title">
            <ClipboardCheck aria-hidden="true" />
            <h2>Submission progress</h2>
          </div>
          <span className="muted" style={{ fontSize: '0.84rem' }}>{totalPortfolio} active assessment(s)</span>
        </div>

        <div
          style={{
            display: 'flex',
            height: 12,
            borderRadius: 999,
            overflow: 'hidden',
            background: 'var(--surface-raised)',
            border: '1px solid var(--line)',
            marginBottom: 14
          }}
        >
          {totalPortfolio > 0 &&
            statuses.map(([k, , count, color]) =>
              count > 0 ? (
                <div key={k} style={{ width: `${(count / totalPortfolio) * 100}%`, background: color }} />
              ) : null
            )}
        </div>

        <div className="kpi-strip" style={{ marginBottom: 0 }}>
          {statuses.map(([k, label, count]) => (
            <div key={k} className="panel-subtle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="kpi-label">{label}</span>
              <StatusBadge state={k} label={String(count)} />
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <form action="/" method="get" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'end' }}>
          <input type="hidden" name="area" value="assessments" />
          <div style={{ flex: '1 1 220px' }}>
            <Field label="Search assessments" name="find" type="search" defaultValue={find} />
          </div>
          <div style={{ flex: '0 1 180px' }}>
            <SelectField
              label="Status"
              name="status"
              defaultValue={status}
              options={[
                { id: '', label: 'All statuses' },
                { id: 'PENDING', label: 'Pending' },
                { id: 'SUBMITTED', label: 'Submitted' },
                { id: 'COMPLETED', label: 'Completed' },
                { id: 'WITHDRAWN', label: 'Withdrawn' }
              ]}
            />
          </div>
          <button type="submit" className="btn">Filter</button>
          {(find || status) && (
            <a className="btn btn-secondary" href="/?area=assessments">
              Clear filters
            </a>
          )}
        </form>
      </section>

      <section className="panel">
        {items.length === 0 ? (
          <div className="empty-state">
            {find || status ? 'No assessments match these filters.' : 'No assessments recorded yet.'}
          </div>
        ) : (
          <ul className="clean-list">
            {items.map((item: any) => (
              <li key={item.id}>
                <a className="row-card" href={item.href}>
                  <div style={{ minWidth: 0 }}>
                    <strong>{item.title}</strong>
                    <small className="muted" style={{ display: 'block', marginTop: 2 }}>
                      {item.code ? `${item.code} · ` : ''}{item.module}
                    </small>
                    <small className="muted" style={{ display: 'block', marginTop: 2 }}>
                      Official due: {formatTypedTimeDisplay(item.timeObj, item.timeLabel, activeZone, timeFormat)} · Weight:{' '}
                      {item.weight_bp === null ? 'Unknown' : `${(item.weight_bp / 100).toFixed(2).replace(/\.?0+$/, '')}%`}
                    </small>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <StatusBadge state={item.state} />
                    <ArrowRight size={15} aria-hidden="true" />
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}

        {(page > 0 || hasMore) && (
          <nav aria-label="Results pages" style={{ display: 'flex', gap: 10, marginTop: 14 }}>
            {page > 0 && (
              <a className="btn btn-secondary btn-sm" href={`/?area=assessments&find=${encodeURIComponent(find)}&status=${encodeURIComponent(status)}&page=${page - 1}`}>
                Previous page
              </a>
            )}
            {hasMore && (
              <a className="btn btn-secondary btn-sm" href={`/?area=assessments&find=${encodeURIComponent(find)}&status=${encodeURIComponent(status)}&page=${page + 1}`}>
                Next page
              </a>
            )}
          </nav>
        )}
      </section>

      {modules.length > 0 && (
        <section id="register-assessment" className="panel">
          <h2 style={{ marginBottom: 12 }}>Register assessment</h2>
          <div style={{ maxWidth: 320, marginBottom: 12 }}>
            <SelectField
              label="Target module"
              name="_targetModule"
              options={modules.map((m) => ({ id: m.id, label: m.code ? `${m.code} · ${m.label}` : m.label }))}
              defaultValue={selectedModId}
              onChange={(val) => setSelectedModId(val)}
            />
          </div>
          <SignedForm ticket={registerTicketsByModule[selectedModId]} submitLabel="Register assessment">
            <input type="hidden" name="weightBp" value={bpValue} />
            <div className="form-grid">
              <Field label="Assessment title" name="assessmentTitle" required />
              <Field
                label="Assessment type (assignment, exam, project, practical or other)"
                name="assessmentKind"
                defaultValue="assignment"
                required
              />
              <Field
                label="Weight (% optional, e.g. 25)"
                name="_weightPct"
                type="number"
                min={0}
                max={100}
                step="0.01"
                defaultValue={weightPct}
                onChange={(val) => setWeightPct(val)}
              />
            </div>
            <div className="form-grid">
              <Field label="Official date (blank = unknown)" name="officialDate" type="date" />
              <Field label="Official local time (optional)" name="officialLocalTime" type="time" />
              <Field label="Official time zone or UTC offset (optional)" name="officialZone" placeholder="e.g. UTC or Africa/Johannesburg" />
            </div>
            <Field label="Submission details (optional)" name="submissionDetails" />
          </SignedForm>
        </section>
      )}
    </div>
  );
}
