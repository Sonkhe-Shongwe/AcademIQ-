import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckSquare,
  ClipboardCheck,
  FileText,
  History,
  Settings
} from 'lucide-react';
import type { V2State } from '../types';
import { CheckField, Field, SelectField, SignedForm } from '../components/SignedForm';
import { StatusBadge } from '../components/StatusBadge';
import { ReminderForm } from '../components/ReminderForm';
import { ModuleDocumentsSection, ModuleUpdatesSection } from './DocumentsView';
import { ModuleCurriculumSection } from './CurriculumView';
import { ModuleOrganizationSection } from './LocalAiStudioView';

function weightLabel(bp: number | null): string {
  return bp === null ? 'Unknown' : `${(bp / 100).toFixed(2).replace(/\.?0+$/, '')}%`;
}

function TaskAssessmentField({ assessments }: { assessments: any[] }) {
  const options = assessments.filter(assessment => !assessment.archived && assessment.status !== 'WITHDRAWN')
    .map(assessment => ({ id: assessment.id, label: assessment.revision.title }));
  if (options.length === 0) return null;
  return <SelectField label="Linked assessment (optional)" name="taskAssessment" options={[{ id: '', label: 'None' }, ...options]} />;
}

export function AssessmentDetailView({
  assessment: ax,
  module: m,
  active
}: {
  assessment: any;
  module: any;
  active: boolean;
}) {
  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="workspace-hero">
        <div>
          <h1>{ax.revision.title}</h1>
          <p>
            {m.code ? `${m.code} · ` : ''}{m.label} · {ax.revision.kind} · Weight: {weightLabel(ax.revision.weight_bp)}
          </p>
        </div>
        <div className="hero-actions">
          <StatusBadge state={ax.status} />
          <a className="btn btn-secondary btn-sm" href={`/?module=${encodeURIComponent(m.id)}`}>
            Back to module
          </a>
        </div>
      </header>

      <div className="dashboard-grid">
        <section className="panel" style={{ display: 'grid', gap: 10 }}>
          <h2>Assessment facts</h2>
          <dl style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: '8px 12px', margin: 0 }}>
            <dt className="muted">Assessment type</dt><dd style={{ margin: 0 }}>{ax.revision.kind}</dd>
            <dt className="muted">Official due</dt><dd style={{ margin: 0 }}>{ax.officialTimeLabel}</dd>
            <dt className="muted">Weight</dt><dd style={{ margin: 0 }}>{weightLabel(ax.revision.weight_bp)}</dd>
            <dt className="muted">Submission details</dt><dd style={{ margin: 0 }}>{ax.revision.submission_details ?? 'Unknown'}</dd>
            <dt className="muted">Personal target</dt><dd style={{ margin: 0 }}>{ax.personalTargetLabel ?? 'Not set'}</dd>
            <dt className="muted">Origin</dt><dd style={{ margin: 0 }}>{ax.revision.origin}{ax.revision.evidence_id ? ` · ${ax.revision.evidence_id}` : ''}</dd>
          </dl>

          {ax.editable && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              {ax.tickets.recordSubmitted && (
                <SignedForm ticket={ax.tickets.recordSubmitted} submitLabel="Record submission" submitSize="sm" />
              )}
              {ax.tickets.recordCompleted && (
                <SignedForm ticket={ax.tickets.recordCompleted} submitLabel="Record completion" submitVariant="secondary" submitSize="sm" />
              )}
            </div>
          )}
        </section>

        {ax.tickets.configureReminder && (
          <section className="panel">
            <h2>Deadline reminder</h2>
            <ReminderForm ticket={ax.tickets.configureReminder} relative={ax.officialTime?.kind === 'INSTANT'} />
          </section>
        )}
        {ax.editable && ax.tickets.setPersonalTarget && (
          <section className="panel">
            <h2 style={{ marginBottom: 8 }}>Personal planning target</h2>
            <p className="muted" style={{ fontSize: '0.83rem', marginBottom: 12 }}>
              Personal planning only; does not change the official due date or submission status. Clear all fields to remove the target.
            </p>
            <SignedForm ticket={ax.tickets.setPersonalTarget} submitLabel="Save personal target" submitVariant="secondary">
              <div className="form-grid">
                <Field label="Personal target date (blank = clear)" name="targetDate" type="date" defaultValue={ax.personalTarget?.date ?? ax.personalTarget?.sourceDate ?? ''} />
                <Field label="Personal target local time (optional)" name="targetLocalTime" type="time" defaultValue={ax.personalTarget?.localTime ?? ax.personalTarget?.sourceLocalTime ?? ''} />
                <Field label="Personal target time zone or UTC offset (optional)" name="targetZone" defaultValue={ax.personalTarget?.zoneIfKnown ?? ax.personalTarget?.zoneOrOffset ?? ''} />
              </div>
            </SignedForm>
          </section>
        )}
      </div>

      {ax.editable && (
        <div className="dashboard-grid">
          {ax.canManualCorrect ? (
            <section className="panel">
              <h2 style={{ marginBottom: 10 }}>Official correction preview</h2>
              <SignedForm ticket={ax.tickets.previewCorrection} submitLabel="Review official correction" submitVariant="secondary">
                <div className="form-grid">
                  <Field label="Assessment title" name="assessmentTitle" defaultValue={ax.revision.title} required />
                  <Field label="Assessment type" name="assessmentKind" defaultValue={ax.revision.kind} required />
                  <Field label="Weight in basis points" name="weightBp" type="number" defaultValue={ax.revision.weight_bp ?? ''} />
                </div>
                <div className="form-grid">
                  <Field label="Official date" name="officialDate" type="date" defaultValue={ax.officialTime?.date ?? ax.officialTime?.sourceDate ?? ''} />
                  <Field label="Official local time" name="officialLocalTime" type="time" defaultValue={ax.officialTime?.localTime ?? ax.officialTime?.sourceLocalTime ?? ''} />
                  <Field label="Official zone" name="officialZone" defaultValue={ax.officialTime?.zoneIfKnown ?? ax.officialTime?.zoneOrOffset ?? ''} />
                </div>
                <Field label="Submission details" name="submissionDetails" defaultValue={ax.revision.submission_details ?? ''} />
                <Field label="Reason (optional)" name="rationale" />
              </SignedForm>
            </section>
          ) : (
            <div className="notice-banner">
              Evidence-linked or original-source facts are read-only in this bounded editor.
            </div>
          )}

          <section className="panel" style={{ display: 'grid', gap: 14 }}>
            {ax.tickets.reopen && (
              <SignedForm ticket={ax.tickets.reopen} submitLabel="Reopen assessment" submitVariant="secondary">
                <Field label="Reason (optional)" name="rationale" />
                <CheckField label="Confirm this action" name="confirmed" required />
              </SignedForm>
            )}
            <SignedForm ticket={ax.tickets.previewWithdrawal} submitLabel="Review withdrawal" submitVariant="danger">
              <Field label="Reason (optional)" name="rationale" />
            </SignedForm>
          </section>
        </div>
      )}

      <div className="dashboard-grid">
        <section className="panel">
          <h2 style={{ marginBottom: 10 }}>Official revision history</h2>
          <ul className="clean-list">
            {ax.revisionHistory.map((r: any) => (
              <li key={r.revision_no} className="row-card">
                <span>Rev {r.revision_no} · {r.title}</span>
                <span className="muted">{weightLabel(r.weight_bp)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel">
          <h2 style={{ marginBottom: 10 }}>Submission status history</h2>
          <ul className="clean-list">
            {ax.statusHistory.map((s: any) => (
              <li key={s.seq} className="row-card">
                <StatusBadge state={s.state} />
                <span className="muted mono">{new Date(s.recorded_at_ms).toISOString().slice(0, 19)}Z</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {!active && <p className="muted">Assessment history is read-only while the module is inactive.</p>}
    </div>
  );
}

export function TaskDetailView({
  task: tx,
  module: m
}: {
  task: any;
  module: any;
}) {
  const [splitLines, setSplitLines] = useState([
    { title: 'Part 1', minutes: Math.floor(tx.remaining_minutes / 2) },
    { title: 'Part 2', minutes: tx.remaining_minutes - Math.floor(tx.remaining_minutes / 2) }
  ]);
  const splitSum = splitLines.reduce((s, r) => s + (Number(r.minutes) || 0), 0);
  const partsText = splitLines.map((r) => `${r.minutes}: ${r.title}`).join('\n');
  const backHref = m ? `/?module=${encodeURIComponent(m.id)}` : '/?work=1';

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="workspace-hero">
        <div>
          <h1>{tx.title}</h1>
          <p>
            {m ? `${m.code ? `${m.code} · ` : ''}${m.label}` : 'Independent work'} · {tx.remaining_minutes} minutes remaining · Target: {tx.targetLabel}
          </p>
        </div>
        <div className="hero-actions">
          <StatusBadge state={tx.state === 'OPEN' ? tx.priority : tx.state} />
          <a className="btn btn-secondary btn-sm" href={backHref}>Back</a>
        </div>
      </header>

      <div className="dashboard-grid">
        <section className="panel" style={{ display: 'grid', gap: 12 }}>
          <h2>Task progress &amp; effort</h2>
          <ReminderForm ticket={tx.tickets.configureReminder} relative={tx.target?.kind === 'INSTANT'} />
          <p className="muted" style={{ fontSize: '0.84rem', margin: 0 }}>
            Actual effort is independent of the remaining estimate. Completing a task does not submit an assessment.
          </p>
          {tx.tickets.complete && (
            <SignedForm ticket={tx.tickets.complete} submitLabel="Complete task" />
          )}
          {tx.tickets.recordEffort && (
            <SignedForm ticket={tx.tickets.recordEffort} submitLabel="Record effort" submitVariant="secondary" submitSize="sm">
              <Field label="Actual minutes" name="actualMinutes" type="number" required />
            </SignedForm>
          )}
          {tx.tickets.reopen && (
            <SignedForm ticket={tx.tickets.reopen} submitLabel="Reopen task" submitVariant="secondary">
              <Field label="Remaining minutes after reopening" name="reopenMinutes" type="number" defaultValue={30} required />
            </SignedForm>
          )}
          {tx.tickets.restore && (
            <SignedForm ticket={tx.tickets.restore} submitLabel="Restore task" submitVariant="secondary" />
          )}
          {tx.tickets.reviewArchive && (
            <SignedForm ticket={tx.tickets.reviewArchive} submitLabel="Review task archive" submitVariant="danger" submitSize="sm" />
          )}
        </section>

        <section className="panel" style={{ display: 'grid', gap: 12 }}>
          <h2>Edit task</h2>
          {tx.tickets.edit ? (
            <SignedForm ticket={tx.tickets.edit} submitLabel="Save task" submitVariant="secondary">
              <Field label="Task title" name="taskTitle" defaultValue={tx.title} required />
              <div className="form-grid">
                <Field label="Remaining minutes" name="taskMinutes" type="number" defaultValue={tx.remaining_minutes} required />
                <SelectField
                  label="Priority"
                  name="taskPriority"
                  defaultValue={tx.priority}
                  options={['LOW', 'NORMAL', 'HIGH', 'URGENT'].map((p) => ({ id: p, label: p }))}
                />
              </div>
              <CheckField label="Allow workload splitting" name="splittable" defaultChecked={!!tx.splittable} />
            </SignedForm>
          ) : (
            <p className="muted">Task details are read-only in this state.</p>
          )}
          {tx.tickets.postpone && (
            <SignedForm ticket={tx.tickets.postpone} submitLabel="Save task target" submitVariant="secondary" submitSize="sm">
              <div className="form-grid">
                <Field label="Task target date (optional)" name="taskDate" type="date" defaultValue={tx.target?.date ?? tx.target?.sourceDate ?? ''} />
                <Field label="Task local time (optional)" name="taskTime" type="time" defaultValue={tx.target?.localTime ?? tx.target?.sourceLocalTime ?? ''} />
                <Field label="Task time zone or UTC offset (optional)" name="taskZone" defaultValue={tx.target?.zoneIfKnown ?? tx.target?.zoneOrOffset ?? ''} />
              </div>
            </SignedForm>
          )}
        </section>
      </div>

      {tx.canSplit && tx.tickets.reviewSplit && (
        <section className="panel" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2>Split workload</h2>
            <StatusBadge
              state={splitSum === tx.remaining_minutes ? 'VALID' : 'CONFLICTING'}
              label={`Allocated ${splitSum} / ${tx.remaining_minutes} min`}
            />
          </div>
          {splitLines.map((row, idx) => (
            <div key={idx} className="form-grid">
              <Field
                label={`Subtask ${idx + 1} title`}
                name={`_splitTitle${idx}`}
                defaultValue={row.title}
                onChange={(val) => setSplitLines((prev) => prev.map((x, i) => (i === idx ? { ...x, title: val } : x)))}
              />
              <Field
                label={`Subtask ${idx + 1} minutes`}
                name={`_splitMin${idx}`}
                type="number"
                defaultValue={row.minutes}
                onChange={(val) => setSplitLines((prev) => prev.map((x, i) => (i === idx ? { ...x, minutes: Number(val) } : x)))}
              />
            </div>
          ))}
          <SignedForm ticket={tx.tickets.reviewSplit} submitLabel="Review task split">
            <input type="hidden" name="parts" value={partsText} />
          </SignedForm>
        </section>
      )}

      <div className="dashboard-grid">
        <section className="panel" style={{ display: 'grid', gap: 12 }}>
          <h2>Dependencies</h2>
          {tx.dependencies.length === 0 ? (
            <p className="muted">No dependencies attached.</p>
          ) : (
            <ul className="clean-list">
              {tx.dependencies.map((d: any) => (
                <li key={`${d.direction}-${d.otherId}`} className="row-card">
                  <span>
                    {d.direction === 'BEFORE' ? 'Prerequisite: ' : 'Successor: '}
                    <strong>{d.otherTitle}</strong> ({d.otherState})
                  </span>
                  <SignedForm
                    ticket={d.removeTicket}
                    submitLabel={`Remove dependency: ${d.otherTitle}`}
                    submitVariant="secondary"
                    submitSize="sm"
                  />
                </li>
              ))}
            </ul>
          )}

          {tx.tickets.addDependency && tx.depCandidates.length > 0 && (
            <SignedForm ticket={tx.tickets.addDependency} submitLabel="Add dependency" submitVariant="secondary" submitSize="sm">
              <SelectField
                label="Related task"
                name="dependencyTask"
                options={tx.depCandidates.map((c: any) => ({ id: c.id, label: `${c.title} · ${c.state}` }))}
              />
              <SelectField
                label="Dependency direction"
                name="dependencyDirection"
                options={[
                  { id: 'BEFORE', label: 'Related task comes before this task' },
                  { id: 'AFTER', label: 'This task comes before related task' }
                ]}
              />
            </SignedForm>
          )}
        </section>

        <section className="panel">
          <h2 style={{ marginBottom: 10 }}>Task history</h2>
          <ul className="clean-list">
            {tx.history.map((e: any, i: number) => (
              <li key={i} className="row-card">
                <span>{e.kind}</span>
                <span className="muted">{e.actual_minutes === null ? '—' : `${e.actual_minutes} min`}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

export function ModuleWorkspaceView({ state }: { state: V2State }) {
  const moduleData = state.data;
  const {
    module: m,
    programme: g,
    active,
    memberships = [],
    activePeriods,
    assessments = [],
    selectedAssessment,
    tasks = [],
    selectedTask,
    moduleImpact,
    history = [],
    tickets
  } = moduleData;

  if (selectedAssessment) {
    return <AssessmentDetailView assessment={selectedAssessment} module={m} active={active} />;
  }
  if (selectedTask) {
    return <TaskDetailView task={selectedTask} module={m} />;
  }

  const homePeriod = memberships.find((x: any) => x.is_home);
  const sectionAreas = [
    ['module-tasks', 'Tasks'],
    ['manual-assessment-fallback', 'Assessments'],
    ['module-sources', 'Documents'],
    ['module-updates', 'Updates'],
    ['module-curriculum', 'Curriculum'],
    ['module-organization', 'Local AI'],
    ['module-details', 'Details']
  ];

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="workspace-hero">
        <div>
          <h1>{m.label}{m.archived ? ' (Archived)' : ''}</h1>
          <p>
            {[m.code, homePeriod?.periodLabel, g.label, active ? 'Active' : 'Read-only'].filter(Boolean).join(' · ')}
          </p>
        </div>
        <StatusBadge state={active ? 'COMPLETED' : 'ARCHIVED'} label={active ? 'Active module' : 'Read-only'} />
      </header>

      <nav className="jump-nav" aria-label="Module sections">
        {sectionAreas.map(([id, label]) => (
          <a key={id} href={`#${id}`}>{label}</a>
        ))}
      </nav>

      {/* Focused Area Shortcuts */}
      <div className="kpi-strip">
        {(
          [
            ['assessments', 'Assessments', assessments.length, <ClipboardCheck size={19} key="i" />],
            ['tasks', 'Tasks', tasks.length, <CheckSquare size={19} key="i" />],
            ['documents', 'Documents', moduleData.documents.docSources.length, <FileText size={19} key="i" />],
            ['curriculum', 'Curriculum', moduleData.curriculum.outline?.distinctObjectiveCount ?? 0, <BookOpen size={19} key="i" />]
          ] as const
        ).map(([area, label, count, ico]) => (
          <a
            key={area}
            href={`/?area=${area}&module=${encodeURIComponent(m.id)}`}
            className="kpi-tile"
            style={{ textDecoration: 'none' }}
          >
            <span className="kpi-icon">{ico}</span>
            <div style={{ flex: 1 }}>
              <span className="kpi-label">{label}</span>
              <strong className="kpi-value">{count}</strong>
            </div>
            <ArrowRight size={15} aria-hidden="true" style={{ color: 'var(--royal)' }} />
          </a>
        ))}
      </div>

      {/* Assessments */}
      <section className="panel" id="manual-assessment-fallback" tabIndex={-1} style={{ display: 'grid', gap: 14 }}>
        <div className="panel-head" style={{ marginBottom: 0 }}>
          <div className="panel-head-title">
            <ClipboardCheck aria-hidden="true" />
            <h2>Assessments</h2>
          </div>
          <a href={`/?area=assessments&module=${encodeURIComponent(m.id)}`}>Open assessment workspace</a>
        </div>

        {assessments.length === 0 ? (
          <div className="empty-state">No assessments recorded yet.</div>
        ) : (
          <ul className="clean-list">
            {assessments.map((ax: any) => (
              <li key={ax.id} className="row-card">
                <div>
                  <a href={`/?module=${encodeURIComponent(m.id)}&assessment=${encodeURIComponent(ax.id)}`} style={{ fontWeight: 680 }}>
                    {ax.revision.title}
                  </a>
                  {' · '}
                  <span>{ax.status}</span>
                  <small className="muted" style={{ display: 'block', marginTop: 2 }}>
                    Official due: {ax.officialTimeLabel} · Weight: {weightLabel(ax.revision.weight_bp)}
                  </small>
                </div>
                <StatusBadge state={ax.status} />
              </li>
            ))}
          </ul>
        )}

        {active && (
          <details>
            <summary style={{ cursor: 'pointer', fontWeight: 650, color: 'var(--royal)' }}>
              Register assessment
            </summary>
            <div style={{ marginTop: 12 }}>
              <SignedForm ticket={tickets.registerAssessment} submitLabel="Register assessment">
                <div className="form-grid">
                  <Field label="Assessment title" name="assessmentTitle" required />
                  <Field label="Assessment type (assignment, exam, project, practical or other)" name="assessmentKind" defaultValue="assignment" required />
                  <Field label="Weight in basis points (1500 = 15%; blank = unknown)" name="weightBp" type="number" />
                </div>
                <div className="form-grid">
                  <Field label="Official date (blank = unknown)" name="officialDate" type="date" />
                  <Field label="Official local time (optional)" name="officialLocalTime" type="time" />
                  <Field label="Official time zone or UTC offset (optional)" name="officialZone" />
                </div>
                <Field label="Submission details (optional)" name="submissionDetails" />
              </SignedForm>
            </div>
          </details>
        )}
      </section>

      {/* Tasks */}
      <section className="panel" id="module-tasks" tabIndex={-1} style={{ display: 'grid', gap: 14 }}>
        <div className="panel-head" style={{ marginBottom: 0 }}>
          <div className="panel-head-title">
            <CheckSquare aria-hidden="true" />
            <h2>Module tasks</h2>
          </div>
          <a href={`/?area=tasks&module=${encodeURIComponent(m.id)}`}>Open task workspace</a>
        </div>

        {tasks.length === 0 ? (
          <div className="empty-state">No tasks recorded for this module yet.</div>
        ) : (
          <ul className="clean-list">
            {tasks.map((t: any) => (
              <li key={t.id} className="row-card">
                <div>
                  <a href={`/?module=${encodeURIComponent(m.id)}&task=${encodeURIComponent(t.id)}`} style={{ fontWeight: 680 }}>
                    {t.title}
                  </a>
                  <small className="muted" style={{ display: 'block', marginTop: 2 }}>
                    {t.remaining_minutes} min · {t.targetLabel}
                  </small>
                </div>
                <StatusBadge state={t.state === 'OPEN' ? t.priority : t.state} />
              </li>
            ))}
          </ul>
        )}

        {active && (
          <details>
            <summary style={{ cursor: 'pointer', fontWeight: 650, color: 'var(--royal)' }}>
              Create task
            </summary>
            <div style={{ marginTop: 12 }}>
              <SignedForm ticket={tickets.createTask} submitLabel="Create task">
                <div className="form-grid">
                  <Field label="Task title" name="taskTitle" required />
                  <Field label="Remaining minutes" name="taskMinutes" type="number" defaultValue={30} required />
                  <SelectField
                    label="Priority"
                    name="taskPriority"
                    defaultValue="NORMAL"
                    options={['LOW', 'NORMAL', 'HIGH', 'URGENT'].map((p) => ({ id: p, label: p }))}
                  />
                  <TaskAssessmentField assessments={assessments} />
                </div>
                <div className="form-grid">
                  <Field label="Task target date (optional)" name="taskDate" type="date" />
                  <Field label="Task local time (optional)" name="taskTime" type="time" />
                  <Field label="Task time zone or UTC offset (optional)" name="taskZone" />
                </div>
                <CheckField label="Allow workload splitting" name="splittable" />
              </SignedForm>
            </div>
          </details>
        )}
      </section>

      {/* Documents & Academic Updates */}
      <div id="module-sources" tabIndex={-1}>
        <ModuleDocumentsSection moduleData={moduleData} />
      </div>

      <ModuleUpdatesSection moduleData={moduleData} />

      <ModuleCurriculumSection moduleData={moduleData} />

      <ModuleOrganizationSection moduleData={moduleData} />

      {/* Module Settings & History */}
      <section className="panel" id="module-details" tabIndex={-1} style={{ display: 'grid', gap: 14 }}>
        <div className="panel-head" style={{ marginBottom: 0 }}>
          <div className="panel-head-title">
            <Settings aria-hidden="true" />
            <h2>Module details &amp; lifecycle</h2>
          </div>
          <span className="mono muted">ID: {m.id}</span>
        </div>

        <ul className="clean-list">
          {memberships.map((ms: any) => (
            <li key={ms.period_id} className="row-card">
              <a href={`/?period=${encodeURIComponent(ms.period_id)}`}>{ms.periodLabel}</a>
              <span className="state-pill">{ms.is_home ? 'Home period' : 'Additional period'}</span>
            </li>
          ))}
        </ul>

        {active && (
          <details>
            <summary style={{ cursor: 'pointer', fontWeight: 640, color: 'var(--royal)' }}>
              Edit module metadata &amp; memberships
            </summary>
            <div className="dashboard-grid" style={{ marginTop: 12 }}>
              <SignedForm ticket={tickets.editModule} submitLabel="Save module" submitVariant="secondary">
                <Field label="Module name" name="label" defaultValue={m.label} required />
                <Field label="Module code" name="code" defaultValue={m.code ?? ''} />
                <Field label="Credits (thousandths, optional)" name="creditsMilli" type="number" defaultValue={m.credits_milli ?? ''} />
                <div className="form-grid">
                  <Field label="Module start date" name="startDate" type="date" defaultValue={m.start_date ?? ''} />
                  <Field label="Module end date" name="endDate" type="date" defaultValue={m.end_date ?? ''} />
                </div>
                <CheckField label="Curriculum scope known" name="scopeKnown" defaultChecked={!!m.scope_known} />
              </SignedForm>

              {activePeriods && (
                <SignedForm ticket={tickets.setModulePeriods} submitLabel="Save memberships" submitVariant="secondary">
                  <SelectField
                    label="Home period"
                    name="homePeriodId"
                    defaultValue={homePeriod?.period_id}
                    options={activePeriods.map((p: any) => ({ id: p.id, label: p.label }))}
                  />
                  <fieldset className="v2-fieldset">
                    <legend>Additional periods (exclude the home period)</legend>
                    {activePeriods.map((p: any) => (
                      <CheckField
                        key={p.id}
                        label={p.label}
                        name="additionalPeriodIds"
                        value={p.id}
                        defaultChecked={memberships.some((x: any) => x.period_id === p.id && !x.is_home)}
                      />
                    ))}
                  </fieldset>
                </SignedForm>
              )}
            </div>
          </details>
        )}

        {m.archived ? (
          <SignedForm ticket={tickets.restoreModule} submitLabel="Restore module" />
        ) : active && moduleImpact ? (
          <SignedForm ticket={tickets.archiveModule} submitLabel="Archive module" submitVariant="danger" submitSize="sm">
            <p className="muted" style={{ fontSize: '0.84rem', margin: 0 }}>
              Impact: {moduleImpact.work.tasks.length} task records and {moduleImpact.work.rules.length} reminder rules will be suppressed.
            </p>
            <CheckField label="Confirm archive" name="confirmed" required />
          </SignedForm>
        ) : null}

        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 620 }}>
            <History size={15} aria-hidden="true" /> Record history ({history.length})
          </summary>
          <ul className="clean-list" style={{ marginTop: 8 }}>
            {history.map((h: any, i: number) => (
              <li key={i} className="row-card">
                <span>{h.event_kind}</span>
                <span className="mono muted">version {h.version}</span>
              </li>
            ))}
          </ul>
        </details>
      </section>
    </div>
  );
}

export function ScopedAreaView({ state }: { state: V2State }) {
  const area = state.route.area;
  const moduleData = state.data.scopedModule;
  const { module: m, active, assessments = [], tasks = [], tickets } = moduleData;
  const titles: Record<string, string> = {
    assessments: 'Assessments',
    documents: 'Document library',
    curriculum: 'Curriculum',
    tasks: 'Tasks',
    organisation: 'Local AI'
  };
  const title = titles[area ?? ''] ?? 'Workspace';

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="workspace-hero">
        <div>
          <h1>{title}</h1>
          <p>{m.label}{m.code ? ` · ${m.code}` : ''}</p>
        </div>
        <div className="hero-actions">
          <a className="btn btn-secondary btn-sm" href={`/?area=${area}`}>All {title.toLowerCase()}</a>
          <a className="btn btn-secondary btn-sm" href={`/?module=${encodeURIComponent(m.id)}`}>Module workspace</a>
        </div>
      </header>

      {area === 'documents' && (
        <>
          <ModuleDocumentsSection moduleData={moduleData} focusedLibrary query={state.route.query} />
          <ModuleOrganizationSection moduleData={moduleData} />
          <ModuleUpdatesSection moduleData={moduleData} />
        </>
      )}

      {area === 'organisation' && <ModuleOrganizationSection moduleData={moduleData} />}

      {area === 'curriculum' && <ModuleCurriculumSection moduleData={moduleData} />}

      {area === 'assessments' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <section className="panel">
            <div className="panel-head">
              <div className="panel-head-title">
                <ClipboardCheck aria-hidden="true" />
                <h2>Submission progress</h2>
              </div>
              <span>{assessments.length} assessment(s)</span>
            </div>
            <div className="kpi-strip" style={{ marginBottom: 14 }}>
              {['PENDING', 'SUBMITTED', 'COMPLETED', 'WITHDRAWN'].map((st) => (
                <div key={st} className="panel-subtle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>{st.toLowerCase()}</span>
                  <StatusBadge state={st} label={String(assessments.filter((x: any) => x.status === st).length)} />
                </div>
              ))}
            </div>
            {assessments.length === 0 ? (
              <div className="empty-state">No assessments recorded for this module.</div>
            ) : (
              <ul className="clean-list">
                {assessments.map((ax: any) => (
                  <li key={ax.id} className="row-card">
                    <div>
                      <a href={`/?module=${encodeURIComponent(m.id)}&assessment=${encodeURIComponent(ax.id)}`} style={{ fontWeight: 680 }}>
                        {ax.revision.title}
                      </a>
                      <small className="muted" style={{ display: 'block', marginTop: 2 }}>
                        Official due: {ax.officialTimeLabel} · Weight: {weightLabel(ax.revision.weight_bp)}
                      </small>
                    </div>
                    <StatusBadge state={ax.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {active && (
            <details className="panel">
              <summary style={{ cursor: 'pointer', fontWeight: 680, color: 'var(--royal)' }}>New assessment</summary>
              <div style={{ marginTop: 12 }}>
                <SignedForm ticket={tickets.registerAssessment} submitLabel="Register assessment">
                  <div className="form-grid">
                    <Field label="Assessment title" name="assessmentTitle" required />
                    <Field label="Assessment type (assignment, exam, project, practical or other)" name="assessmentKind" defaultValue="assignment" required />
                    <Field label="Weight in basis points (1500 = 15%; blank = unknown)" name="weightBp" type="number" />
                  </div>
                  <div className="form-grid">
                    <Field label="Official date (blank = unknown)" name="officialDate" type="date" />
                    <Field label="Official local time (optional)" name="officialLocalTime" type="time" />
                    <Field label="Official time zone or UTC offset (optional)" name="officialZone" />
                  </div>
                  <Field label="Submission details (optional)" name="submissionDetails" />
                </SignedForm>
              </div>
            </details>
          )}
        </div>
      )}

      {area === 'tasks' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <section className="panel">
            <h2 style={{ marginBottom: 12 }}>Module tasks</h2>
            {tasks.length === 0 ? (
              <div className="empty-state">No tasks recorded for this module.</div>
            ) : (
              <ul className="clean-list">
                {tasks.map((t: any) => (
                  <li key={t.id} className="row-card">
                    <div>
                      <a href={`/?module=${encodeURIComponent(m.id)}&task=${encodeURIComponent(t.id)}`} style={{ fontWeight: 680 }}>
                        {t.title}
                      </a>
                      <small className="muted" style={{ display: 'block' }}>
                        {t.remaining_minutes} min · {t.targetLabel}
                      </small>
                    </div>
                    <StatusBadge state={t.state === 'OPEN' ? t.priority : t.state} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          {active && (
            <section className="panel">
              <h2 style={{ marginBottom: 12 }}>Create task</h2>
              <SignedForm ticket={tickets.createTask} submitLabel="Create task">
                <div className="form-grid">
                  <Field label="Task title" name="taskTitle" required />
                  <Field label="Remaining minutes" name="taskMinutes" type="number" defaultValue={30} required />
                  <SelectField
                    label="Priority"
                    name="taskPriority"
                    defaultValue="NORMAL"
                    options={['LOW', 'NORMAL', 'HIGH', 'URGENT'].map((p) => ({ id: p, label: p }))}
                  />
                  <TaskAssessmentField assessments={assessments} />
                </div>
                <div className="form-grid">
                  <Field label="Task target date (optional)" name="taskDate" type="date" />
                  <Field label="Task local time (optional)" name="taskTime" type="time" />
                  <Field label="Task time zone or UTC offset (optional)" name="taskZone" />
                </div>
                <CheckField label="Allow workload splitting" name="splittable" />
              </SignedForm>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
