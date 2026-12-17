import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Clock, Search, SunMoon, X } from 'lucide-react';
import type { SearchIndex } from '../types';
import {
  type DisplayZoneChoice,
  type TimeFormatChoice,
  deviceTimeZone,
  useTimePreferences
} from '../lib/time';
import { notifyToast } from './ToastBanner';
import { Tooltip } from './Tooltip';

export type ThemeChoice = 'system' | 'light' | 'dark';

const THEME_KEY = 'academiq.appearance';
const THEMES: Array<[ThemeChoice, string, string]> = [
  ['system', 'System', 'Follow your operating system light or dark setting'],
  ['light', 'Light', 'Crisp Academic Porcelain with Midnight Navy rail'],
  ['dark', 'Dark', 'Midnight Navy & Royal Blue low-glare environment']
];

export function readSavedTheme(): ThemeChoice {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore storage failures
  }
  return 'system';
}

export function applyTheme(theme: ThemeChoice) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore storage failures
  }
}

interface WorkspaceControlsProps {
  searchIndex: SearchIndex;
  navItems: Array<{ label: string; href: string }>;
  workspaceZone?: string;
}

export function WorkspaceControls({ searchIndex, navItems, workspaceZone = 'UTC' }: WorkspaceControlsProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [panel, setPanel] = useState<'search' | 'theme'>('search');
  const [term, setTerm] = useState('');
  const [theme, setTheme] = useState<ThemeChoice>(() => readSavedTheme());
  const { timeFormat, displayZone, setTimeFormat, setDisplayZone } = useTimePreferences(workspaceZone);
  const hostZone = deviceTimeZone();

  useEffect(() => {
    const onOpenPrefs = () => openPanel('theme');
    window.addEventListener('academiq:open-preferences', onOpenPrefs);
    return () => window.removeEventListener('academiq:open-preferences', onOpenPrefs);
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPanel('search');
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const openPanel = (next: 'search' | 'theme') => {
    setPanel(next);
    if (next === 'search') setTerm('');
    const dlg = dialogRef.current;
    if (dlg && !dlg.open) dlg.showModal();
    requestAnimationFrame(() => {
      if (next === 'search') inputRef.current?.focus();
      else dlg?.querySelector<HTMLInputElement>('input:checked')?.focus();
    });
  };

  const q = term.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!q) {
      return {
        nav: navItems,
        modules: searchIndex.modules.slice(0, 4),
        assessments: [],
        tasks: [],
        documents: []
      };
    }
    return {
      nav: navItems.filter((n) => n.label.toLowerCase().includes(q)),
      modules: searchIndex.modules.filter(
        (m) => m.title.toLowerCase().includes(q) || (m.code ?? '').toLowerCase().includes(q)
      ).slice(0, 5),
      assessments: searchIndex.assessments.filter(
        (a) => a.title.toLowerCase().includes(q) || a.module.toLowerCase().includes(q)
      ).slice(0, 5),
      tasks: searchIndex.tasks.filter(
        (t) => t.title.toLowerCase().includes(q) || (t.module ?? '').toLowerCase().includes(q)
      ).slice(0, 5),
      documents: searchIndex.documents.filter(
        (d) => d.title.toLowerCase().includes(q) || (d.issuer ?? '').toLowerCase().includes(q)
      ).slice(0, 5)
    };
  }, [q, navItems, searchIndex]);

  return (
    <div id="workspace-controls">
      <div className="chrome-actions">
        <Tooltip content="Quick search (Ctrl+K)">
          <button
            type="button"
            className="command-trigger"
            aria-label="Search AcademIQ"
            aria-keyshortcuts="Control+K Meta+K"
            onClick={() => openPanel('search')}
          >
            <Search size={16} aria-hidden="true" />
            <span>Search AcademIQ</span>
            <kbd>Ctrl K</kbd>
          </button>
        </Tooltip>
        <Tooltip content="Appearance & clock preferences">
          <button
            type="button"
            className="icon-button"
            aria-label="Appearance"
            title="Appearance"
            onClick={() => openPanel('theme')}
          >
            <SunMoon size={18} aria-hidden="true" />
          </button>
        </Tooltip>
      </div>

      <dialog
        ref={dialogRef}
        className="v2-dialog command-dialog"
        data-mode={panel}
        aria-labelledby="command-title"
        onCancel={(e) => {
          e.preventDefault();
          dialogRef.current?.close();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            dialogRef.current?.close();
          }
        }}
      >
        <header className="dialog-header">
          <h2 id="command-title">{panel === 'theme' ? 'Appearance' : 'Search AcademIQ'}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close"
            onClick={() => dialogRef.current?.close()}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        {panel === 'theme' ? (
          <div className="dialog-body">
            <fieldset className="v2-fieldset">
              <legend>Colour palette</legend>
              {THEMES.map(([value, label, desc]) => (
                <label key={value} className="check-label" style={{ padding: '5px 0', alignItems: 'flex-start' }}>
                  <input
                    type="radio"
                    name="theme"
                    value={value}
                    checked={value === theme}
                    onChange={() => {
                      setTheme(value);
                      applyTheme(value);
                      notifyToast(`Theme set to ${label}`);
                    }}
                    style={{ marginTop: 3 }}
                  />
                  <span>
                    <strong style={{ display: 'block' }}>{label}</strong>
                    <small className="muted">{desc}</small>
                  </span>
                </label>
              ))}
            </fieldset>

            <fieldset className="v2-fieldset">
              <legend style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={14} aria-hidden="true" />
                <span>Clock &amp; local time</span>
              </legend>
              <div style={{ display: 'grid', gap: 6 }}>
                {([
                  ['24h', '24-hour clock', 'e.g. 14:30'],
                  ['12h', '12-hour clock', 'e.g. 2:30 PM']
                ] as Array<[TimeFormatChoice, string, string]>).map(([fmt, lbl, ex]) => (
                  <label key={fmt} className="check-label" style={{ padding: '3px 0' }}>
                    <input
                      type="radio"
                      name="timeFormat"
                      value={fmt}
                      checked={timeFormat === fmt}
                      onChange={() => {
                        setTimeFormat(fmt);
                        notifyToast(`Clock format set to ${lbl}`);
                      }}
                    />
                    <span>
                      <strong>{lbl}</strong> <small className="muted">({ex})</small>
                    </span>
                  </label>
                ))}
              </div>
              <div style={{ borderTop: '1px solid var(--line)', paddingTop: 8, marginTop: 2, display: 'grid', gap: 6 }}>
                {([
                  ['workspace', `Workspace time zone (${workspaceZone})`, 'Matches timetable and period rules'],
                  ['device', `Device local time zone (${hostZone})`, 'Adapts times to this device clock']
                ] as Array<[DisplayZoneChoice, string, string]>).map(([mode, lbl, desc]) => (
                  <label key={mode} className="check-label" style={{ padding: '3px 0', alignItems: 'flex-start' }}>
                    <input
                      type="radio"
                      name="displayZone"
                      value={mode}
                      checked={displayZone === mode}
                      onChange={() => {
                        setDisplayZone(mode);
                        notifyToast(`Display time zone: ${mode === 'workspace' ? workspaceZone : hostZone}`, 'info');
                      }}
                      style={{ marginTop: 3 }}
                    />
                    <span>
                      <strong style={{ display: 'block' }}>{lbl}</strong>
                      <small className="muted">{desc}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        ) : (
          <div className="dialog-body">
            <form action="/" method="get" style={{ display: 'flex', gap: 8 }}>
              <input
                ref={inputRef}
                type="search"
                name="search"
                aria-label="Search modules, tasks, assessments and documents"
                placeholder="Modules, tasks, assessments, documents…"
                maxLength={96}
                required
                value={term}
                onChange={(e) => setTerm(e.target.value)}
              />
              <button type="submit" className="btn">
                Search
              </button>
            </form>

            {matches.assessments.length > 0 && (
              <div>
                <p className="muted" style={{ fontSize: '0.78rem', fontWeight: 700, margin: '0 0 6px' }}>
                  Assessments
                </p>
                <ul className="clean-list">
                  {matches.assessments.map((a) => (
                    <li key={a.id}>
                      <a className="row-card" href={a.href}>
                        <span>
                          <strong>{a.title}</strong>
                          <small className="muted" style={{ display: 'block' }}>
                            {a.code ? `${a.code} · ` : ''}{a.module} · {a.status}
                          </small>
                        </span>
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {matches.tasks.length > 0 && (
              <div>
                <p className="muted" style={{ fontSize: '0.78rem', fontWeight: 700, margin: '0 0 6px' }}>
                  Tasks
                </p>
                <ul className="clean-list">
                  {matches.tasks.map((t) => (
                    <li key={t.id}>
                      <a className="row-card" href={t.href}>
                        <span>
                          <strong>{t.title}</strong>
                          <small className="muted" style={{ display: 'block' }}>
                            {t.module ?? 'Independent'} · {t.remainingMinutes}m · {t.priority}
                          </small>
                        </span>
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {matches.modules.length > 0 && (
              <div>
                <p className="muted" style={{ fontSize: '0.78rem', fontWeight: 700, margin: '0 0 6px' }}>
                  Modules
                </p>
                <ul className="clean-list">
                  {matches.modules.map((m) => (
                    <li key={m.id}>
                      <a className="row-card" href={m.href}>
                        <span>
                          <strong>{m.title}</strong>
                          <small className="muted" style={{ display: 'block' }}>
                            {m.code ? `${m.code} · ` : ''}{m.programme}
                          </small>
                        </span>
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {matches.documents.length > 0 && (
              <div>
                <p className="muted" style={{ fontSize: '0.78rem', fontWeight: 700, margin: '0 0 6px' }}>
                  Documents
                </p>
                <ul className="clean-list">
                  {matches.documents.map((d) => (
                    <li key={`${d.id}-${d.moduleId}`}>
                      <a className="row-card" href={d.href}>
                        <span>
                          <strong>{d.title}</strong>
                          <small className="muted" style={{ display: 'block' }}>
                            {d.module} · {d.revisions} revision(s)
                          </small>
                        </span>
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {matches.nav.length > 0 && (
              <div>
                <p className="muted" style={{ fontSize: '0.78rem', fontWeight: 700, margin: '0 0 6px' }}>
                  Go to workspace
                </p>
                <ul className="clean-list" aria-label="Go to workspace">
                  {matches.nav.map((item) => (
                    <li key={item.href}>
                      <a className="row-card" href={item.href}>
                        <span>{item.label}</span>
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
