import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ChevronRight,
  ClipboardCheck,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Menu,
  Sparkles,
  X
} from 'lucide-react';
import type { V2State } from '../types';
import { WorkspaceControls } from './CommandPalette';

interface AppShellProps {
  state: V2State;
  children: React.ReactNode;
}

export function AppShell({ state, children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMobileOpen(false);
        requestAnimationFrame(() => mobileToggleRef.current?.focus());
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);
  const { route, summary, searchIndex } = state;
  const counts = summary?.counts;

  const isCurrent = (key: string) => {
    if (key === 'overview') return route.view === 'overview';
    if (key === 'calendar') return route.view === 'calendar';
    if (key === 'programmes') return ['programmes', 'programme', 'period', 'module'].includes(route.view);
    if (key === 'assessments') return route.area === 'assessments' || route.view === 'assessment';
    if (key === 'documents') return route.area === 'documents';
    if (key === 'curriculum') return route.area === 'curriculum';
    if (key === 'tasks') return route.area === 'tasks' || route.view === 'work' || route.view === 'task';
    if (key === 'reminders') return route.view === 'reminders';
    if (key === 'organisation') return route.area === 'organisation';
    return false;
  };

  const navGroups: Array<{
    label: string;
    items: Array<{ key: string; href: string; label: string; icon: React.ReactNode; badge?: number | string; alert?: boolean }>;
  }> = [
    {
      label: 'Command',
      items: [
        { key: 'overview', href: '/?overview=1', label: 'Today & Overview', icon: <LayoutDashboard /> },
        { key: 'calendar', href: '/?calendar=1&view=week', label: 'Calendar', icon: <CalendarDays /> }
      ]
    },
    {
      label: 'Academic',
      items: [
        { key: 'programmes', href: '/', label: 'Programmes', icon: <FolderKanban />, badge: counts?.modules },
        {
          key: 'assessments',
          href: '/?area=assessments',
          label: 'Assessments',
          icon: <ClipboardCheck />,
          badge: counts?.assessmentsPending
        },
        {
          key: 'documents',
          href: '/?area=documents',
          label: 'Documents',
          icon: <FileText />,
          badge: counts ? counts.pendingCandidates + counts.openChangeSets : undefined,
          alert: Boolean(counts && counts.openChangeSets > 0)
        },
        { key: 'curriculum', href: '/?area=curriculum', label: 'Curriculum', icon: <BookOpen /> },
        { key: 'tasks', href: '/?area=tasks', label: 'Tasks', icon: <CheckSquare />, badge: counts?.openTasks }
      ]
    },
    {
      label: 'Oversight & AI',
      items: [
        { key: 'reminders', href: '/?reminders=1', label: 'Reminders', icon: <Bell /> },
        {
          key: 'organisation',
          href: '/?area=organisation',
          label: 'Local AI',
          icon: <Sparkles />,
          badge: counts?.aiConsents ? `${counts.aiConsents} on` : undefined
        }
      ]
    }
  ];

  const flatNav = navGroups.flatMap((g) => g.items.map((i) => ({ label: i.label, href: i.href })));

  return (
    <div className="workspace-shell">
      {mobileOpen && (
        <div
          className="mobile-nav-backdrop"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <header className={`workspace-rail${mobileOpen ? ' is-mobile-open' : ''}`}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <a className="wordmark" href="/?overview=1">
            <span className="brand-mark" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <strong>
              Academ<span>IQ</span>
            </strong>
          </a>
          {mobileOpen && (
            <button
              type="button"
              className="icon-button"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              style={{ background: 'var(--rail-hover)', borderColor: 'var(--rail-border)', color: '#fff' }}
            >
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>

        <nav className="primary-nav" aria-label="Main navigation">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="rail-group-label">{group.label}</div>
              {group.items.map((item) => {
                const active = isCurrent(item.key);
                const ariaCurrent =
                  !active
                    ? undefined
                    : item.key === 'programmes' && ['programme', 'period', 'module'].includes(route.view)
                      ? 'location'
                      : 'page';
                return (
                  <a
                    key={item.key}
                    href={item.href}
                    aria-current={ariaCurrent}
                    onClick={() => setMobileOpen(false)}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                    {item.badge !== undefined && item.badge !== 0 && (
                      <span className={`nav-badge${item.alert ? ' is-alert' : ''}`}>{item.badge}</span>
                    )}
                  </a>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="rail-footer">
          <div className="rail-status">
            <span className="status-dot" aria-hidden="true" />
            <span>Local workspace · Offline</span>
          </div>
          <div className="rail-meta">
            <span>Cost $0.00 (R0)</span>
            <span>v18 custody</span>
          </div>
        </div>
      </header>

      <div className="workspace-main">
        <div className="workspace-topbar">
          <div className="topbar-left">
            <button
              ref={mobileToggleRef}
              type="button"
              className="icon-button mobile-nav-btn"
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={18} aria-hidden="true" />
            </button>
            <div className="topbar-location" aria-label="Location">
              {route.breadcrumbs.map((crumb, idx) => {
                const last = idx === route.breadcrumbs.length - 1;
                return (
                  <span key={`${crumb.href}-${idx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    {idx > 0 && <ChevronRight size={14} aria-hidden="true" />}
                    {last ? <strong>{crumb.label}</strong> : <a href={crumb.href}>{crumb.label}</a>}
                  </span>
                );
              })}
            </div>
          </div>

          <WorkspaceControls searchIndex={searchIndex} navItems={flatNav} />
        </div>

        <main id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
