import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  Calendar as CalendarIcon,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  X
} from 'lucide-react';
import type { V2State } from '../types';
import { formatClockMinutes, useLiveClock, useTimePreferences } from '../lib/time';
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  COMMITMENT_CATEGORY_OPTIONS,
  LIFECYCLE_META,
  detectSlotConflicts,
  fmtClock24,
  hmToMins,
  minsFromIso,
  projectRuleForDay,
  type EventCategoryId,
  type LifecycleStatusId
} from '../lib/categories';
import {
  DENSITY_HOUR_PX,
  computeSmartBounds,
  layoutConcurrentEvents,
  type DensityId
} from '../lib/calendarLayout';
import { CheckField, Field, SelectField, SignedForm } from '../components/SignedForm';
import { ReminderForm } from '../components/ReminderForm';
import { StatusBadge } from '../components/StatusBadge';
import { Tooltip } from '../components/Tooltip';
import { CalendarMiniMonth } from '../components/CalendarMiniMonth';
import { CalendarDock, type DockTabId } from '../components/CalendarDock';

const SCALE_KEY = 'academiq.calScale';

function readInitialScale(): DensityId {
  try {
    const raw = localStorage.getItem(SCALE_KEY);
    if (raw === 'compact' || raw === 'comfortable' || raw === 'spacious') return raw;
  } catch {
    // ignore
  }
  return 'comfortable';
}

function defaultVisibilityMap(): Record<EventCategoryId, boolean> {
  return {
    LECTURE: true,
    TUTORIAL: true,
    STUDY: true,
    ASSIGNMENT: true,
    DEADLINE: true,
    EXAM: true,
    PERSONAL: true,
    AI_PROPOSED: true,
    OTHER: true
  };
}

function snap15(mins: number): number {
  return Math.max(0, Math.min(1440, Math.round(mins / 15) * 15));
}

type InspectorState =
  | { kind: 'create'; start: string; end: string }
  | { kind: 'session'; sessionId: string }
  | { kind: 'commitment'; commitmentId: string }
  | { kind: 'proposal'; proposalId: string; sessionId: string }
  | { kind: 'exam'; assessmentId: string };

interface DragInteraction {
  mode: 'move' | 'resize';
  session: any;
  originDay: string;
  originStartMin: number;
  originEndMin: number;
  currentDay: string;
  currentStartMin: number;
  currentEndMin: number;
  startClientX: number;
  startClientY: number;
  activated: boolean;
}

interface PendingMove {
  session: any;
  oldDay: string;
  oldStartMin: number;
  oldEndMin: number;
  newDay: string;
  newStartMin: number;
  newEndMin: number;
}

