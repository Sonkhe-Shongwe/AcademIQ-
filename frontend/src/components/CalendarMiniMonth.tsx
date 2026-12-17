import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Field } from './SignedForm';

interface CalendarMiniMonthProps {
  open: boolean;
  onClose: () => void;
  view: { mode: string; date: string; end: string };
  today: string;
  sessions: any[];
  deadlines: any[];
}

function addDaysIso(isoDate: string, delta: number): string {
  const ms = Date.parse(isoDate + 'T00:00:00Z') + delta * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

function monthAdd(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${String(dt.getUTCFullYear()).padStart(4, '0')}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function CalendarMiniMonth({
  open,
  onClose,
  view,
  today,
  sessions,
  deadlines
}: CalendarMiniMonthProps) {
  const [cursorYm, setCursorYm] = useState(() => view.date.slice(0, 7));
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCursorYm(view.date.slice(0, 7));
  }, [view.date]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        const trigger = (e.target as HTMLElement | null)?.closest('.calendar-range-trigger');
        if (!trigger) onClose();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const busyDays = new Set<string>();
  for (const s of sessions) busyDays.add(s.startLocal.slice(0, 10));
  for (const dl of deadlines) if (dl.date) busyDays.add(dl.date);

  const firstOfMonth = `${cursorYm}-01`;
  const leadPad = (new Date(Date.parse(firstOfMonth + 'T00:00:00Z')).getUTCDay() + 6) % 7;
  const gridStart = addDaysIso(firstOfMonth, -leadPad);
  const cells = Array.from({ length: 42 }, (_, idx) => addDaysIso(gridStart, idx));

  const monthFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' });
  const monthLabel = monthFmt.format(Date.parse(firstOfMonth + 'T00:00:00Z'));

  const spanDays = Math.max(
    1,
    Math.round((Date.parse(view.end + 'T00:00:00Z') - Date.parse(view.date + 'T00:00:00Z')) / 86400000)
  );

  const dayHref = (d: string) => {
    if (view.mode === 'period') {
      return `/?calendar=1&view=period&date=${encodeURIComponent(d)}&until=${encodeURIComponent(addDaysIso(d, spanDays))}`;
    }
    if (view.mode === 'week') {
      const wd = (new Date(Date.parse(d + 'T00:00:00Z')).getUTCDay() + 6) % 7;
      return `/?calendar=1&view=week&date=${encodeURIComponent(addDaysIso(d, -wd))}`;
    }
    return `/?calendar=1&view=day&date=${encodeURIComponent(d)}`;
  };

  return (
    <div
      ref={popRef}
      className="calendar-mini-popover"
      role="dialog"
      aria-label="Choose calendar date or period"
    >
      <div className="mini-month-head">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          aria-label="Previous month"
          onClick={() => setCursorYm((ym) => monthAdd(ym, -1))}
        >
          <ChevronLeft size={14} aria-hidden="true" />
        </button>
        <strong style={{ fontSize: '0.86rem' }}>{monthLabel}</strong>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-label="Next month"
            onClick={() => setCursorYm((ym) => monthAdd(ym, 1))}
          >
            <ChevronRight size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="Close date picker"
            onClick={onClose}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mini-month-grid">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((wd, idx) => (
          <span key={idx} className="mini-month-wd">
            {wd}
          </span>
        ))}
        {cells.map((iso) => {
          const inMonth = iso.slice(0, 7) === cursorYm;
          const isToday = iso === today;
          const inRange = iso >= view.date && iso < view.end;
          return (
            <a
              key={iso}
              href={dayHref(iso)}
              className={`mini-month-day${inMonth ? '' : ' is-out'}${inRange ? ' is-in-range' : ''}${isToday ? ' is-today' : ''}`}
              aria-current={isToday ? 'date' : undefined}
            >
              <span>{Number(iso.slice(8))}</span>
              {busyDays.has(iso) && <span className="mini-month-dot" aria-hidden="true" />}
            </a>
          );
        })}
      </div>

      <details style={{ borderTop: '1px solid var(--line)', paddingTop: 8 }}>
        <summary style={{ cursor: 'pointer', fontSize: '0.78rem', fontWeight: 650, color: 'var(--link-ink)' }}>
          Custom date range (up to 31 days)
        </summary>
        <form method="get" action="/" className="v2-form" style={{ marginTop: 8, gap: 8 }}>
          <input type="hidden" name="calendar" value="1" />
          <input type="hidden" name="view" value="period" />
          <Field label="Start date" name="date" type="date" defaultValue={view.date} required />
          <Field label="End (exclusive)" name="until" type="date" defaultValue={view.end} required />
          <button type="submit" className="btn btn-sm">Show period</button>
        </form>
      </details>
    </div>
  );
}
