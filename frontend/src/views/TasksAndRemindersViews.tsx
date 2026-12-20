import { useState } from 'react';
import { ArrowRight, Bell, CheckSquare, Clock, LayoutList, Columns3, Plus } from 'lucide-react';
import type { V2State } from '../types';
import { formatLocalDateTime, formatTypedTimeDisplay, shortZoneLabel, useTimePreferences } from '../lib/time';
import { CheckField, Field, SelectField, SignedForm } from '../components/SignedForm';
import { ReminderForm } from '../components/ReminderForm';
import { StatusBadge } from '../components/StatusBadge';

const NATIVE_STATE_LABELS: Record<string, string> = {
  NOT_ATTEMPTED: 'Native scheduling not attempted',
  UNKNOWN: 'Native outcome unknown',
  REGISTERED: 'Native registration recorded (not delivery)',
  ABSENT: 'Native registration absent',
  FAILED: 'Native scheduling failed',
  UNSUPPORTED: 'Native scheduling unsupported'
};

const TIMING_LABELS: Record<string, string> = {
  UPCOMING: 'Upcoming',
  DUE: 'Due now',
  OVERDUE: 'Overdue'
};

const TARGET_KIND_LABELS: Record<string, string> = {
  TASK: 'Task',
  ASSESSMENT: 'Assessment',
  SESSION: 'Study session',
  CUSTOM: 'Custom reminder'
};