export function CalendarView({ state }: { state: V2State }) {
  const {
    view,
    today,
    days = [],
    prevUrl,
    nextUrl,
    sessions = [],
    deadlines = [],
    availability = [],
    commitments = [],
    eligibleTasks = [],
    activeProposals = [],
    intelligence
  } = state.data;

  const [scale, setScale] = useState<DensityId>(() => readInitialScale());
  const [fullDay24h, setFullDay24h] = useState(false);
  const [miniMonthOpen, setMiniMonthOpen] = useState(false);
  const [dockTab, setDockTab] = useState<DockTabId | null>(null);
  const [visibleCategories, setVisibleCategories] = useState<Record<EventCategoryId, boolean>>(defaultVisibilityMap);
  const [showAvailability, setShowAvailability] = useState(true);
  const [showProposedOverlay, setShowProposedOverlay] = useState(true);
  const [inspector, setInspector] = useState<InspectorState | null>(null);
  const [drag, setDrag] = useState<DragInteraction | null>(null);
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);

  const { timeFormat } = useTimePreferences(view.zone);
  const clock = useLiveClock(view.zone, timeFormat);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const colRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragRef = useRef<DragInteraction | null>(null);
  dragRef.current = drag;

  const hourPx = DENSITY_HOUR_PX[scale];
  const drawerOpen = inspector !== null;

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
    dialogRef.current?.close();
    setInspector(null);
    openerRef.current?.focus();
  };

  const openCreateDrawer = (start = '', end = '', triggerEl?: HTMLElement | null) => {
    openerRef.current = triggerEl ?? (document.activeElement as HTMLElement | null);
    setInspector({ kind: 'create', start, end });
  };

  const openSessionDrawer = (sessionId: string, triggerEl?: HTMLElement | null) => {
    openerRef.current = triggerEl ?? (document.activeElement as HTMLElement | null);
    setInspector({ kind: 'session', sessionId });
  };

  const openCommitmentDrawer = (commitmentId: string, triggerEl?: HTMLElement | null) => {
    openerRef.current = triggerEl ?? (document.activeElement as HTMLElement | null);
    setInspector({ kind: 'commitment', commitmentId });
  };

  const openProposalDrawer = (proposalId: string, sessionId: string, triggerEl?: HTMLElement | null) => {
    openerRef.current = triggerEl ?? (document.activeElement as HTMLElement | null);
    setInspector({ kind: 'proposal', proposalId, sessionId });
  };

  const openExamDrawer = (assessmentId: string, triggerEl?: HTMLElement | null) => {
    openerRef.current = triggerEl ?? (document.activeElement as HTMLElement | null);
    setInspector({ kind: 'exam', assessmentId });
  };

  const handleScaleChange = (next: DensityId) => {
    setScale(next);
    try {
      localStorage.setItem(SCALE_KEY, next);
    } catch {
      // ignore
    }
  };

  const { firstHour, lastHour, hours, rangeMins } = useMemo(() => {
    const b = computeSmartBounds({
      fullDay24h,
      days,
      sessions,
      commitments,
      deadlines,
      activeProposals,
      showProposedOverlay
    });
    const rMins = Math.max(60, b.lastHour - b.firstHour);
    const hrs = Array.from({ length: rMins / 60 }, (_, i) => b.firstHour + i * 60);
    return { firstHour: b.firstHour, lastHour: b.lastHour, hours: hrs, rangeMins: rMins };
  }, [fullDay24h, days, sessions, commitments, deadlines, activeProposals, showProposedOverlay]);

  const hasAnyDeadlines =
    visibleCategories.DEADLINE !== false &&
    days.some((d: string) => deadlines.some((dl: any) => dl.date === d && dl.category !== 'EXAM'));

  const headHeight = hasAnyDeadlines ? 72 : 46;
  const gutterPx = view.mode === 'day' ? 58 : 54;

  const pct = (m: number) => `${(((m - firstHour) / rangeMins) * 100).toFixed(4)}%`;
  const minToPx = (m: number) => ((m - firstHour) / 60) * hourPx;

  // Scroll smoothly into morning workday when 24h turns on
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    if (fullDay24h && firstHour === 0) {
      el.scrollTop = Math.max(0, minToPx(450));
    }
  }, [fullDay24h]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (e.defaultPrevented || e.isComposing || drawerOpen || document.querySelector('dialog:modal')) return;
      if (target?.matches('input, select, textarea') || target?.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if (k === 'Escape') {
        if (miniMonthOpen) setMiniMonthOpen(false);
        else if (pendingMove) setPendingMove(null);
        else if (dockTab) setDockTab(null);
        return;
      }
      if (k === 'n' || k === 'N') {
        e.preventDefault();
        openCreateDrawer(`${view.date}T09:00`, `${view.date}T10:00`, document.querySelector<HTMLElement>('[data-session-inspector]'));
      } else if (k === 'i' || k === 'I') {
        e.preventDefault();
        setDockTab((prev) => (prev ? null : 'intelligence'));
      } else if (k === 't' || k === 'T') {
        window.location.href = '/?calendar=1&view=week';
      } else if (k === '1') {
        window.location.href = `/?calendar=1&view=day&date=${encodeURIComponent(view.date)}`;
      } else if (k === '2') {
        window.location.href = `/?calendar=1&view=week&date=${encodeURIComponent(view.date)}`;
      } else if (k === '3') {
        const until = new Date(Date.parse(view.date + 'T00:00:00Z') + 14 * 86400000).toISOString().slice(0, 10);
        window.location.href = `/?calendar=1&view=period&date=${encodeURIComponent(view.date)}&until=${encodeURIComponent(until)}`;
      } else if (k === '[') {
        window.location.href = prevUrl;
      } else if (k === ']') {
        window.location.href = nextUrl;
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, miniMonthOpen, pendingMove, dockTab, view.date, prevUrl, nextUrl]);

  // Global Pointer Drag / Resize tracking for sessions
  useEffect(() => {
    if (!drag) return;
    const onMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dx = e.clientX - cur.startClientX;
      const dy = e.clientY - cur.startClientY;
      const activated = cur.activated || Math.hypot(dx, dy) > 5;
      if (!activated) return;

      const deltaMins = snap15((dy / hourPx) * 60);
      if (cur.mode === 'resize') {
        const nextEnd = Math.min(1440, Math.max(cur.originStartMin + 15, cur.originEndMin + deltaMins));
        setDrag((prev) => (prev ? { ...prev, activated: true, currentEndMin: nextEnd } : null));
      } else {
        let targetDay = cur.currentDay;
        for (const d of days) {
          const el = colRefs.current[d];
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          if (e.clientX >= rect.left && e.clientX <= rect.right) {
            targetDay = d;
            break;
          }
        }
        const dur = cur.originEndMin - cur.originStartMin;
        const maxStart = Math.max(0, 1440 - dur);
        const nextStart = Math.min(maxStart, Math.max(0, cur.originStartMin + deltaMins));
        const nextEnd = nextStart + dur;
        setDrag((prev) =>
          prev
            ? {
                ...prev,
                activated: true,
                currentDay: targetDay,
                currentStartMin: nextStart,
                currentEndMin: nextEnd
              }
            : null
        );
      }
    };
    const onUp = () => {
      const cur = dragRef.current;
      setDrag(null);
      if (!cur) return;
      if (!cur.activated) {
        openSessionDrawer(cur.session.id);
        return;
      }
      const changed =
        cur.currentDay !== cur.originDay ||
        cur.currentStartMin !== cur.originStartMin ||
        cur.currentEndMin !== cur.originEndMin;
      if (changed) {
        setPendingMove({
          session: cur.session,
          oldDay: cur.originDay,
          oldStartMin: cur.originStartMin,
          oldEndMin: cur.originEndMin,
          newDay: cur.currentDay,
          newStartMin: cur.currentStartMin,
          newEndMin: cur.currentEndMin
        });
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [Boolean(drag), hourPx, days]);

  const activeMoveSpec = drag?.activated
    ? {
        session: drag.session,
        day: drag.currentDay,
        startMin: drag.currentStartMin,
        endMin: drag.currentEndMin
      }
    : pendingMove
      ? {
          session: pendingMove.session,
          day: pendingMove.newDay,
          startMin: pendingMove.newStartMin,
          endMin: pendingMove.newEndMin
        }
      : null;

  const moveConflicts = useMemo(() => {
    if (!activeMoveSpec) return null;
    return detectSlotConflicts({
      day: activeMoveSpec.day,
      startMin: activeMoveSpec.startMin,
      endMin: activeMoveSpec.endMin,
      excludeSessionId: activeMoveSpec.session.id,
      commitments,
      availability,
      sessions,
      cutoffLocal: activeMoveSpec.session.taskMeta?.cutoffLocal ?? null
    });
  }, [activeMoveSpec, commitments, availability, sessions]);

  const categoryCounts = useMemo(() => {
    const counts: Record<EventCategoryId, number> = {
      LECTURE: 0,
      TUTORIAL: 0,
      STUDY: 0,
      ASSIGNMENT: 0,
      DEADLINE: 0,
      EXAM: 0,
      PERSONAL: 0,
      AI_PROPOSED: 0,
      OTHER: 0
    };
    for (const s of sessions) {
      const cat = (s.category ?? 'STUDY') as EventCategoryId;
      counts[cat] = (counts[cat] ?? 0) + 1;
    }
    for (const c of commitments) {
      if (!c.active) continue;
      for (const d of days) {
        if (projectRuleForDay(c, d, 0, 1440)) {
          const cat = (c.category ?? 'OTHER') as EventCategoryId;
          counts[cat] = (counts[cat] ?? 0) + 1;
        }
      }
    }
    for (const dl of deadlines) {
      if (dl.date && dl.date >= view.date && dl.date < view.end) {
        const cat = (dl.category ?? 'DEADLINE') as EventCategoryId;
        counts[cat] = (counts[cat] ?? 0) + 1;
      }
    }
    if (activeProposals.length > 0) {
      counts.AI_PROPOSED += (activeProposals[0].proposedSessions ?? []).length;
    }
    return counts;
  }, [sessions, commitments, days, deadlines, view.date, view.end, activeProposals]);

  const toggleCategory = (cat: EventCategoryId) => {
    setVisibleCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const dayFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });
  const colDayFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric'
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

  const missedCount = intelligence?.missedImpact?.count ?? 0;
  const conflictsCount = intelligence?.conflicts?.length ?? 0;
  const proposalCount = activeProposals.length;
  const intelBadgeCount = missedCount + conflictsCount + proposalCount;

  const taskOptions = [
    { id: '', label: 'Independent session' },
    ...eligibleTasks.map((t: any) => ({ id: t.id, label: `${t.title} (${t.remainingMinutes} min remaining)` }))
  ];

  const placementFormMarkup = (defaultStart = '', defaultEnd = '') => (
    <SignedForm
      ticket={state.tickets.placeSession}
      submitLabel="Place session"
      key={`place-${defaultStart}-${defaultEnd}`}
    >
      <SelectField label="Task association" name="taskId" options={taskOptions} defaultValue="" />
      <div className="form-grid">
        <Field
          label={`Start (local, ${view.zone})`}
          name="start"
          type="datetime-local"
          defaultValue={defaultStart}
          required
        />
        <Field
          label={`End (local, ${view.zone})`}
          name="end"
          type="datetime-local"
          defaultValue={defaultEnd}
          required
        />
      </div>
      <CheckField label="Lock placement" name="locked" />
    </SignedForm>
  );

  const inspectedSession =
    inspector?.kind === 'session' ? sessions.find((s: any) => s.id === inspector.sessionId) ?? null : null;
  const inspectedCommitment =
    inspector?.kind === 'commitment'
      ? commitments.find((c: any) => c.commitmentId === inspector.commitmentId) ?? null
      : null;
  const inspectedProposalObj =
    inspector?.kind === 'proposal' ? activeProposals.find((p: any) => p.id === inspector.proposalId) ?? null : null;
  const inspectedProposalSession =
    inspector?.kind === 'proposal' && inspectedProposalObj
      ? inspectedProposalObj.proposedSessions.find((ps: any) => ps.id === inspector.sessionId) ?? null
      : null;
  const inspectedExam =
    inspector?.kind === 'exam'
      ? deadlines.find((dl: any) => dl.assessmentId === inspector.assessmentId) ?? null
      : null;

  const hoursLabel = fullDay24h ? '24h' : `${fmtClock24(firstHour).slice(0, 2)}–${fmtClock24(lastHour).slice(0, 2)}`;

  const triggerInspectItem = (sl: any, triggerEl: HTMLElement | null) => {
    if (sl.itemKind === 'commitment') openCommitmentDrawer(sl.commitmentId, triggerEl);
    else if (sl.itemKind === 'proposal') openProposalDrawer(sl.proposalId, sl.id, triggerEl);
    else if (sl.itemKind === 'exam') openExamDrawer(sl.assessmentId, triggerEl);
    else openSessionDrawer(sl.id, triggerEl);
  };

  return (
    <div className="calendar-workspace">
      {/* Clean Single-Row Command Toolbar */}
      <div className="calendar-toolbar">
        <div className="calendar-toolbar-group">
          <nav className="segmented-control" aria-label="Calendar views">
            {(['day', 'week', 'period'] as const).map((m) => {
              const periodUntil =
                view.mode === 'period'
                  ? view.end
                  : new Date(Date.parse(view.date + 'T00:00:00Z') + 14 * 86400000).toISOString().slice(0, 10);
              return (
                <a
                  key={m}
                  href={`/?calendar=1&view=${m}&date=${encodeURIComponent(view.date)}${m === 'period' ? `&until=${encodeURIComponent(periodUntil)}` : ''}`}
                  aria-current={view.mode === m ? 'page' : undefined}
                >
                  {m[0].toUpperCase() + m.slice(1)}
                </a>
              );
            })}
          </nav>

          <nav aria-label="Calendar range" style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
            <Tooltip content="Previous range ([)">
              <a className="btn btn-secondary btn-sm" href={prevUrl} aria-label="Previous range">
                <ChevronLeft size={14} aria-hidden="true" />
              </a>
            </Tooltip>
            <a className="btn btn-secondary btn-sm" href={`/?calendar=1&view=${view.mode === 'period' ? 'week' : view.mode}`}>
              Today
            </a>
            <Tooltip content="Next range (])">
              <a className="btn btn-secondary btn-sm" href={nextUrl} aria-label="Next range">
                <ChevronRight size={14} aria-hidden="true" />
              </a>
            </Tooltip>
          </nav>

          <div className="calendar-range-trigger">
            <button
              type="button"
              className="calendar-range-btn"
              aria-expanded={miniMonthOpen}
              onClick={() => setMiniMonthOpen((prev) => !prev)}
            >
              <CalendarIcon size={14} aria-hidden="true" style={{ color: 'var(--royal)' }} />
              <span>{rangeLabel}</span>
              <ChevronDown size={13} aria-hidden="true" className="muted" />
            </button>
            <CalendarMiniMonth
              open={miniMonthOpen}
              onClose={() => setMiniMonthOpen(false)}
              view={view}
              today={today}
              sessions={sessions}
              deadlines={deadlines}
            />
          </div>
        </div>

        <div className="calendar-toolbar-group">
          {view.mode !== 'period' && (
            <>
              <div className="segmented-control" role="group" aria-label="Time-grid scale">
                {(['compact', 'comfortable', 'spacious'] as DensityId[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={scale === d}
                    onClick={() => handleScaleChange(d)}
                  >
                    {d === 'compact' ? 'Compact' : d === 'comfortable' ? 'Comfortable' : 'Spacious'}
                  </button>
                ))}
              </div>

              <Tooltip content={fullDay24h ? 'Show smart academic hours' : 'Expand to full 24-hour day'}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-pressed={fullDay24h}
                  onClick={() => setFullDay24h((prev) => !prev)}
                >
                  <Clock size={13} aria-hidden="true" />
                  <span>{hoursLabel}</span>
                </button>
              </Tooltip>
            </>
          )}

          <button
            type="button"
            className={`btn btn-sm${dockTab ? '' : ' btn-secondary'}`}
            aria-pressed={dockTab !== null}
            onClick={() => setDockTab((prev) => (prev ? null : 'intelligence'))}
          >
            <BrainCircuit size={13} aria-hidden="true" />
            <span>Intelligence{intelBadgeCount > 0 ? ` (${intelBadgeCount})` : ''}</span>
          </button>

          <a
            href="#calendar-placement"
            className="action-link btn-sm"
            data-session-inspector="true"
            onClick={(e) => {
              e.preventDefault();
              openCreateDrawer(`${view.date}T09:00`, `${view.date}T10:00`, e.currentTarget);
            }}
          >
            <Plus size={14} aria-hidden="true" />
            <span>New session</span>
          </a>
        </div>
      </div>

      {/* Main Calendar Stage (100% Width Grid + Non-Crushing Contextual Overlay Drawer) */}
      <div className="calendar-stage">
        <section className="panel calendar-canvas-panel" aria-label="Calendar grid">
          <div className="calendar-legend-strip" aria-label="Category filters and legend">
            {CATEGORY_ORDER.map((catId) => {
              const meta = CATEGORY_META[catId];
              const Icon = meta.icon;
              const pressed = visibleCategories[catId] !== false;
              const count = categoryCounts[catId] ?? 0;
              return (
                <button
                  key={catId}
                  type="button"
                  className="cat-filter-chip"
                  data-category={catId}
                  aria-pressed={pressed}
                  title={meta.description}
                  onClick={() => toggleCategory(catId)}
                >
                  <Icon size={12} aria-hidden="true" />
                  <span>{meta.shortLabel}</span>
                  {count > 0 && <span className="mono" style={{ opacity: 0.78 }}>{count}</span>}
                </button>
              );
            })}
            {activeProposals.length > 0 && (
              <label className="layer-chip" style={{ marginLeft: 'auto', flex: 'none' }}>
                <input
                  type="checkbox"
                  checked={showProposedOverlay}
                  onChange={(e) => setShowProposedOverlay(e.target.checked)}
                />
                <Eye size={12} aria-hidden="true" />
                <span>Proposed overlay</span>
              </label>
            )}
          </div>

          {view.mode === 'period' ? (
            <div className="timetable-wrap" ref={wrapRef} style={{ padding: 12 }}>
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
                  const daySessions = sessions.filter(
                    (s: any) =>
                      s.startLocal.slice(0, 10) <= d &&
                      s.endLocal.slice(0, 10) >= d &&
                      visibleCategories[(s.category ?? 'STUDY') as EventCategoryId] !== false
                  );
                  const dayCommitments = commitments.filter((c: any) => {
                    const cat = (c.category ?? 'OTHER') as EventCategoryId;
                    if (visibleCategories[cat] === false) return false;
                    return Boolean(projectRuleForDay(c, d, 0, 1440));
                  });
                  const dayDeadlines = deadlines.filter(
                    (dl: any) => dl.date === d && visibleCategories[(dl.category ?? 'DEADLINE') as EventCategoryId] !== false
                  );
                  const dayProposed =
                    showProposedOverlay && visibleCategories.AI_PROPOSED !== false && activeProposals.length > 0
                      ? (activeProposals[0].proposedSessions ?? [])
                          .filter((ps: any) => ps.startLocal.slice(0, 10) === d)
                          .map((ps: any) => ({ ...ps, proposalId: activeProposals[0].id }))
                      : [];

                  return (
                    <div key={d} className={`period-day-cell${d === today ? ' is-today' : ''}`}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                        <a
                          href={`/?calendar=1&view=day&date=${encodeURIComponent(d)}`}
                          style={{ fontWeight: 700, fontSize: '0.8rem', textDecoration: 'none' }}
                          aria-current={d === today ? 'date' : undefined}
                        >
                          {dayFmt.format(Date.parse(d + 'T00:00:00Z'))}
                        </a>
                        <span className="muted mono" style={{ fontSize: '0.7rem' }}>
                          {daySessions.length + dayCommitments.length + dayProposed.length}
                        </span>
                      </div>

                      {dayDeadlines.map((dl: any) => {
                        const cat = (dl.category ?? 'DEADLINE') as EventCategoryId;
                        const Icon = CATEGORY_META[cat].icon;
                        return (
                          <a key={dl.assessmentId} href={dl.url} className="timetable-deadline-chip" data-category={cat}>
                            <Icon size={11} aria-hidden="true" />
                            <span>{dl.title}</span>
                          </a>
                        );
                      })}

                      {dayCommitments.map((cm: any) => {
                        const cat = (cm.category ?? 'OTHER') as EventCategoryId;
                        const Icon = CATEGORY_META[cat].icon;
                        return (
                          <button
                            key={cm.commitmentId}
                            type="button"
                            className="period-session-chip"
                            data-category={cat}
                            style={{ borderColor: 'var(--cat-border)', background: 'var(--cat-bg)', color: 'var(--cat-ink)' }}
                            onClick={(e) => openCommitmentDrawer(cm.commitmentId, e.currentTarget)}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <Icon size={11} aria-hidden="true" />
                              <span>{cm.label}</span>
                            </span>
                          </button>
                        );
                      })}

                      {daySessions.map((s: any) => {
                        const cat = (s.category ?? 'STUDY') as EventCategoryId;
                        const Icon = CATEGORY_META[cat].icon;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            className="period-session-chip"
                            data-category={cat}
                            aria-haspopup="dialog"
                            aria-label={[s.title, formatClockMinutes(minsFromIso(s.startLocal), timeFormat), LIFECYCLE_META[s.lifecycleStatus as LifecycleStatusId]?.label ?? s.state].join(', ')}
                            style={{ borderColor: 'var(--cat-border)', background: 'var(--cat-bg)', color: 'var(--cat-ink)' }}
                            onClick={(e) => openSessionDrawer(s.id, e.currentTarget)}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <Icon size={11} aria-hidden="true" />
                              <span>{s.title}</span>
                            </span>
                            <small className="mono">{formatClockMinutes(minsFromIso(s.startLocal), timeFormat)}</small>
                          </button>
                        );
                      })}

                      {dayProposed.map((ps: any) => (
                        <button
                          key={ps.id}
                          type="button"
                          className="period-session-chip"
                          data-category="AI_PROPOSED"
                          style={{ borderColor: 'var(--cat-border)', borderStyle: 'dashed', background: 'var(--cat-bg)', color: 'var(--cat-ink)' }}
                          onClick={(e) => openProposalDrawer(ps.proposalId, ps.id, e.currentTarget)}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Sparkles size={11} aria-hidden="true" />
                            <span>{ps.title}</span>
                          </span>
                          <small className="mono">{formatClockMinutes(minsFromIso(ps.startLocal), timeFormat)}</small>
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="timetable-wrap" ref={wrapRef}>
              <div
                className={`timetable-grid${view.mode === 'day' ? ' is-day' : ''}`}
                style={{
                  gridTemplateColumns:
                    view.mode === 'day' ? `${gutterPx}px minmax(0, 1fr)` : `${gutterPx}px repeat(${days.length}, minmax(0, 1fr))`,
                  ['--hours' as any]: hours.length,
                  ['--hour-px' as any]: `${hourPx}px`
                }}
              >
                <div className="timetable-axis" aria-hidden="true">
                  <div className="timetable-axis-head" style={{ minHeight: headHeight }}>
                    <Tooltip content={clock.zoneLabel}>
                      <span className="muted mono" style={{ fontSize: '0.69rem', fontWeight: 700, textAlign: 'center', display: 'block' }}>
                        {clock.zoneLabel.match(/\(([^)]+)\)/)?.[1] ?? clock.zoneLabel}
                      </span>
                    </Tooltip>
                  </div>
                  <div>
                    {hours.map((h) => (
                      <div
                        key={h}
                        style={{ height: hourPx, padding: '3px 6px', fontSize: '0.73rem', color: 'var(--muted)' }}
                        className="mono"
                      >
                        {formatClockMinutes(h, timeFormat)}
                      </div>
                    ))}
                  </div>
                </div>

                {days.map((d: string) => {
                  const dayDeadlines =
                    visibleCategories.DEADLINE !== false
                      ? deadlines.filter((dl: any) => dl.date === d && dl.category !== 'EXAM')
                      : [];
                  const dayExamCards =
                    visibleCategories.EXAM !== false
                      ? deadlines.filter((dl: any) => dl.date === d && dl.category === 'EXAM')
                      : [];

                  const rawTimedItems: any[] = [];

                  for (const cm of commitments) {
                    if (!cm.active) continue;
                    const cat = (cm.category ?? 'OTHER') as EventCategoryId;
                    if (visibleCategories[cat] === false) continue;
                    const band = projectRuleForDay(cm, d, firstHour, lastHour);
                    if (!band) continue;
                    rawTimedItems.push({
                      itemKind: 'commitment',
                      id: `cm-${cm.commitmentId}-${d}`,
                      commitmentId: cm.commitmentId,
                      title: cm.label,
                      subtitle: CATEGORY_META[cat].shortLabel,
                      category: cat,
                      lifecycleStatus: 'LOCKED' as LifecycleStatusId,
                      startMin: band.startMin,
                      endMin: band.endMin,
                      locked: true,
                      editable: false,
                      raw: cm
                    });
                  }

                  for (const s of sessions) {
                    const cat = (s.category ?? 'STUDY') as EventCategoryId;
                    if (visibleCategories[cat] === false) continue;
                    const sd = s.startLocal.slice(0, 10);
                    const ed = s.endLocal.slice(0, 10);
                    if (d < sd || d > ed || (d === ed && d !== sd && minsFromIso(s.endLocal) === 0)) continue;
                    const sm = d === sd ? minsFromIso(s.startLocal) : 0;
                    const em = d === ed ? minsFromIso(s.endLocal) : 1440;
                    if (em <= sm) continue;
                    rawTimedItems.push({
                      itemKind: 'session',
                      ...s,
                      category: cat,
                      startMin: sm,
                      endMin: em
                    });
                  }

                  for (const ex of dayExamCards) {
                    if (ex.examStartLocal && ex.examEndLocal && ex.examStartLocal.slice(0, 10) === d) {
                      rawTimedItems.push({
                        itemKind: 'exam',
                        id: `exam-${ex.assessmentId}`,
                        assessmentId: ex.assessmentId,
                        title: ex.title,
                        moduleCode: ex.moduleCode,
                        category: 'EXAM' as EventCategoryId,
                        lifecycleStatus: 'LOCKED' as LifecycleStatusId,
                        startMin: minsFromIso(ex.examStartLocal),
                        endMin: minsFromIso(ex.examEndLocal),
                        locked: true,
                        editable: false,
                        raw: ex
                      });
                    }
                  }

                  if (showProposedOverlay && visibleCategories.AI_PROPOSED !== false && activeProposals.length > 0) {
                    const latestProp = activeProposals[0];
                    for (const ps of latestProp.proposedSessions ?? []) {
                      if (ps.startLocal.slice(0, 10) !== d) continue;
                      rawTimedItems.push({
                        itemKind: 'proposal',
                        ...ps,
                        proposalId: latestProp.id,
                        category: 'AI_PROPOSED' as EventCategoryId,
                        lifecycleStatus: 'AWAITING_APPROVAL' as LifecycleStatusId,
                        startMin: minsFromIso(ps.startLocal),
                        endMin: minsFromIso(ps.endLocal),
                        editable: false
                      });
                    }
                  }

                  const daySlots = layoutConcurrentEvents(rawTimedItems);

                  const showNowLine =
                    d === today &&
                    d === clock.isoDate &&
                    clock.minutesSinceMidnight >= firstHour &&
                    clock.minutesSinceMidnight <= lastHour;

                  const showDragGhostHere = drag?.activated && drag.currentDay === d;

                  return (
                    <div
                      key={d}
                      ref={(el) => {
                        colRefs.current[d] = el;
                      }}
                      className={`timetable-day-col${d === today ? ' is-today' : ''}`}
                    >
                      <div className="timetable-day-head" style={{ minHeight: headHeight }}>
                        <div className="timetable-day-head-row">
                          <a
                            href={`/?calendar=1&view=day&date=${encodeURIComponent(d)}`}
                            aria-current={d === today ? 'date' : undefined}
                            style={{ fontWeight: 700, fontSize: '0.84rem', textDecoration: 'none', whiteSpace: 'nowrap' }}
                          >
                            {(view.mode === 'day' ? dayFmt : colDayFmt).format(Date.parse(d + 'T00:00:00Z'))}
                          </a>
                          {d === today && (
                            <span className="state-pill" data-tone="royal" style={{ fontSize: '0.65rem', padding: '1px 6px', flex: 'none' }}>
                              Today
                            </span>
                          )}
                        </div>
                        {(dayDeadlines.length > 0 || dayExamCards.some((ex: any) => !ex.examStartLocal)) && (
                          <div className="timetable-deadlines-band">
                            {[...dayDeadlines, ...dayExamCards.filter((ex: any) => !ex.examStartLocal)].map((dl: any) => {
                              const dlCat = (dl.category ?? 'DEADLINE') as EventCategoryId;
                              const DlIcon = CATEGORY_META[dlCat].icon;
                              return (
                                <a key={dl.assessmentId} href={dl.url} className="timetable-deadline-chip" data-category={dlCat}>
                                  <DlIcon size={11} aria-hidden="true" />
                                  <span>
                                    {dl.title}
                                    {dl.localTime ? ` · ${formatClockMinutes(hmToMins(dl.localTime), timeFormat)}` : ''}
                                  </span>
                                </a>
                              );
                            })}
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

                        {hours.map((h, idx) => (
                          <button
                            key={h}
                            type="button"
                            className="timetable-slot-btn"
                            style={{ top: idx * hourPx }}
                            aria-label={`Schedule session on ${d} at ${formatClockMinutes(h, timeFormat)}`}
                            onClick={(e) =>
                              openCreateDrawer(`${d}T${fmtClock24(h)}`, `${d}T${fmtClock24(Math.min(1439, h + 60))}`, e.currentTarget)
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

                        {showDragGhostHere && drag && (
                          <div
                            className={`drag-ghost-card${moveConflicts?.hasCommitmentOverlap || moveConflicts?.outsideAvailability ? ' has-conflict' : ''}`}
                            style={{
                              top: `${minToPx(Math.max(firstHour, drag.currentStartMin)) + 1}px`,
                              height: `${Math.max(24, minToPx(Math.min(lastHour, drag.currentEndMin)) - minToPx(Math.max(firstHour, drag.currentStartMin)) - 3)}px`
                            }}
                          >
                            <span>{drag.session.title}</span>
                            <span className="mono" style={{ fontSize: '0.7rem' }}>
                              {formatClockMinutes(drag.currentStartMin, timeFormat)}–{formatClockMinutes(drag.currentEndMin, timeFormat)}
                              {moveConflicts?.warnings.length ? ` · ${moveConflicts.warnings[0]}` : ' · Clear slot'}
                            </span>
                          </div>
                        )}

                        {daySlots.map((sl: any) => {
                          const cs = Math.max(firstHour, sl.startMin);
                          const ce = Math.min(lastHour, sl.endMin);
                          if (ce <= cs) return null;
                          const rawTop = minToPx(cs);
                          const rawEnd = minToPx(ce);
                          const topPx = rawTop + 1;
                          const heightPx = Math.max(22, rawEnd - rawTop - 3);
                          const isShortCard = heightPx < 50;
                          const titleLines = Math.max(1, Math.min(4, Math.floor((heightPx - 36) / 15)));
                          const showContextLine = heightPx >= 106;
                          const startLabel = formatClockMinutes(sl.startMin, timeFormat);
                          const endLabel = formatClockMinutes(sl.endMin, timeFormat);
                          const catMeta = CATEGORY_META[sl.category as EventCategoryId] ?? CATEGORY_META.STUDY;
                          const CatIcon = catMeta.icon;
                          const lifecycleLabel = LIFECYCLE_META[sl.lifecycleStatus as LifecycleStatusId]?.label;
                          const statusIcons = (
                            <>
                              {sl.locked && sl.itemKind === 'session' && <Lock size={11} aria-hidden="true" />}
                              {sl.state === 'COMPLETED' && <CheckCircle2 size={11} aria-hidden="true" />}
                              {sl.state === 'MISSED' && <AlertTriangle size={11} aria-hidden="true" />}
                            </>
                          );
                          const isDraggingThis = drag?.activated && drag.session.id === sl.id;
                          const isSelected =
                            (inspector?.kind === 'session' && inspector.sessionId === sl.id) ||
                            (inspector?.kind === 'commitment' && inspector.commitmentId === sl.commitmentId) ||
                            (inspector?.kind === 'proposal' && inspector.sessionId === sl.id) ||
                            (inspector?.kind === 'exam' && inspector.assessmentId === sl.assessmentId);

                          const style = {
                            top: `${topPx}px`,
                            height: `${heightPx}px`,
                            '--left': `${((100 * sl.col) / sl.colCount).toFixed(4)}%`,
                            '--lane': `${(100 / sl.colCount).toFixed(4)}%`,
                            '--title-lines': titleLines
                          } as any;

                          const contextNote =
                            sl.linkedAssessment?.title ??
                            (sl.itemKind === 'proposal'
                              ? 'Awaiting confirmation'
                              : sl.itemKind === 'commitment' && sl.raw?.description
                                ? sl.raw.description
                                : null);

                          return (
                            <button
                              key={sl.id}
                              type="button"
                              className={`timetable-event${isShortCard ? ' is-short-card' : ''}${sl.editable ? ' is-draggable' : ''}${isDraggingThis ? ' is-dragging' : ''}`}
                              data-category={sl.category}
                              data-state={sl.state}
                              data-selected={isSelected ? 'true' : undefined}
                              aria-haspopup="dialog"
                              aria-label={[sl.title, d, startLabel + ' to ' + endLabel, lifecycleLabel, sl.moduleCode].filter(Boolean).join(', ')}
                              style={style}
                              onPointerDown={(e) => {
                                if (e.button !== 0 || !sl.editable) return;
                                e.stopPropagation();
                                setDrag({
                                  mode: 'move',
                                  session: sl,
                                  originDay: d,
                                  originStartMin: sl.startMin,
                                  originEndMin: sl.endMin,
                                  currentDay: d,
                                  currentStartMin: sl.startMin,
                                  currentEndMin: sl.endMin,
                                  startClientX: e.clientX,
                                  startClientY: e.clientY,
                                  activated: false
                                });
                              }}
                              onClick={(e) => {
                                // Editable pointer clicks are handled by the drag gesture.
                                // Native keyboard and assistive-technology clicks have detail 0.
                                if (sl.editable && e.detail !== 0) return;
                                triggerInspectItem(sl, e.currentTarget);
                              }}
                            >
                              {!isShortCard && (
                                <div className="event-card-head">
                                  <span className="event-card-cat">
                                    <CatIcon size={12} aria-hidden="true" />
                                    <span>{catMeta.shortLabel}</span>
                                  </span>
                                  <span className="event-card-status-icons">
                                    {statusIcons}
                                  </span>
                                </div>
                              )}

                              <div className="event-card-title">
                                {isShortCard && <CatIcon size={12} style={{ color: 'var(--cat-accent)', flex: 'none' }} aria-hidden="true" />}
                                <span>{sl.title}</span>
                                {isShortCard && statusIcons}
                              </div>

                              <div className="event-card-time">
                                {startLabel}–{endLabel}
                                {sl.moduleCode ? ` · ${sl.moduleCode}` : ''}
                                {sl.itemKind === 'proposal' ? ' · Proposed' : ''}
                              </div>

                              {!isShortCard && showContextLine && contextNote && (
                                <div className="event-card-context">{contextNote}</div>
                              )}

                              {sl.editable && (
                                <div
                                  className="event-resize-handle"
                                  aria-hidden="true"
                                  onPointerDown={(e) => {
                                    if (e.button !== 0) return;
                                    e.stopPropagation();
                                    setDrag({
                                      mode: 'resize',
                                      session: sl,
                                      originDay: d,
                                      originStartMin: sl.startMin,
                                      originEndMin: sl.endMin,
                                      currentDay: d,
                                      currentStartMin: sl.startMin,
                                      currentEndMin: sl.endMin,
                                      startClientX: e.clientX,
                                      startClientY: e.clientY,
                                      activated: false
                                    });
                                  }}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {pendingMove && (() => {
            const hasBlockingConflict = Boolean(
              moveConflicts &&
                (moveConflicts.hasCommitmentOverlap ||
                  moveConflicts.hasSessionOverlap ||
                  moveConflicts.outsideAvailability ||
                  moveConflicts.pastCutoff)
            );
            return (
              <div className="pending-move-bar" role="region" aria-label="Confirm schedule adjustment">
                <div style={{ display: 'grid', gap: 2 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.84rem' }}>Reschedule: {pendingMove.session.title}</strong>
                    <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--royal)' }}>
                      {pendingMove.newDay} {formatClockMinutes(pendingMove.newStartMin, timeFormat)}–{formatClockMinutes(pendingMove.newEndMin, timeFormat)}
                    </span>
                  </div>
                  {hasBlockingConflict && moveConflicts ? (
                    <small style={{ color: 'var(--danger)', fontSize: '0.75rem', fontWeight: 650 }}>
                      Blocked by scheduling rules: {moveConflicts.warnings.join(' · ')} — drag to an open slot or cancel.
                    </small>
                  ) : (
                    <small style={{ color: 'var(--success)', fontSize: '0.75rem', fontWeight: 600 }}>
                      Slot verified inside free availability with no detected overlaps.
                    </small>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <SignedForm
                    ticket={pendingMove.session.tickets.edit}
                    submitLabel="Confirm reschedule"
                    submitSize="sm"
                    submitDisabled={hasBlockingConflict}
                  >
                    <input type="hidden" name="taskId" value={pendingMove.session.taskId ?? ''} />
                    <input type="hidden" name="start" value={`${pendingMove.newDay}T${fmtClock24(pendingMove.newStartMin)}`} />
                    <input type="hidden" name="end" value={`${pendingMove.newDay}T${fmtClock24(pendingMove.newEndMin)}`} />
                  </SignedForm>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setPendingMove(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            );
          })()}
        </section>

        {dockTab && (
          <>
            <div
              className="calendar-dock-scrim"
              aria-hidden="true"
              onClick={() => setDockTab(null)}
            />
            <CalendarDock
              activeTab={dockTab}
              onTabChange={setDockTab}
              onClose={() => setDockTab(null)}
              data={state.data}
              tickets={state.tickets}
              visibleCategories={visibleCategories}
              onToggleCategory={toggleCategory}
              onResetCategories={() => setVisibleCategories(defaultVisibilityMap())}
              showAvailability={showAvailability}
              onToggleAvailability={setShowAvailability}
              showProposedOverlay={showProposedOverlay}
              onToggleProposedOverlay={setShowProposedOverlay}
              categoryCounts={categoryCounts}
              timeFormat={timeFormat}
              onInspectSession={openSessionDrawer}
              onInspectCommitment={openCommitmentDrawer}
              onInspectProposal={openProposalDrawer}
            />
          </>
        )}
      </div>

      {/* Preserve #calendar-placement anchor & form in DOM when dialog is closed (0px footprint + non-JS fallback) */}
      {!drawerOpen && (
        <section
          id="calendar-placement"
          tabIndex={-1}
          aria-hidden="true"
          inert
          style={{
            position: 'fixed',
            width: 1,
            height: 1,
            overflow: 'hidden',
            clipPath: 'inset(50%)',
            whiteSpace: 'nowrap'
          }}
        >
          <h2>Manual placement</h2>
          {placementFormMarkup('', '')}
        </section>
      )}

      {/* Accessible Event Detail & Intelligence Drawer */}
      <dialog
        ref={dialogRef}
        id="session-dialog"
        className="session-drawer"
        aria-labelledby="session-dialog-title"
        onCancel={(event) => {
          event.preventDefault();
          closeDrawer();
        }}
      >
        <div className="dialog-header">
          <h2 id="session-dialog-title">
            {inspector?.kind === 'create'
              ? 'Study session'
              : inspector?.kind === 'commitment'
                ? 'Commitment details'
                : inspector?.kind === 'proposal'
                  ? 'Proposed study session'
                  : inspector?.kind === 'exam'
                    ? 'Examination details'
                    : 'Study session'}
          </h2>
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
          {inspector?.kind === 'create' && (
            <div id="calendar-placement">
              {placementFormMarkup(inspector.start, inspector.end)}
            </div>
          )}

          {inspector?.kind === 'session' && inspectedSession && (() => {
            const cat = (inspectedSession.category ?? 'STUDY') as EventCategoryId;
            const catMeta = CATEGORY_META[cat];
            const CatIcon = catMeta.icon;
            return (
              <div style={{ display: 'grid', gap: 13 }}>
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 7 }}>
                    <span className="cat-filter-chip" data-category={cat} style={{ cursor: 'default' }}>
                      <CatIcon size={12} aria-hidden="true" />
                      <span>{catMeta.label}</span>
                    </span>
                    <StatusBadge state={inspectedSession.state} locked={inspectedSession.locked} />
                    <span
                      className="provenance-pill"
                      data-kind={inspectedSession.provenance === 'SOLVER_GENERATED' ? 'SOLVER_GENERATED' : 'USER_CONFIRMED'}
                    >
                      {inspectedSession.planId === null ? 'Manual confirmed' : 'Accepted plan'}
                    </span>
                  </div>
                  <h3>{inspectedSession.title}</h3>
                  <p className="muted" style={{ fontSize: '0.84rem', marginTop: 4 }}>
                    {inspectedSession.startLocal.slice(0, 10)}{' '}
                    {formatClockMinutes(minsFromIso(inspectedSession.startLocal), timeFormat)} →{' '}
                    {formatClockMinutes(minsFromIso(inspectedSession.endLocal), timeFormat)} ({clock.zoneLabel}) ·{' '}
                    {inspectedSession.moduleCode ? `${inspectedSession.moduleCode} · ` : ''}
                    {inspectedSession.moduleLabel}
                  </p>
                </div>

                <section className="dock-card">
                  <div className="dock-card-head">
                    <strong style={{ fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <ShieldCheck size={14} aria-hidden="true" style={{ color: 'var(--royal)' }} />
                      Why this session is scheduled
                    </strong>
                    <span className="provenance-pill" data-kind="DETERMINISTIC">Grounded</span>
                  </div>
                  <ul className="clean-list" style={{ gap: 6 }}>
                    {(inspectedSession.rationale ?? []).map((item: any, idx: number) => (
                      <li key={idx} className="panel" style={{ padding: '7px 9px', fontSize: '0.79rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <strong>{item.label}</strong>
                          <span className="provenance-pill" data-kind={item.kind}>{item.kind}</span>
                        </div>
                        <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.76rem' }}>{item.detail}</p>
                      </li>
                    ))}
                  </ul>
                  {inspectedSession.linkedAssessment && (
                    <a href={inspectedSession.linkedAssessment.url} className="btn btn-secondary btn-sm">
                      Open assessment: {inspectedSession.linkedAssessment.title}
                    </a>
                  )}
                </section>

                {inspectedSession.state === 'PLANNED' ? (
                  <div style={{ display: 'grid', gap: 10 }}>
                    <SignedForm
                      ticket={inspectedSession.tickets.lock}
                      submitLabel={inspectedSession.locked ? 'Unlock session' : 'Lock session'}
                      submitVariant="secondary"
                      submitSize="sm"
                    />
                    {inspectedSession.editable && (
                      <details className="dock-card">
                        <summary style={{ cursor: 'pointer', fontWeight: 680, fontSize: '0.83rem' }}>
                          Reschedule / edit manual placement
                        </summary>
                        <div style={{ marginTop: 8 }}>
                          <SignedForm ticket={inspectedSession.tickets.edit} submitLabel="Save manual session" submitSize="sm">
                            <SelectField
                              label="Task association"
                              name="taskId"
                              options={taskOptions}
                              defaultValue={inspectedSession.taskId ?? ''}
                            />
                            <div className="form-grid">
                              <Field
                                label={`Start (${view.zone})`}
                                name="start"
                                type="datetime-local"
                                defaultValue={inspectedSession.startLocal}
                                required
                              />
                              <Field
                                label={`End (${view.zone})`}
                                name="end"
                                type="datetime-local"
                                defaultValue={inspectedSession.endLocal}
                                required
                              />
                            </div>
                            <CheckField label="Lock placement" name="locked" defaultChecked={inspectedSession.locked} />
                          </SignedForm>
                        </div>
                      </details>
                    )}
                    <ReminderForm ticket={inspectedSession.tickets.reminder} />
                    <SignedForm
                      ticket={inspectedSession.tickets.complete}
                      submitLabel="Complete session"
                      submitSize="sm"
                    >
                      <Field label="Actual minutes (blank means unknown)" name="actualMinutes" type="number" min={0} />
                    </SignedForm>
                    <SignedForm
                      ticket={inspectedSession.tickets.missed}
                      submitLabel="Mark missed"
                      submitVariant="secondary"
                      submitSize="sm"
                    >
                      <Field label="Actual minutes before marking missed (optional)" name="actualMinutes" type="number" min={0} />
                    </SignedForm>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {inspectedSession.state === 'MISSED' && (
                      <SignedForm
                        ticket={inspectedSession.tickets.replan}
                        submitLabel="Preview missed-session replan"
                      >
                        <details>
                          <summary style={{ cursor: 'pointer', fontSize: '0.83rem', color: 'var(--link-ink)' }}>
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
                      ticket={inspectedSession.tickets.reopen}
                      submitLabel="Reopen session"
                      submitVariant="secondary"
                    />
                  </div>
                )}

                {inspectedSession.history.length > 0 && (
                  <details>
                    <summary style={{ cursor: 'pointer', fontWeight: 620, fontSize: '0.84rem' }}>
                      Recorded session history ({inspectedSession.history.length})
                    </summary>
                    <ul className="clean-list" style={{ marginTop: 8 }}>
                      {inspectedSession.history.map((e: any, idx: number) => (
                        <li key={idx} className="panel-subtle" style={{ padding: '7px 9px', fontSize: '0.8rem' }}>
                          {e.kind} · {e.actualMinutes === null ? 'Actual time unknown' : `${e.actualMinutes} minutes`}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            );
          })()}

          {inspector?.kind === 'commitment' && inspectedCommitment && (() => {
            const cat = (inspectedCommitment.category ?? 'OTHER') as EventCategoryId;
            const catMeta = CATEGORY_META[cat];
            const CatIcon = catMeta.icon;
            const rec = inspectedCommitment.recurrence;
            const kind = rec.kind;
            return (
              <div style={{ display: 'grid', gap: 13 }}>
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 7 }}>
                    <span className="cat-filter-chip" data-category={cat} style={{ cursor: 'default' }}>
                      <CatIcon size={12} aria-hidden="true" />
                      <span>{catMeta.label}</span>
                    </span>
                    <span className="provenance-pill" data-kind="CONFIRMED">
                      {inspectedCommitment.classificationSource === 'PERSISTED' ? 'Persisted category' : 'Rule-classified'}
                    </span>
                  </div>
                  <h3>{inspectedCommitment.label}</h3>
                  <p className="muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>
                    {inspectedCommitment.description}
                  </p>
                </div>

                <section className="dock-card">
                  <strong style={{ fontSize: '0.84rem' }}>Edit commitment &amp; category</strong>
                  <SignedForm ticket={inspectedCommitment.ticket} submitLabel="Save commitment" submitSize="sm">
                    <SelectField
                      label="Event category"
                      name="category"
                      options={COMMITMENT_CATEGORY_OPTIONS}
                      defaultValue={cat}
                    />
                    <Field label="Commitment title" name="label" defaultValue={inspectedCommitment.label} required />
                    {kind === 'ONCE' ? (
                      <div className="form-grid">
                        <Field label="Start" name="start" type="datetime-local" defaultValue={inspectedCommitment.startLocal ?? ''} required />
                        <Field label="End" name="end" type="datetime-local" defaultValue={inspectedCommitment.endLocal ?? ''} required />
                      </div>
                    ) : (
                      <>
                        <Field label="Weekdays (1=Mon..7=Sun)" name="weekdays" defaultValue={rec.weekdays.join(',')} required />
                        <div className="form-grid">
                          <Field label="Local start" name="startLocal" defaultValue={rec.startLocal} required />
                          <Field label="Local end" name="endLocal" defaultValue={rec.endLocal} required />
                        </div>
                        <div className="form-grid">
                          <Field label="First date" name="fromDate" type="date" defaultValue={rec.fromDate} required />
                          <Field label="Last date" name="untilDate" type="date" defaultValue={rec.untilDate ?? ''} />
                        </div>
                        <Field label="Excluded dates" name="excludedDates" defaultValue={rec.excludedDates.join(',')} />
                      </>
                    )}
                    <CheckField label="Active" name="active" defaultChecked={inspectedCommitment.active} />
                  </SignedForm>
                </section>
              </div>
            );
          })()}

          {inspector?.kind === 'proposal' && inspectedProposalSession && inspectedProposalObj && (
            <div style={{ display: 'grid', gap: 13 }}>
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 7 }}>
                  <span className="cat-filter-chip" data-category="AI_PROPOSED" style={{ cursor: 'default' }}>
                    <Sparkles size={12} aria-hidden="true" />
                    <span>{CATEGORY_META.AI_PROPOSED.label}</span>
                  </span>
                  <span className="provenance-pill" data-kind="SOLVER_PROPOSAL">Awaiting approval</span>
                </div>
                <h3>{inspectedProposalSession.title}</h3>
                <p className="muted" style={{ fontSize: '0.84rem', marginTop: 4 }}>
                  {inspectedProposalSession.startLocal.slice(0, 10)}{' '}
                  {formatClockMinutes(minsFromIso(inspectedProposalSession.startLocal), timeFormat)} →{' '}
                  {formatClockMinutes(minsFromIso(inspectedProposalSession.endLocal), timeFormat)} ({clock.zoneLabel})
                </p>
              </div>

              <section className="dock-card">
                <strong style={{ fontSize: '0.84rem' }}>Why the planner recommended this slot</strong>
                <ul className="clean-list" style={{ gap: 6 }}>
                  {(inspectedProposalSession.rationale ?? []).map((item: any, idx: number) => (
                    <li key={idx} className="panel" style={{ padding: '7px 9px', fontSize: '0.79rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <strong>{item.label}</strong>
                        <span className="provenance-pill" data-kind={item.kind}>{item.kind}</span>
                      </div>
                      <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.76rem' }}>{item.detail}</p>
                    </li>
                  ))}
                </ul>
              </section>

              {inspectedProposalObj.isFresh ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <SignedForm ticket={inspectedProposalObj.acceptTicket} submitLabel="Accept proposal" />
                  <SignedForm ticket={inspectedProposalObj.rejectTicket} submitLabel="Reject proposal" submitVariant="secondary" />
                </div>
              ) : (
                <p className="muted" style={{ fontSize: '0.8rem' }}>
                  Workspace changed since this proposal was created. Generate a fresh preview from the Plan tab before accepting.
                </p>
              )}
            </div>
          )}

          {inspector?.kind === 'exam' && inspectedExam && (
            <div style={{ display: 'grid', gap: 13 }}>
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 7 }}>
                  <span className="cat-filter-chip" data-category="EXAM" style={{ cursor: 'default' }}>
                    <CalendarRange size={12} aria-hidden="true" />
                    <span>{CATEGORY_META.EXAM.label}</span>
                  </span>
                  <span className="provenance-pill" data-kind="CONFIRMED">Official record</span>
                </div>
                <h3>{inspectedExam.title}</h3>
                <p className="muted" style={{ fontSize: '0.84rem', marginTop: 4 }}>
                  {inspectedExam.moduleCode ? `${inspectedExam.moduleCode} · ` : ''}{inspectedExam.moduleLabel}
                </p>
                <p style={{ fontSize: '0.83rem', marginTop: 8 }}>
                  <strong>Official date:</strong> {inspectedExam.officialLabel}
                  {inspectedExam.personalTargetLabel && (
                    <span style={{ display: 'block', marginTop: 4 }}>
                      <strong>Personal target:</strong> {inspectedExam.personalTargetLabel}
                    </span>
                  )}
                </p>
              </div>
              <a href={inspectedExam.url} className="action-link">
                Open assessment workspace
              </a>
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}
