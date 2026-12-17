import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  Clock,
  Sparkles
} from 'lucide-react';
import type { V2State } from '../types';
import {
  formatLocalTimeFromMs,
  formatTypedTimeDisplay,
  shortZoneLabel,
  useTimePreferences
} from '../lib/time';
import { StatusBadge } from '../components/StatusBadge';
import { StackedCoverageBar } from '../components/Charts';

function formatDuration(ms: number): string {
  const mins = Math.round(ms / 60000);
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${mins}m`;
}

const BUCKET_META: Array<{ key: 'OVERDUE' | 'TODAY' | 'UPCOMING' | 'FOLLOW_UP'; label: string; tone: string }> = [
  { key: 'OVERDUE', label: 'Overdue', tone: 'danger' },
  { key: 'TODAY', label: 'Today', tone: 'royal' },
  { key: 'UPCOMING', label: 'Upcoming', tone: 'neutral' },
  { key: 'FOLLOW_UP', label: 'Requires follow-up', tone: 'warning' }
];

export function TodayOverviewView({ state }: { state: V2State }) {
  const {
    overview,
    available,
    todaySessions = [],
    weekData = [],
    curriculumModules = [],
    priorityTasks = [],
    upcomingAssessments = [],
    openChangeSets = [],
    pendingCandidates = [],
    pages = { OVERDUE: 0, TODAY: 0, UPCOMING: 0, FOLLOW_UP: 0 }
  } = state.data;

  const { timeFormat, activeZone } = useTimePreferences(overview.zone);
  const displayZoneLabel = shortZoneLabel(activeZone);

  const displayDate = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(Date.parse(overview.today + 'T00:00:00Z'));

  const plannedSessions = todaySessions.filter((s: any) => s.state !== 'MISSED');
  const completedSessions = plannedSessions.filter((s: any) => s.state === 'COMPLETED').length;
  const totalTodayMs = plannedSessions.reduce(
    (sum: number, s: any) => sum + Math.max(0, s.clippedEndUtcMs - s.clippedStartUtcMs),
    0
  );
  const maxWeekMs = Math.max(1, ...weekData.map((d: any) => d.workloadMs ?? 0));

  const allTasks = Object.values(overview.groups).flat().filter((x: any) => x.kind === 'TASK');
  const totalTaskMins = allTasks.reduce((sum: number, t: any) => sum + (t.remainingMinutes ?? 0), 0);
  const dayUrl = (date: string) => `/?calendar=1&view=day&date=${encodeURIComponent(date)}`;

  const nextSteps: Array<{ title: string; detail: string; href: string; action: string }> = [];
  if (todaySessions.some((s: any) => s.state === 'MISSED')) {
    nextSteps.push({
      title: 'Recover missed study time',
      detail: 'One or more study sessions today are marked missed. Preview a conservative replan.',
      href: dayUrl(overview.today),
      action: 'Open planner'
    });
  }
  if (openChangeSets.length > 0) {
    nextSteps.push({
      title: `Review ${openChangeSets.length} academic update diff${openChangeSets.length > 1 ? 's' : ''}`,
      detail: 'Compare proposed syllabus changes while keeping personal targets and completed work protected.',
      href: `/?module=${encodeURIComponent(openChangeSets[0].module_id)}#module-updates`,
      action: 'Open updates'
    });
  }
  if (pendingCandidates.length > 0) {
    nextSteps.push({
      title: `Review ${pendingCandidates.length} extracted suggestion${pendingCandidates.length > 1 ? 's' : ''}`,
      detail: 'On-demand local AI and document extraction produced grounded candidates awaiting your review.',
      href: '/?area=documents',
      action: 'Open library'
    });
  }
  if (overview.counts.FOLLOW_UP > 0) {
    nextSteps.push({
      title: 'Resolve dates and time zones',
      detail: `${overview.counts.FOLLOW_UP} record(s) require explicit date or time-zone confirmation.`,
      href: '#overview-follow_up',
      action: 'Review dates'
    });
  }
  if (nextSteps.length === 0 && curriculumModules.length > 0) {
    nextSteps.push({
      title: 'Organise course material',
      detail: 'Import a syllabus or run local CPU AI / offline rules inside any module.',
      href: '/?area=documents',
      action: 'Open library'
    });
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="command-hero">
        <div>
          <p className="command-hero-date">{displayDate} · {displayZoneLabel}</p>
          <h1>Today</h1>
          <p className="command-hero-lead">
            {available
              ? plannedSessions.length > 0
                ? `${formatDuration(totalTodayMs)} of study scheduled across ${plannedSessions.length} session${plannedSessions.length > 1 ? 's' : ''}.`
                : 'Your study timetable is open today.'
              : 'Today’s study schedule is unavailable.'}
          </p>
          <div className="command-hero-actions">
            <a className="action-link" href={dayUrl(overview.today)}>
              <span>Open study planner</span>
              <ArrowRight size={16} aria-hidden="true" />
            </a>
            <a className="btn btn-hero-ghost" href="#overview-today">
              Review workload
            </a>
          </div>
        </div>

        <div className="week-chart-card">
          <div className="week-chart-card-head">
            <h2>This study week</h2>
            <span>Scheduled study by day</span>
          </div>
          <nav className="week-bars" aria-label="This study week">
            {weekData.map((d: any) => {
              const pct = d.workloadMs ? Math.max(8, Math.round((d.workloadMs / maxWeekMs) * 100)) : 0;
              return (
                <a
                  key={d.date}
                  href={dayUrl(d.date)}
                  className="week-day-col"
                  aria-current={d.isToday ? 'date' : undefined}
                  aria-label={`${d.date}: ${d.workloadMs === null ? 'unavailable' : formatDuration(d.workloadMs)} scheduled`}
                >
                  <span className="week-day-bar-track" aria-hidden="true">
                    <span className="week-day-bar-fill" style={{ height: `${pct}%` }} />
                  </span>
                  <small>{d.shortDay}</small>
                  <strong>{d.dayNum}</strong>
                </a>
              );
            })}
          </nav>
        </div>
      </header>

      <section className="kpi-strip" aria-label="Academic summary metrics">
        <div className="kpi-tile">
          <span className="kpi-icon">
            <Clock size={20} aria-hidden="true" />
          </span>
          <div>
            <span className="kpi-label">Study time today</span>
            <strong className="kpi-value">{available ? formatDuration(totalTodayMs) : 'Unavailable'}</strong>
          </div>
        </div>
        <div className="kpi-tile">
          <span className="kpi-icon">
            <ClipboardCheck size={20} aria-hidden="true" />
          </span>
          <div>
            <span className="kpi-label">Upcoming assessments</span>
            <strong className="kpi-value">{upcomingAssessments.length}</strong>
          </div>
        </div>
        <div className="kpi-tile">
          <span className="kpi-icon">
            <CheckSquare size={20} aria-hidden="true" />
          </span>
          <div>
            <span className="kpi-label">Open task estimate</span>
            <strong className="kpi-value">{formatDuration(totalTaskMins * 60000)}</strong>
          </div>
        </div>
        <div className="kpi-tile">
          <span className="kpi-icon is-ai">
            <Sparkles size={20} aria-hidden="true" />
          </span>
          <div>
            <span className="kpi-label">Pending reviews &amp; AI</span>
            <strong className="kpi-value">{pendingCandidates.length + openChangeSets.length}</strong>
          </div>
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-head">
            <div className="panel-head-title">
              <CalendarDays aria-hidden="true" />
              <h2>Today’s study timetable</h2>
            </div>
            <a href={dayUrl(overview.today)}>Day view</a>
          </div>
          {todaySessions.length === 0 ? (
            <div className="empty-state">
              {available ? 'No study sessions scheduled today.' : 'Today’s study schedule is unavailable.'}
            </div>
          ) : (
            <>
              <ul className="clean-list">
                {todaySessions.slice(0, 6).map((s: any) => (
                  <li key={s.id}>
                    <a
                      className="row-card"
                      href={`${dayUrl(overview.today)}#calendar-session-${encodeURIComponent(s.id)}`}
                    >
                      <div style={{ display: 'grid', gap: 2, minWidth: 0 }}>
                        <strong style={{ overflowWrap: 'anywhere' }}>
                          {s.taskTitle ?? s.moduleLabel ?? 'Independent session'}
                        </strong>
                        <small className="muted">
                          <span className="mono">
                            {formatLocalTimeFromMs(s.clippedStartUtcMs, activeZone, timeFormat)} –{' '}
                            {formatLocalTimeFromMs(s.clippedEndUtcMs, activeZone, timeFormat)}
                          </span>
                          {' · '}
                          {s.moduleCode ?? s.moduleLabel ?? 'Independent work'}
                        </small>
                      </div>
                      <StatusBadge state={s.state} locked={s.locked} />
                    </a>
                  </li>
                ))}
              </ul>
              {plannedSessions.length > 0 && (
                <div style={{ marginTop: 12, display: 'grid', gap: 5 }}>
                  <small className="muted">
                    {completedSessions} of {plannedSessions.length} planned sessions complete
                  </small>
                  <progress
                    className="v2-progress"
                    value={completedSessions}
                    max={plannedSessions.length}
                    aria-label="Study sessions completed"
                  />
                </div>
              )}
            </>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div className="panel-head-title">
              <Sparkles aria-hidden="true" />
              <h2>Academic next steps</h2>
            </div>
            <a href="/?area=organisation">Local AI</a>
          </div>
          <ul className="clean-list">
            {nextSteps.map((step, i) => (
              <li key={i} className="row-card">
                <div style={{ minWidth: 0 }}>
                  <strong>{step.title}</strong>
                  <small className="muted" style={{ display: 'block', marginTop: 2 }}>
                    {step.detail}
                  </small>
                </div>
                <a className="btn btn-secondary btn-sm" href={step.href} style={{ whiteSpace: 'nowrap', flex: 'none' }}>
                  {step.action}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div className="panel-head-title">
              <ClipboardCheck aria-hidden="true" />
              <h2>Upcoming assessments</h2>
            </div>
            <a href="/?area=assessments">Assessments</a>
          </div>
          {upcomingAssessments.length === 0 ? (
            <div className="empty-state">No upcoming assessments.</div>
          ) : (
            <ul className="clean-list">
              {upcomingAssessments.slice(0, 5).map((a: any) => (
                <li key={a.id}>
                  <a className="row-card" href={a.href}>
                    <div style={{ minWidth: 0 }}>
                      <strong>{a.title}</strong>
                      <small className="muted" style={{ display: 'block' }}>
                        {a.moduleCode || a.moduleLabel || 'Module'} ·{' '}
                        {formatTypedTimeDisplay(a.when?.value, a.when?.label ?? '', activeZone, timeFormat)}
                      </small>
                    </div>
                    <StatusBadge state={a.submissionStatus ?? 'PENDING'} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div className="panel-head-title">
              <CheckSquare aria-hidden="true" />
              <h2>Priority tasks</h2>
            </div>
            <a href="/?area=tasks">Tasks</a>
          </div>
          {priorityTasks.length === 0 ? (
            <div className="empty-state">No urgent or high-priority tasks.</div>
          ) : (
            <ul className="clean-list">
              {priorityTasks.slice(0, 5).map((t: any) => (
                <li key={t.id}>
                  <a className="row-card" href={t.href}>
                    <div style={{ minWidth: 0 }}>
                      <strong>{t.title}</strong>
                      <small className="muted" style={{ display: 'block' }}>
                        {t.moduleCode || t.moduleLabel || 'Independent task'} · {t.remainingMinutes} min ·{' '}
                        {formatTypedTimeDisplay(t.when?.value, t.when?.label ?? '', activeZone, timeFormat)}
                      </small>
                    </div>
                    <StatusBadge state={t.priority} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div className="panel-head-title">
            <BookOpen aria-hidden="true" />
            <h2>Curriculum coverage</h2>
          </div>
          <a href="/?area=curriculum">All modules</a>
        </div>
        {curriculumModules.length === 0 ? (
          <div className="empty-state">No active modules recorded yet.</div>
        ) : (
          <div className="cards-grid">
            {curriculumModules.map((m: any) => {
              const o = m.outline;
              const known = Boolean(o && o.scopeKnown && o.denominator > 0);
              return (
                <a
                  key={m.id}
                  href={`/?module=${encodeURIComponent(m.id)}#module-curriculum`}
                  className="card-link"
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong>{m.label}</strong>
                    {m.code && <span className="state-pill">{m.code}</span>}
                  </div>
                  <small className="muted">{m.programmeLabel}</small>
                  {known ? (
                    <div style={{ marginTop: 'auto', display: 'grid', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                        <span className="muted">Covered objectives</span>
                        <strong>
                          {o.coveredCurrentCount} / {o.denominator}
                        </strong>
                      </div>
                      <StackedCoverageBar
                        covered={o.coveredCurrentCount}
                        inProgress={o.inProgressCount}
                        notStarted={o.notStartedCount}
                      />
                    </div>
                  ) : (
                    <small className="muted" style={{ marginTop: 'auto' }}>
                      {!o
                        ? 'Coverage unavailable'
                        : !o.scopeKnown
                          ? 'Scope unknown — completeness withheld'
                          : 'No objectives recorded yet'}
                    </small>
                  )}
                </a>
              );
            })}
          </div>
        )}
        <p className="muted" style={{ fontSize: '0.82rem', marginTop: 12, marginBottom: 0 }}>
          Coverage counts distinct objectives at their current revision. Coverage is not mastery or a grade.
        </p>
      </section>

      <section className="panel" aria-labelledby="triage-heading">
        <div className="panel-head">
          <div>
            <h2 id="triage-heading">Workload and deadlines</h2>
            <small className="muted">
              Outstanding records: {overview.total} · As of {new Date(overview.asOfUtcMs).toISOString()} (UTC)
            </small>
          </div>
          <a className="btn btn-secondary btn-sm" href="/?overview=1">
            Refresh overview
          </a>
        </div>

        <p className="muted" style={{ fontSize: '0.83rem', marginBottom: 14 }}>
          Tasks and pending assessments are separate records. Completing a task does not submit an assessment. Official deadlines determine assessment groups; personal targets are shown separately.
        </p>

        <div className="kpi-strip" style={{ marginBottom: 16 }}>
          {BUCKET_META.map(({ key, label, tone }) => (
            <a
              key={key}
              href={`#overview-${key.toLowerCase()}`}
              className="row-card"
              style={{ textDecoration: 'none' }}
            >
              <span style={{ fontWeight: 620 }}>{label}</span>
              <StatusBadge state={key} label={String(overview.counts[key] ?? 0)} tone={tone as any} />
            </a>
          ))}
        </div>

        <div className="dashboard-grid">
          {BUCKET_META.map(({ key, label }) => {
            const rows = overview.groups[key] ?? [];
            const pageNo = pages[key] ?? 0;
            const start = pageNo * 20;
            const shown = rows.slice(start, start + 20);
            const bucketHref = (n: number) =>
              '/?overview=1' +
              BUCKET_META.map((b) => `&page_${b.key}=${b.key === key ? n : (pages[b.key] ?? 0)}`).join('') +
              `#overview-${key.toLowerCase()}`;

            return (
              <section key={key} id={`overview-${key.toLowerCase()}`} tabIndex={-1} className="panel-subtle">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <h3>{label}</h3>
                  <span className="muted" style={{ fontSize: '0.82rem' }}>{rows.length} record(s)</span>
                </div>
                {shown.length === 0 ? (
                  <p className="muted" style={{ fontSize: '0.86rem' }}>
                    {rows.length ? 'No records on this page.' : 'No outstanding records in this group.'}
                  </p>
                ) : (
                  <ul className="clean-list">
                    {shown.map((item: any) => (
                      <li key={`${item.kind}-${item.id}`} className="row-card">
                        <div style={{ minWidth: 0 }}>
                          <a href={item.href} style={{ fontWeight: 650 }}>
                            {item.title}
                          </a>
                          <small className="muted" style={{ display: 'block' }}>
                            {item.kind === 'TASK' ? 'Task' : 'Assessment'} · {item.moduleLabel ?? 'Independent task'} · {item.when.label}
                          </small>
                          {item.kind === 'ASSESSMENT' && item.personalTargetLabel && (
                            <small className="muted" style={{ display: 'block' }}>
                              Personal target: {item.personalTargetLabel}
                            </small>
                          )}
                        </div>
                        <StatusBadge
                          state={item.kind === 'TASK' ? item.priority : (item.submissionStatus ?? 'PENDING')}
                        />
                      </li>
                    ))}
                  </ul>
                )}
                {(pageNo > 0 || start + 20 < rows.length) && (
                  <div style={{ display: 'flex', gap: 10, marginTop: 10, fontSize: '0.84rem' }}>
                    {pageNo > 0 && <a href={bucketHref(0)}>First page</a>}
                    {pageNo > 0 && <a href={bucketHref(pageNo - 1)}>Previous page</a>}
                    {start + 20 < rows.length && <a href={bucketHref(pageNo + 1)}>Next page</a>}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </section>
    </div>
  );
}
