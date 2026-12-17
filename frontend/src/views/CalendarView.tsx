import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Plus,
  RotateCcw,
  X
} from 'lucide-react';
import type { V2State } from '../types';
import { formatClockMinutes, useLiveClock, useTimePreferences } from '../lib/time';
import { CheckField, Field, SelectField, SignedForm } from '../components/SignedForm';
import { StatusBadge } from '../components/StatusBadge';
import { CapacityBar } from '../components/Charts';
import { Tooltip } from '../components/Tooltip';

const HOUR_PX = 68;

function minsFromIso(localStamp: string): number {
  return Number(localStamp.slice(11, 13)) * 60 + Number(localStamp.slice(14, 16));
}

function fmtClock24(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function layoutConcurrentEvents(sortedSlots: any[]) {
  const placed: any[] = [];
  let cluster: any[] = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const laneEnds: number[] = [];
    for (const item of cluster) {
      const idx = laneEnds.findIndex((endM) => endM <= item.startMin);
      item.col = idx === -1 ? laneEnds.length : idx;
      laneEnds[item.col] = item.endMin;
    }
    const colCount = Math.max(1, laneEnds.length);
    for (const item of cluster) {
      item.colCount = colCount;
      placed.push(item);
    }
    cluster = [];
    clusterEnd = -1;
  };

  for (const sl of sortedSlots) {
    if (cluster.length > 0 && sl.startMin >= clusterEnd) {
      flushCluster();
    }
    cluster.push({ ...sl });
    clusterEnd = Math.max(clusterEnd, sl.endMin);
  }
  flushCluster();
  return placed;
}

function hmToMins(hm: string): number {
  const [hh, mm] = hm.split(':').map(Number);
  return (hh || 0) * 60 + (mm || 0);
}

function projectRuleForDay(rule: any, d: string, firstHour: number, lastHour: number): { startMin: number; endMin: number } | null {
  if (!rule?.active || !rule.recurrence) return null;
  const rec = rule.recurrence;
  let sm = 0;
  let em = 0;
  if (rec.kind === 'ONCE') {
    if (!rule.startLocal || !rule.endLocal) return null;
    const sd = rule.startLocal.slice(0, 10);
    const ed = rule.endLocal.slice(0, 10);
    if (d < sd || d > ed || (d === ed && d !== sd && minsFromIso(rule.endLocal) === 0)) return null;
    sm = d === sd ? minsFromIso(rule.startLocal) : 0;
    em = d === ed ? minsFromIso(rule.endLocal) : 1440;
  } else if (rec.kind === 'WEEKLY') {
    if (rec.fromDate && d < rec.fromDate) return null;
    if (rec.untilDate && d > rec.untilDate) return null;
    if (Array.isArray(rec.excludedDates) && rec.excludedDates.includes(d)) return null;
    const wd = new Date(d + 'T00:00:00Z').getUTCDay() || 7;
    if (!Array.isArray(rec.weekdays) || !rec.weekdays.includes(wd)) return null;
    sm = hmToMins(rec.startLocal);
    em = hmToMins(rec.endLocal);
  } else {
    return null;
  }
  const cs = Math.max(firstHour, sm);
  const ce = Math.min(lastHour, em);
  return ce > cs ? { startMin: cs, endMin: ce } : null;
}