export function TasksHubView({ state }: { state: V2State }) {
  const { find = '', status = '', page = 0, items = [], hasMore = false, createTicketsByModule = {} } = state.data;
  const { timeFormat, activeZone } = useTimePreferences(state.summary?.workspace?.zone);
  const [layout, setLayout] = useState<'list' | 'board'>('list');
  const [targetMod, setTargetMod] = useState('');
  const [minutesPreset, setMinutesPreset] = useState('45');
  const modules = state.summary?.modules ?? [];
  const counts = state.summary?.counts;

  const priorities = ['URGENT', 'HIGH', 'NORMAL', 'LOW'] as const;

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="workspace-hero">
        <div>
          <h1>Tasks</h1>
          <p>Prioritise coursework and independent work across your programmes.</p>
        </div>
        <div className="hero-actions">
          <a className="btn btn-secondary btn-sm" href="/?work=1">
            <span>Independent work</span>
            <ArrowRight size={15} aria-hidden="true" />
          </a>
          <a className="action-link" href="#create-task">
            <Plus size={16} aria-hidden="true" />
            <span>New task</span>
          </a>
        </div>
      </header>

      <section className="kpi-strip">
        <div className="kpi-tile">
          <span className="kpi-icon"><CheckSquare size={20} aria-hidden="true" /></span>
          <div>
            <span className="kpi-label">Open tasks</span>
            <strong className="kpi-value">{counts?.openTasks ?? 0}</strong>
          </div>
        </div>
        <div className="kpi-tile">
          <span className="kpi-icon"><Clock size={20} aria-hidden="true" /></span>
          <div>
            <span className="kpi-label">Remaining estimate</span>
            <strong className="kpi-value">{counts?.totalRemainingMinutes ?? 0} min</strong>
          </div>
        </div>
        <div className="kpi-tile">
          <span className="kpi-icon"><CheckSquare size={20} aria-hidden="true" /></span>
          <div>
            <span className="kpi-label">Urgent / High</span>
            <strong className="kpi-value">{(counts?.urgentTasks ?? 0) + (counts?.highTasks ?? 0)}</strong>
          </div>
        </div>
        <div className="kpi-tile">
          <span className="kpi-icon"><CheckSquare size={20} aria-hidden="true" /></span>
          <div>
            <span className="kpi-label">Completed</span>
            <strong className="kpi-value">{counts?.completedTasks ?? 0}</strong>
          </div>
        </div>
      </section>

      <section className="panel">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'end', gap: 12 }}>
          <form action="/" method="get" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'end', flex: '1 1 320px' }}>
            <input type="hidden" name="area" value="tasks" />
            <div style={{ flex: '1 1 200px' }}>
              <Field label="Search tasks" name="find" type="search" defaultValue={find} />
            </div>
            <div style={{ flex: '0 1 170px' }}>
              <SelectField
                label="Status"
                name="status"
                defaultValue={status}
                options={[
                  { id: '', label: 'All statuses' },
                  { id: 'OPEN', label: 'Open' },
                  { id: 'COMPLETED', label: 'Completed' },
                  { id: 'SPLIT', label: 'Split' },
                  { id: 'ARCHIVED', label: 'Archived' }
                ]}
              />
            </div>
            <button type="submit" className="btn">Filter</button>
            {(find || status) && (
              <a className="btn btn-secondary" href="/?area=tasks">Clear filters</a>
            )}
          </form>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`btn btn-sm ${layout === 'list' ? '' : 'btn-secondary'}`}
              onClick={() => setLayout('list')}
            >
              <LayoutList size={15} aria-hidden="true" />
              <span>List</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm ${layout === 'board' ? '' : 'btn-secondary'}`}
              onClick={() => setLayout('board')}
            >
              <Columns3 size={15} aria-hidden="true" />
              <span>Priority board</span>
            </button>
          </div>
        </div>
      </section>

      <section className="panel">
        {items.length === 0 ? (
          <div className="empty-state">
            {find || status ? 'No tasks match these filters.' : 'No tasks recorded yet.'}
          </div>
        ) : layout === 'list' ? (
          <ul className="clean-list">
            {items.map((t: any) => (
              <li key={t.id}>
                <a className="row-card" href={t.href}>
                  <div style={{ minWidth: 0 }}>
                    <strong>{t.title}</strong>
                    <small className="muted" style={{ display: 'block', marginTop: 2 }}>
                      {t.module ? `${t.code ? `${t.code} · ` : ''}${t.module}` : 'Independent work'} ·{' '}
                      {formatTypedTimeDisplay(t.timeObj, t.timeLabel, activeZone, timeFormat)} · {t.remaining_minutes} min remaining
                    </small>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <StatusBadge state={t.state === 'OPEN' ? t.priority : t.state} />
                    <ArrowRight size={15} aria-hidden="true" />
                  </div>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <div className="cards-grid">
            {priorities.map((prio) => {
              const bucket = items.filter((t: any) => t.priority === prio);
              return (
                <div key={prio} className="panel-subtle" style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <StatusBadge state={prio} />
                    <span className="muted" style={{ fontSize: '0.8rem' }}>{bucket.length}</span>
                  </div>
                  {bucket.length === 0 ? (
                    <p className="muted" style={{ fontSize: '0.84rem' }}>None</p>
                  ) : (
                    bucket.map((t: any) => (
                      <a key={t.id} href={t.href} className="row-card" style={{ display: 'grid', gap: 4 }}>
                        <strong>{t.title}</strong>
                        <small className="muted">
                          {t.module ?? 'Independent'} · {t.remaining_minutes}m · {t.state}
                        </small>
                      </a>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        )}

        {(page > 0 || hasMore) && (
          <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
            {page > 0 && <a className="btn btn-secondary btn-sm" href={`/?area=tasks&find=${encodeURIComponent(find)}&status=${encodeURIComponent(status)}&page=${page - 1}`}>Previous page</a>}
            {hasMore && <a className="btn btn-secondary btn-sm" href={`/?area=tasks&find=${encodeURIComponent(find)}&status=${encodeURIComponent(status)}&page=${page + 1}`}>Next page</a>}
          </div>
        )}
      </section>

      <section id="create-task" className="panel">
        <h2 style={{ marginBottom: 12 }}>Create task</h2>
        <div style={{ maxWidth: 320, marginBottom: 12 }}>
          <SelectField
            label="Task scope"
            name="_taskScope"
            defaultValue={targetMod}
            onChange={(val) => setTargetMod(val)}
            options={[
              { id: '', label: 'Independent work (no module)' },
              ...modules.map((m) => ({ id: m.id, label: m.code ? `${m.code} · ${m.label}` : m.label }))
            ]}
          />
        </div>
        <SignedForm ticket={createTicketsByModule[targetMod]} submitLabel="Create task" key={`task-${targetMod}-${minutesPreset}`}>
          {targetMod !== '' && <input type="hidden" name="taskAssessment" value="" />}
          <div className="form-grid">
            <Field label="Task title" name="taskTitle" required />
            <Field label="Remaining minutes" name="taskMinutes" type="number" defaultValue={minutesPreset} required />
            <SelectField
              label="Priority"
              name="taskPriority"
              defaultValue="NORMAL"
              options={[
                { id: 'LOW', label: 'LOW' },
                { id: 'NORMAL', label: 'NORMAL' },
                { id: 'HIGH', label: 'HIGH' },
                { id: 'URGENT', label: 'URGENT' }
              ]}
            />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <span className="muted" style={{ fontSize: '0.8rem' }}>Quick estimate:</span>
            {['15', '30', '45', '60', '90', '120'].map((m) => (
              <button
                key={m}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setMinutesPreset(m)}
              >
                {m}m
              </button>
            ))}
          </div>
          <div className="form-grid">
            <Field label="Task target date (optional)" name="taskDate" type="date" />
            <Field label="Task local time (optional)" name="taskTime" type="time" />
            <Field label="Task time zone or UTC offset (optional)" name="taskZone" />
          </div>
          <CheckField label="Allow workload splitting" name="splittable" />
        </SignedForm>
      </section>
    </div>
  );
}

export function RemindersView({ state }: { state: V2State }) {
  const { page, customDelivery, nativeReminders } = state.data;
  const { timeFormat, activeZone } = useTimePreferences(page?.zone ?? state.summary?.workspace?.zone);
  const [filter, setFilter] = useState<'ALL' | 'OVERDUE' | 'DUE' | 'UPCOMING'>('ALL');
  const items = (page?.items ?? []).filter((i: any) => filter === 'ALL' || i.timing === filter);
  const displayZone = shortZoneLabel(activeZone);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <header className="workspace-hero">
        <div>
          <h1 id="reminder-fallback-heading">{nativeReminders ? 'Reminders' : 'In-app reminders'}</h1>
          <p>
            As of <time dateTime={new Date(page.asOfUtcMs).toISOString()}>{formatLocalDateTime(page.asOfUtcMs, activeZone, timeFormat, activeZone)}</time> · {displayZone}
          </p>
        </div>
        <div className="hero-actions">
          {(['ALL', 'OVERDUE', 'DUE', 'UPCOMING'] as const).map((k) => (
            <button
              key={k}
              type="button"
              className={`btn btn-sm ${filter === k ? '' : 'btn-secondary'}`}
              onClick={() => setFilter(k)}
            >
              {k === 'ALL' ? 'All' : TIMING_LABELS[k]}
            </button>
          ))}
        </div>
      </header>

      {nativeReminders && (
        <section className="panel" aria-labelledby="windows-notifications">
          <h2 id="windows-notifications">Windows notifications</h2>
          <p>Windows can show upcoming reminders while AcademIQ is closed. Enabling may show a setup toast. Reminder toasts keep academic details in the app.</p>
          <p role="status">{nativeReminders.clearPending
            ? 'Windows cancellation is pending. AcademIQ will check for remaining schedules.'
            : !nativeReminders.enabled
              ? 'Windows notifications are off in AcademIQ.'
              : nativeReminders.phase === 'READY'
                ? 'Windows notifications are available. Banner visibility follows Windows settings.'
                : nativeReminders.phase === 'WINDOWS_BLOCKED'
                  ? 'Windows has blocked notifications for AcademIQ or its permission state is unavailable.'
                  : 'Windows availability is being checked. In-app reminders are available.'}</p>
          <SignedForm ticket={state.tickets.setNativeReminders}
            submitLabel={nativeReminders.enabled ? 'Turn off Windows notifications' : 'Enable Windows notifications'}
            submitVariant="secondary" submitSize="sm" submitDisabled={nativeReminders.clearPending}>
            <input type="hidden" name="enabled" value={nativeReminders.enabled ? 'no' : 'yes'} />
          </SignedForm>
          <ReminderForm ticket={state.tickets.createCustomReminder} custom />
        </section>
      )}

      {customDelivery && (
        <div className="notice-banner" role="status">
          <Bell size={18} aria-hidden="true" />
          <span>Custom delivery session mode: {customDelivery.mode} ({customDelivery.policy ?? 'active'})</span>
        </div>
      )}

      <p role="status" className="muted" style={{ margin: 0 }}>
        {page.items.length
          ? `Showing ${page.offset + 1}–${page.offset + page.items.length} of ${page.total} current reminders.`
          : page.total
            ? 'Results changed or page no longer exists. Refresh from the first page.'
            : 'No current reminders.'}
      </p>

      {items.length === 0 ? (
        <div className="empty-state">
          No active reminder occurrences match this view. Configure reminders from any task, assessment, or study session.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {items.map((item: any) => (
            <article key={`${item.occurrenceId}-${item.generation}`} className="panel" style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <h2 style={{ fontSize: '1.06rem' }}>{item.label}</h2>
                <div style={{ display: 'flex', gap: 6 }}>
                  <StatusBadge state={item.timing} label={TIMING_LABELS[item.timing] ?? item.timing} />
                  <StatusBadge
                    state={item.acknowledged ? 'COMPLETED' : item.attention ? 'PENDING' : 'PLANNED'}
                    label={item.acknowledged ? 'Acknowledged by user' : item.attention ? 'Needs attention' : 'Not yet acknowledged'}
                  />
                </div>
              </div>
              <p className="muted" style={{ fontSize: '0.86rem', margin: 0 }}>
                {TARGET_KIND_LABELS[item.target.kind] ?? item.target.kind} ·{' '}
                <time dateTime={new Date(item.triggerUtcMs).toISOString()}>{formatLocalDateTime(item.triggerUtcMs, activeZone, timeFormat, activeZone)}</time>
                {item.sessionStartUtcMs !== null && (
                  <> · Session starts <time dateTime={new Date(item.sessionStartUtcMs).toISOString()}>{formatLocalDateTime(item.sessionStartUtcMs, activeZone, timeFormat, activeZone)}</time></>
                )}
              </p>
              <p className="muted" style={{ fontSize: '0.83rem', margin: 0 }}>
                {NATIVE_STATE_LABELS[item.nativeState] ?? item.nativeState};{' '}
                {item.deliveryObserved ? 'delivery observation recorded.' : 'no delivery observation recorded.'}
              </p>
              {item.priorNativeUnsettled && (
                <div className="notice-banner" data-tone="warning">
                  Earlier native outcome unresolved; duplicate external alerts cannot be ruled out.
                </div>
              )}
              <ReminderForm ticket={item.editTicket} timing={item.editPolicy} edit custom={item.target.kind === 'CUSTOM'} />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
                <a className="btn btn-secondary btn-sm" href={item.targetHref}>
                  Open {TARGET_KIND_LABELS[item.target.kind]?.toLowerCase() ?? 'target'}
                </a>
                {item.acknowledgeTicket && (
                  <SignedForm ticket={item.acknowledgeTicket} submitLabel="Acknowledge reminder" submitSize="sm" />
                )}
                {item.snoozeTicket && (
                  <SignedForm ticket={item.snoozeTicket} submitLabel="Snooze 10 minutes" submitVariant="secondary" submitSize="sm" />
                )}
                {item.cancelTicket && (
                  <SignedForm ticket={item.cancelTicket} submitLabel="Cancel reminder" submitVariant="danger" submitSize="sm">
                    <CheckField label="Confirm cancellation" name="confirmed" required />
                  </SignedForm>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {(page.previousOffset !== null || page.nextOffset !== null) && (
        <nav aria-label="Reminder pages" style={{ display: 'flex', gap: 10 }}>
          {page.previousOffset !== null && (
            <a className="btn btn-secondary btn-sm" href={`/?reminders=1&offset=${page.previousOffset}`}>Previous page</a>
          )}
          {page.nextOffset !== null && (
            <a className="btn btn-secondary btn-sm" href={`/?reminders=1&offset=${page.nextOffset}`}>Next page</a>
          )}
        </nav>
      )}
    </div>
  );
}