export function CalendarView({ state }: { state: V2State }) {
  const {
    view,
    today,
    days = [],
    prevUrl,
    nextUrl,
    capacity,
    sessions = [],
    deadlines = [],
    availability = [],
    commitments = [],
    eligibleTasks = []
  } = state.data;

  const [activeTab, setActiveTab] = useState<'capacity' | 'rules' | 'plan' | 'agenda'>('capacity');
  const [showAvailability, setShowAvailability] = useState(true);
  const [showCommitments, setShowCommitments] = useState(true);
  const [showDeadlines, setShowDeadlines] = useState(true);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [slotStart, setSlotStart] = useState<string>('');
  const [slotEnd, setSlotEnd] = useState<string>('');
  const [drawerMode, setDrawerMode] = useState<'create' | 'inspect'>('create');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { timeFormat } = useTimePreferences(view.zone);
  const clock = useLiveClock(view.zone, timeFormat);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  const selectedSession = sessions.find((s: any) => s.id === selectedSessionId) ?? null;

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (drawerOpen && !dlg.open) {
      dlg.showModal();
    } else if (!drawerOpen && dlg.open) {
      dlg.close();
    }
  }, [drawerOpen]);

  const closeDrawer = () => {
    setDrawerOpen(false);
    requestAnimationFrame(() => openerRef.current?.focus());
  };

  const openNewSessionDrawer = (start = '', end = '', triggerEl?: HTMLElement | null) => {
    openerRef.current = triggerEl ?? (document.activeElement as HTMLElement | null);
    setSlotStart(start);
    setSlotEnd(end);
    setSelectedSessionId(null);
    setDrawerMode('create');
    setDrawerOpen(true);
  };

  const openSessionInspector = (sessionId: string, triggerEl?: HTMLElement | null) => {
    openerRef.current = triggerEl ?? (document.activeElement as HTMLElement | null);
    setSelectedSessionId(sessionId);
    setDrawerMode('inspect');
    setDrawerOpen(true);
  };

  const taskOptions = [
    { id: '', label: 'Independent session' },
    ...eligibleTasks.map((t: any) => ({ id: t.id, label: `${t.title} (${t.remainingMinutes} min remaining)` }))
  ];

  // Timetable bounds
  let firstHour = 480; // 08:00
  let lastHour = 1080; // 18:00
  for (const s of sessions) {
    const sDate = s.startLocal.slice(0, 10);
    const eDate = s.endLocal.slice(0, 10);
    for (const d of days) {
      if (d < sDate || d > eDate) continue;
      const sm = d === sDate ? minsFromIso(s.startLocal) : 0;
      const em = d === eDate ? minsFromIso(s.endLocal) : 1440;
      if (em > sm) {
        firstHour = Math.min(firstHour, Math.floor(sm / 60) * 60);
        lastHour = Math.max(lastHour, Math.ceil(em / 60) * 60);
      }
    }
  }
  const rangeMins = Math.max(60, lastHour - firstHour);
  const hours = Array.from({ length: rangeMins / 60 }, (_, i) => firstHour + i * 60);
  const pct = (m: number) => `${(((m - firstHour) / rangeMins) * 100).toFixed(4)}%`;
  const minToPx = (m: number) => ((m - firstHour) / 60) * HOUR_PX;

  const dayFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });

  const rangeFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
  const firstDayStr = days[0] ?? view.date;
  const lastDayStr = days[days.length - 1] ?? view.date;
  const rangeLabel =
    firstDayStr === lastDayStr
      ? rangeFmt.format(Date.parse(firstDayStr + 'T00:00:00Z'))
      : `${dayFmt.format(Date.parse(firstDayStr + 'T00:00:00Z'))} – ${rangeFmt.format(Date.parse(lastDayStr + 'T00:00:00Z'))}`;

  const missedSessions = sessions.filter((s: any) => s.state === 'MISSED');
  const activeAvailCount = availability.filter((r: any) => r.active).length;
  const activeCommitCount = commitments.filter((r: any) => r.active).length;
  const hasAnyDeadlines = showDeadlines && days.some((d: string) => deadlines.some((dl: any) => dl.date === d));

  const placementFormMarkup = (
    <SignedForm
      ticket={state.tickets.placeSession}
      submitLabel="Place session"
      key={`place-${slotStart}-${slotEnd}`}
    >
      <SelectField label="Task association" name="taskId" options={taskOptions} defaultValue="" />
      <div className="form-grid">
        <Field
          label={`Start (local, ${view.zone})`}
          name="start"
          type="datetime-local"
          defaultValue={slotStart}
          required
        />
        <Field
          label={`End (local, ${view.zone})`}
          name="end"
          type="datetime-local"
          defaultValue={slotEnd}
          required
        />
      </div>
      <CheckField label="Lock placement" name="locked" />
    </SignedForm>
  );

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="calendar-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <h1 style={{ fontSize: '1.22rem', marginRight: 4 }}>Study planner</h1>
          <nav className="segmented-control" aria-label="Calendar views">
            {(['day', 'week', 'period'] as const).map((m) => (
              <a
                key={m}
                href={`/?calendar=1&view=${m}&date=${encodeURIComponent(view.date)}${m === 'period' ? `&until=${encodeURIComponent(view.end)}` : ''}`}
                aria-current={view.mode === m ? 'page' : undefined}
              >
                {m[0].toUpperCase() + m.slice(1)}
              </a>
            ))}
          </nav>

          <nav aria-label="Calendar range" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Tooltip content="Previous range">
              <a className="btn btn-secondary btn-sm" href={prevUrl} aria-label="Previous range">
                <ChevronLeft size={15} aria-hidden="true" />
              </a>
            </Tooltip>
            <a className="btn btn-secondary btn-sm" href="/?calendar=1">
              Today
            </a>
            <Tooltip content="Next range">
              <a className="btn btn-secondary btn-sm" href={nextUrl} aria-label="Next range">
                <ChevronRight size={15} aria-hidden="true" />
              </a>
            </Tooltip>
          </nav>
          <span style={{ fontWeight: 680, fontSize: '0.9rem', color: 'var(--ink)' }}>{rangeLabel}</span>
          <span className="muted" style={{ fontSize: '0.78rem' }}>{clock.zoneLabel}</span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {view.mode !== 'period' && (
            <div className="calendar-legend">
              <label className="layer-chip">
                <input
                  type="checkbox"
                  checked={showAvailability}
                  onChange={(e) => setShowAvailability(e.target.checked)}
                />
                <span className="swatch-dot" style={{ background: 'rgba(16, 185, 129, 0.55)' }} aria-hidden="true" />
                <span>Availability ({activeAvailCount})</span>
              </label>
              <label className="layer-chip">
                <input
                  type="checkbox"
                  checked={showCommitments}
                  onChange={(e) => setShowCommitments(e.target.checked)}
                />
                <span className="swatch-dot" style={{ background: 'rgba(148, 163, 184, 0.7)' }} aria-hidden="true" />
                <span>Commitments ({activeCommitCount})</span>
              </label>
              <label className="layer-chip">
                <input
                  type="checkbox"
                  checked={showDeadlines}
                  onChange={(e) => setShowDeadlines(e.target.checked)}
                />
                <span className="swatch-dot" style={{ background: 'var(--danger)' }} aria-hidden="true" />
                <span>Deadlines ({deadlines.length})</span>
              </label>
            </div>
          )}

          <a
            href="#calendar-placement"
            className="action-link btn-sm"
            data-session-inspector="true"
            onClick={(e) => {
              e.preventDefault();
              openNewSessionDrawer(`${view.date}T09:00`, `${view.date}T10:00`, e.currentTarget);
            }}
          >
            <Plus size={15} aria-hidden="true" />
            <span>New session</span>
          </a>
        </div>
      </div>

      {missedSessions.length > 0 && (
        <aside className="notice-banner" data-tone="warning" style={{ padding: '9px 13px' }}>
          <RotateCcw size={16} aria-hidden="true" style={{ flex: 'none', marginTop: 2 }} />
          <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span>
              <strong>
                {missedSessions.length} missed study {missedSessions.length === 1 ? 'session' : 'sessions'}
              </strong>{' '}
              in range — inspect to preview a conservative replan without moving completed or locked sessions.
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {missedSessions.slice(0, 4).map((ms: any) => (
                <button
                  key={ms.id}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={(e) => openSessionInspector(ms.id, e.currentTarget)}
                >
                  {ms.title} ({formatClockMinutes(minsFromIso(ms.startLocal), timeFormat)})
                </button>
              ))}
            </div>
          </div>
        </aside>
      )}

      {view.mode === 'period' ? (
        <section className="panel">
          <div className="panel-head">
            <div className="panel-head-title">
              <CalendarIcon aria-hidden="true" />
              <h2>Period overview</h2>
            </div>
            <span className="muted" style={{ fontSize: '0.82rem' }}>{days.length} days in period</span>
          </div>
          <div className="period-calendar-header" aria-hidden="true">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((wd) => (
              <span key={wd}>{wd}</span>
            ))}
          </div>
          <div className="period-calendar-grid">
            {Array.from(
              { length: days.length > 0 ? (new Date(days[0] + 'T00:00:00Z').getUTCDay() + 6) % 7 : 0 },
              (_, i) => (
                <div key={`pad-${i}`} className="period-day-cell is-pad" aria-hidden="true" />
              )
            )}
            {days.map((d: string) => {
              const daySessions = sessions.filter((s: any) => s.startLocal.slice(0, 10) <= d && s.endLocal.slice(0, 10) >= d);
              const dayDeadlines = deadlines.filter((dl: any) => dl.date === d);
              return (
                <div key={d} className={`period-day-cell${d === today ? ' is-today' : ''}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                    <a
                      href={`/?calendar=1&view=day&date=${encodeURIComponent(d)}`}
                      style={{ fontWeight: 700, fontSize: '0.82rem', textDecoration: 'none' }}
                      aria-current={d === today ? 'date' : undefined}
                    >
                      {dayFmt.format(Date.parse(d + 'T00:00:00Z'))}
                    </a>
                    {daySessions.length > 0 && (
                      <span className="muted" style={{ fontSize: '0.72rem' }}>{daySessions.length}</span>
                    )}
                  </div>
                  {dayDeadlines.map((dl: any) => (
                    <a
                      key={dl.assessmentId}
                      href={dl.url}
                      className="state-pill"
                      data-tone="danger"
                      style={{ fontSize: '0.7rem', textDecoration: 'none', whiteSpace: 'normal' }}
                    >
                      Due: {dl.title}
                    </a>
                  ))}
                  {daySessions.map((s: any) => (
                    <button
                      key={s.id}
                      type="button"
                      className="period-session-chip"
                      onClick={(e) => openSessionInspector(s.id, e.currentTarget)}
                    >
                      <span>{s.title}</span>
                      <small className="muted mono">{formatClockMinutes(minsFromIso(s.startLocal), timeFormat)}</small>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="timetable-wrap">
            <div
              className={`timetable-grid${view.mode === 'day' ? ' is-day' : ''}`}
              style={{
                gridTemplateColumns:
                  view.mode === 'day' ? '62px minmax(0, 1fr)' : `62px repeat(${days.length}, minmax(126px, 1fr))`,
                ['--hours' as any]: hours.length
              }}
            >
              <div className="timetable-axis" aria-hidden="true">
                <div className="timetable-axis-head" style={{ minHeight: hasAnyDeadlines ? 78 : 50 }}>
                  <span className="muted" style={{ fontSize: '0.74rem', fontWeight: 700 }}>{clock.zoneLabel}</span>
                </div>
                <div>
                  {hours.map((h) => (
                    <div
                      key={h}
                      style={{ height: HOUR_PX, padding: '4px 8px', fontSize: '0.73rem', color: 'var(--muted)' }}
                      className="mono"
                    >
                      {formatClockMinutes(h, timeFormat)}
                    </div>
                  ))}
                </div>
              </div>

              {days.map((d: string) => {
                const dayDeadlines = showDeadlines ? deadlines.filter((dl: any) => dl.date === d) : [];
                const sortedDaySlots = sessions
                  .filter((s: any) => {
                    const sd = s.startLocal.slice(0, 10);
                    const ed = s.endLocal.slice(0, 10);
                    if (d < sd || d > ed || (d === ed && d !== sd && minsFromIso(s.endLocal) === 0)) return false;
                    return true;
                  })
                  .map((s: any) => ({
                    ...s,
                    startMin: d === s.startLocal.slice(0, 10) ? minsFromIso(s.startLocal) : 0,
                    endMin: d === s.endLocal.slice(0, 10) ? minsFromIso(s.endLocal) : 1440
                  }))
                  .filter((s: any) => s.endMin > s.startMin)
                  .sort((a: any, b: any) => a.startMin - b.startMin || a.endMin - b.endMin);

                const daySlots = layoutConcurrentEvents(sortedDaySlots);
                const showNowLine = d === today && d === clock.isoDate && clock.minutesSinceMidnight >= firstHour && clock.minutesSinceMidnight <= lastHour;

                return (
                  <div key={d} className={`timetable-day-col${d === today ? ' is-today' : ''}`}>
                    <div className="timetable-day-head" style={{ minHeight: hasAnyDeadlines ? 78 : 50 }}>
                      <div className="timetable-day-head-row">
                        <a
                          href={`/?calendar=1&view=day&date=${encodeURIComponent(d)}`}
                          aria-current={d === today ? 'date' : undefined}
                          style={{ fontWeight: 700, fontSize: '0.84rem', textDecoration: 'none' }}
                        >
                          {dayFmt.format(Date.parse(d + 'T00:00:00Z'))}
                        </a>
                        {d === today && (
                          <span className="state-pill" data-tone="royal" style={{ fontSize: '0.67rem', padding: '1px 6px' }}>
                            Today
                          </span>
                        )}
                      </div>
                      {dayDeadlines.length > 0 && (
                        <div className="timetable-deadlines-band">
                          {dayDeadlines.map((dl: any) => (
                            <Tooltip
                              key={dl.assessmentId}
                              content={`Official deadline: ${dl.title}${dl.localTime ? ` at ${formatClockMinutes(hmToMins(dl.localTime), timeFormat)}` : ''}`}
                            >
                              <a
                                href={dl.url}
                                className="state-pill"
                                data-tone="danger"
                                style={{ textDecoration: 'none' }}
                              >
                                Due: {dl.title}
                                {dl.localTime ? ` · ${formatClockMinutes(hmToMins(dl.localTime), timeFormat)}` : ''}
                              </a>
                            </Tooltip>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="timetable-slots">
                      {showAvailability &&
                        availability.map((r: any) => {
                          const band = projectRuleForDay(r, d, firstHour, lastHour);
                          if (!band) return null;
                          return (
                            <div
                              key={`av-${r.ruleId}`}
                              className="timetable-avail-band"
                              style={{ '--start': pct(band.startMin), '--end': pct(band.endMin) } as any}
                              aria-hidden="true"
                            />
                          );
                        })}

                      {showCommitments &&
                        commitments.map((r: any) => {
                          const band = projectRuleForDay(r, d, firstHour, lastHour);
                          if (!band) return null;
                          return (
                            <div
                              key={`cm-${r.commitmentId}`}
                              className="timetable-commit-band"
                              style={{ '--start': pct(band.startMin), '--end': pct(band.endMin) } as any}
                              title={`${r.label} (${formatClockMinutes(band.startMin, timeFormat)}–${formatClockMinutes(band.endMin, timeFormat)})`}
                            >
                              <span>{r.label}</span>
                              <small className="muted">
                                {formatClockMinutes(band.startMin, timeFormat)}–{formatClockMinutes(band.endMin, timeFormat)}
                              </small>
                            </div>
                          );
                        })}

                      {hours.map((h, idx) => (
                        <button
                          key={h}
                          type="button"
                          className="timetable-slot-btn"
                          style={{ top: idx * HOUR_PX }}
                          aria-label={`Schedule session on ${d} at ${formatClockMinutes(h, timeFormat)}`}
                          onClick={(e) =>
                            openNewSessionDrawer(`${d}T${fmtClock24(h)}`, `${d}T${fmtClock24(Math.min(1439, h + 60))}`, e.currentTarget)
                          }
                        />
                      ))}

                      {showNowLine && (
                        <div
                          className="timetable-now-line"
                          style={{ top: `${minToPx(clock.minutesSinceMidnight)}px` }}
                          aria-hidden="true"
                        />
                      )}

                      {daySlots.map((sl: any) => {
                        const cs = Math.max(firstHour, sl.startMin);
                        const ce = Math.min(lastHour, sl.endMin);
                        const topPx = minToPx(cs);
                        const heightPx = Math.max(26, minToPx(ce) - topPx - 2);
                        const durMins = sl.endMin - sl.startMin;
                        const isShort = durMins <= 40;
                        const isExtended = durMins >= 90;
                        const startLabel = formatClockMinutes(sl.startMin, timeFormat);
                        const endLabel = formatClockMinutes(sl.endMin, timeFormat);
                        const style = {
                          top: `${topPx}px`,
                          height: `${heightPx}px`,
                          '--left': `${((100 * sl.col) / sl.colCount).toFixed(4)}%`,
                          '--lane': `${(100 / sl.colCount).toFixed(4)}%`
                        } as any;
                        return (
                          <Tooltip
                            key={sl.id}
                            content={
                              <div>
                                <strong>{sl.title}</strong>
                                <div>
                                  {sl.moduleCode ? `${sl.moduleCode} · ` : ''}
                                  {startLabel}–{endLabel} ({durMins} min)
                                </div>
                                <div>
                                  {sl.state}
                                  {sl.locked ? ' · Locked' : ''}
                                </div>
                              </div>
                            }
                          >
                            <a
                              href={`#calendar-session-${encodeURIComponent(sl.id)}`}
                              className={`timetable-event${isShort ? ' is-short' : ''}${isExtended ? ' is-extended' : ''}`}
                              data-state={sl.state}
                              data-selected={drawerOpen && selectedSessionId === sl.id ? 'true' : undefined}
                              style={style}
                              onClick={(e) => {
                                e.preventDefault();
                                openSessionInspector(sl.id, e.currentTarget);
                              }}
                            >
                              <div className="timetable-event-title">
                                {sl.locked && <Lock size={11} aria-hidden="true" />}
                                {sl.state === 'COMPLETED' && <CheckCircle2 size={11} aria-hidden="true" />}
                                {sl.state === 'MISSED' && <AlertTriangle size={11} aria-hidden="true" />}
                                <span>{sl.title}</span>
                              </div>
                              <div className="timetable-event-meta">
                                {isShort ? (
                                  <span className="mono">{startLabel}</span>
                                ) : (
                                  <>
                                    <span className="mono">{startLabel}–{endLabel}</span>
                                    {sl.moduleCode && <span>· {sl.moduleCode}</span>}
                                  </>
                                )}
                              </div>
                            </a>
                          </Tooltip>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Planner Studio Tabs */}
      <section className="panel">
        <div className="tabs-list" role="tablist" aria-label="Planner studio sections">
          {(
            [
              ['capacity', 'Capacity & Free Time'],
              ['rules', `Availability & Commitments (${availability.length + commitments.length})`],
              ['plan', 'Smart Plan Generator'],
              ['agenda', `Study Agenda (${sessions.length})`]
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              className="tab-trigger"
              aria-selected={activeTab === id}
              data-state={activeTab === id ? 'active' : 'inactive'}
              onClick={() => setActiveTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'capacity' && (
          <div style={{ display: 'grid', gap: 16 }}>
            {capacity.status !== 'READY' ? (
              <div className="notice-banner" data-tone="warning">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>Capacity unresolved: {capacity.reason}. No remaining capacity estimate is shown.</span>
              </div>
            ) : (
              <>
                <CapacityBar
                  availabilityMs={capacity.availabilityMs}
                  commitmentMs={capacity.commitmentMs}
                  occupiedMs={capacity.occupiedMs}
                  remainingMs={capacity.remainingMs}
                />
                <div className="kpi-strip" style={{ marginBottom: 0 }}>
                  {[
                    ['Availability', capacity.availabilityMs],
                    ['Commitments', capacity.commitmentMs],
                    ['Capacity after commitments', capacity.capacityMs],
                    ['Remaining space', capacity.remainingMs]
                  ].map(([lbl, ms]: any) => (
                    <div key={lbl} className="panel-subtle">
                      <span className="kpi-label">{lbl}</span>
                      <strong className="kpi-value">{Math.round(ms / 60000)} min</strong>
                    </div>
                  ))}
                </div>
                {capacity.conflicts.length > 0 && (
                  <div className="notice-banner" data-tone="warning">
                    <AlertTriangle size={18} aria-hidden="true" />
                    <span>
                      {capacity.conflicts.length} planned session(s) need capacity review. Confirmed records have not been moved.
                    </span>
                  </div>
                )}
              </>
            )}

            <div className="panel-subtle">
              <h3 style={{ marginBottom: 10 }}>Jump to date or custom period</h3>
              <div className="form-grid">
                <form method="get" action="/" className="v2-form">
                  <input type="hidden" name="calendar" value="1" />
                  <SelectField
                    label="View"
                    name="view"
                    options={[
                      { id: 'day', label: 'Day' },
                      { id: 'week', label: 'Week' }
                    ]}
                    defaultValue={view.mode === 'period' ? 'day' : view.mode}
                  />
                  <Field label="Start date" name="date" type="date" defaultValue={view.date} required />
                  <div>
                    <button type="submit" className="btn btn-secondary btn-sm">Go to date</button>
                  </div>
                </form>

                <form method="get" action="/" className="v2-form">
                  <input type="hidden" name="calendar" value="1" />
                  <input type="hidden" name="view" value="period" />
                  <Field label="Period start" name="date" type="date" defaultValue={view.date} required />
                  <Field label="Period end (exclusive, up to 31 days)" name="until" type="date" defaultValue={view.end} required />
                  <div>
                    <button type="submit" className="btn btn-secondary btn-sm">Show period</button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'rules' && (
          <div className="dashboard-grid">
            <div className="panel-subtle" style={{ display: 'grid', gap: 14 }}>
              <h3>Availability rules</h3>
              {availability.length === 0 ? (
                <p className="muted">No explicit availability rules yet.</p>
              ) : (
                <ul className="clean-list">
                  {availability.map((r: any) => (
                    <li key={r.ruleId} className="panel" style={{ padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <strong>{r.recurrence.kind} availability</strong>
                        <StatusBadge state={r.active ? 'VALID' : 'REJECTED'} label={r.active ? 'Active' : 'Inactive'} />
                      </div>
                      <p className="muted" style={{ fontSize: '0.83rem' }}>{r.description}</p>
                    </li>
                  ))}
                </ul>
              )}
              <details>
                <summary style={{ cursor: 'pointer', fontWeight: 640, color: 'var(--royal)' }}>Add weekly availability</summary>
                <div style={{ marginTop: 10 }}>
                  <SignedForm ticket={state.tickets.addAvailabilityWeekly} submitLabel="Add weekly availability">
                    <Field label="Weekdays (1=Mon..7=Sun)" name="weekdays" defaultValue="1,2,3,4,5" required />
                    <div className="form-grid">
                      <Field label="Local start (HH:MM)" name="startLocal" defaultValue="09:00" required />
                      <Field label="Local end (HH:MM)" name="endLocal" defaultValue="17:00" required />
                    </div>
                    <div className="form-grid">
                      <Field label="First date" name="fromDate" type="date" defaultValue={view.date} required />
                      <Field label="Last date (optional)" name="untilDate" type="date" />
                    </div>
                    <Field label="Excluded dates (comma separated)" name="excludedDates" />
                    <CheckField label="Active" name="active" defaultChecked />
                  </SignedForm>
                </div>
              </details>
            </div>

            <div className="panel-subtle" style={{ display: 'grid', gap: 14 }}>
              <h3>Fixed commitments</h3>
              {commitments.length === 0 ? (
                <p className="muted">No fixed commitments in this workspace.</p>
              ) : (
                <ul className="clean-list">
                  {commitments.map((r: any) => (
                    <li key={r.commitmentId} className="panel" style={{ padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <strong>{r.label}</strong>
                        <StatusBadge state={r.active ? 'VALID' : 'REJECTED'} label={r.active ? 'Active' : 'Inactive'} />
                      </div>
                      <p className="muted" style={{ fontSize: '0.83rem' }}>{r.description}</p>
                    </li>
                  ))}
                </ul>
              )}
              <details>
                <summary style={{ cursor: 'pointer', fontWeight: 640, color: 'var(--royal)' }}>Add weekly commitment</summary>
                <div style={{ marginTop: 10 }}>
                  <SignedForm ticket={state.tickets.addCommitmentWeekly} submitLabel="Add weekly commitment">
                    <Field label="Commitment name" name="label" required />
                    <Field label="Weekdays (1=Mon..7=Sun)" name="weekdays" defaultValue="1,3,5" required />
                    <div className="form-grid">
                      <Field label="Local start (HH:MM)" name="startLocal" defaultValue="10:00" required />
                      <Field label="Local end (HH:MM)" name="endLocal" defaultValue="11:00" required />
                    </div>
                    <div className="form-grid">
                      <Field label="First date" name="fromDate" type="date" defaultValue={view.date} required />
                      <Field label="Last date (optional)" name="untilDate" type="date" />
                    </div>
                    <Field label="Excluded dates (comma separated)" name="excludedDates" />
                    <CheckField label="Active" name="active" defaultChecked />
                  </SignedForm>
                </div>
              </details>
            </div>
          </div>
        )}

        {activeTab === 'plan' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <p className="muted" style={{ fontSize: '0.87rem' }}>
              Official dates and personal targets remain separate. Generate a conservative plan preview across your eligible tasks and explicit availability; confirmed and locked sessions remain protected until you accept.
            </p>
            <SignedForm ticket={state.tickets.previewPlan} submitLabel="Preview plan">
              <SelectField
                label="Planning reason"
                name="reason"
                options={[
                  { id: 'INITIAL', label: 'Initial plan' },
                  { id: 'CHANGED_AVAILABILITY', label: 'Changed availability' },
                  { id: 'CHANGED_ESTIMATE', label: 'Changed estimate' },
                  { id: 'ACADEMIC_CHANGE', label: 'Confirmed academic change' }
                ]}
                defaultValue="INITIAL"
              />
              <details>
                <summary style={{ cursor: 'pointer', fontWeight: 620, color: 'var(--royal)' }}>
                  Optional planning preferences
                </summary>
                <div className="form-grid" style={{ marginTop: 10 }}>
                  <Field label="Buffer minutes (0–120)" name="bufferMinutes" type="number" min={0} max={120} />
                  <Field
                    label="Preferred windows (YYYY-MM-DDTHH:MM/YYYY-MM-DDTHH:MM)"
                    name="preferredWindows"
                  />
                </div>
              </details>
            </SignedForm>
          </div>
        )}

        {activeTab === 'agenda' && (
          <div>
            {sessions.length === 0 ? (
              <div className="empty-state">No study sessions in this range.</div>
            ) : (
              <ul className="clean-list">
                {sessions.map((s: any) => (
                  <li key={s.id} className="row-card">
                    <div style={{ minWidth: 0 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: 0, fontWeight: 700, fontSize: '0.96rem', minHeight: 'auto' }}
                        onClick={(e) => openSessionInspector(s.id, e.currentTarget)}
                      >
                        {s.title}
                      </button>
                      <small className="muted" style={{ display: 'block' }}>
                        <span className="mono">
                          {s.startLocal.slice(0, 10)} {formatClockMinutes(minsFromIso(s.startLocal), timeFormat)} → {formatClockMinutes(minsFromIso(s.endLocal), timeFormat)}
                        </span>{' '}
                        · {s.moduleLabel}
                      </small>
                    </div>
                    <StatusBadge state={s.state} locked={s.locked} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Keep #calendar-placement mounted in the page when drawer is closed (preserves contract & no-JS anchor) */}
      {!drawerOpen && (
        <section id="calendar-placement" className="panel" tabIndex={-1}>
          <div className="panel-head">
            <div className="panel-head-title">
              <Clock aria-hidden="true" />
              <h2>Manual placement</h2>
            </div>
          </div>
          {placementFormMarkup}
        </section>
      )}

      {/* Slide-over Dialog for Session Creation / Inspection */}
      <dialog
        ref={dialogRef}
        id="session-dialog"
        className="session-drawer"
        aria-labelledby="session-dialog-title"
        onClose={closeDrawer}
      >
        <div className="dialog-header">
          <h2 id="session-dialog-title">Study session</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close session details"
            onClick={closeDrawer}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="dialog-body">
          {drawerOpen && drawerMode === 'create' && (
            <div id="calendar-placement">{placementFormMarkup}</div>
          )}

          {drawerOpen && drawerMode === 'inspect' && selectedSession && (
            <div style={{ display: 'grid', gap: 14 }}>
              <div>
                <h3>{selectedSession.title}</h3>
                <p className="muted" style={{ fontSize: '0.86rem' }}>
                  {selectedSession.startLocal.slice(0, 10)}{' '}
                  {formatClockMinutes(minsFromIso(selectedSession.startLocal), timeFormat)} →{' '}
                  {formatClockMinutes(minsFromIso(selectedSession.endLocal), timeFormat)} ({clock.zoneLabel})
                </p>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <StatusBadge state={selectedSession.state} locked={selectedSession.locked} />
                  <span className="state-pill">{selectedSession.planId === null ? 'Manual' : 'Generated'}</span>
                </div>
              </div>

              {selectedSession.riskReasons.length > 0 && (
                <div className="notice-banner" data-tone="warning">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <span>Review required: {selectedSession.riskReasons.join(', ')}</span>
                </div>
              )}

              {selectedSession.state === 'PLANNED' ? (
                <div style={{ display: 'grid', gap: 12 }}>
                  <SignedForm
                    ticket={selectedSession.tickets.lock}
                    submitLabel={selectedSession.locked ? 'Unlock session' : 'Lock session'}
                    submitVariant="secondary"
                    submitSize="sm"
                  />
                  <SignedForm
                    ticket={selectedSession.tickets.complete}
                    submitLabel="Complete session"
                    submitSize="sm"
                  >
                    <Field label="Actual minutes (blank means unknown)" name="actualMinutes" type="number" min={0} />
                  </SignedForm>
                  <SignedForm
                    ticket={selectedSession.tickets.missed}
                    submitLabel="Mark missed"
                    submitVariant="secondary"
                    submitSize="sm"
                  >
                    <Field label="Actual minutes before marking missed (optional)" name="actualMinutes" type="number" min={0} />
                  </SignedForm>
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 12 }}>
                  {selectedSession.state === 'MISSED' && (
                    <SignedForm
                      ticket={selectedSession.tickets.replan}
                      submitLabel="Preview missed-session replan"
                    >
                      <details>
                        <summary style={{ cursor: 'pointer', fontSize: '0.85rem', color: 'var(--royal)' }}>
                          Optional planning preferences
                        </summary>
                        <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                          <Field label="Buffer minutes (0–120)" name="bufferMinutes" type="number" min={0} max={120} />
                          <Field label="Preferred windows" name="preferredWindows" />
                        </div>
                      </details>
                    </SignedForm>
                  )}
                  <SignedForm
                    ticket={selectedSession.tickets.reopen}
                    submitLabel="Reopen session"
                    submitVariant="secondary"
                  />
                </div>
              )}

              {selectedSession.history.length > 0 && (
                <details>
                  <summary style={{ cursor: 'pointer', fontWeight: 620 }}>
                    Recorded session history ({selectedSession.history.length})
                  </summary>
                  <ul className="clean-list" style={{ marginTop: 8 }}>
                    {selectedSession.history.map((e: any, idx: number) => (
                      <li key={idx} className="panel-subtle" style={{ padding: '8px 10px', fontSize: '0.84rem' }}>
                        {e.kind} · {e.actualMinutes === null ? 'Actual time unknown' : `${e.actualMinutes} minutes`}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}
