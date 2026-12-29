import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  X
} from 'lucide-react';
import type { V2State } from '../types';
import { useLiveClock, useTimePreferences } from '../lib/time';
import { BrandMark } from './BrandMark';
import { WorkspaceControls } from './CommandPalette';
import { ToastRegion } from './ToastBanner';
import { Tooltip, TooltipProvider } from './Tooltip';

const RAIL_KEY = 'academiq.railCollapsed';

function readRailCollapsed(): boolean {
  try {
    return localStorage.getItem(RAIL_KEY) === '1';
  } catch {
    return false;
  }
}

interface AppShellProps {
  state: V2State;
  children: React.ReactNode;
}

export function AppShell({ state, children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState<boolean>(() => readRailCollapsed());
  const drawerRef = useRef<HTMLDialogElement>(null);
  const closeNavigationRef = useRef<HTMLButtonElement>(null);

  const workspaceZone = state.summary?.workspace?.zone ?? 'UTC';
  const { timeFormat, activeZone } = useTimePreferences(workspaceZone);
  const clock = useLiveClock(activeZone, timeFormat);

  const toggleRail = () => {
    setRailCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(RAIL_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const closeMobileNavigation = useCallback(() => {
    drawerRef.current?.close();
    setMobileOpen(false);
  }, []);

  useLayoutEffect(() => {
    const drawer = drawerRef.current;
    if (!mobileOpen || !drawer) return;
    if (!drawer.open) drawer.showModal();
    closeNavigationRef.current?.focus();
    const mobileViewport = window.matchMedia('(max-width: 960px)');
    const onViewportChange = () => {
      if (!mobileViewport.matches) closeMobileNavigation();
    };
    mobileViewport.addEventListener('change', onViewportChange);
    return () => mobileViewport.removeEventListener('change', onViewportChange);
  }, [mobileOpen, closeMobileNavigation]);
  const { route, summary, searchIndex } = state;
  const counts = summary?.counts;
  const isCalendarView = route.view === 'calendar';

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

  const rail = (
    <>
      <div className="rail-head">
        <a className="wordmark" href="/?overview=1" aria-label="AcademIQ">
          <span className="brand-mark" aria-hidden="true">
            <BrandMark size={30} />
          </span>
          <strong>
            Academ<span>IQ</span>
          </strong>
        </a>
        {mobileOpen ? (
          <button
            ref={closeNavigationRef}
            type="button"
            className="icon-button"
            aria-label="Close navigation"
            onClick={closeMobileNavigation}
            style={{ background: 'var(--rail-hover)', borderColor: 'var(--rail-border)', color: '#fff' }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        ) : (
          <Tooltip content={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} side="right">
            <button
              type="button"
              className="rail-collapse-btn"
              aria-label={railCollapsed ? 'Expand navigation sidebar' : 'Collapse navigation sidebar'}
              aria-pressed={railCollapsed}
              onClick={toggleRail}
            >
              {railCollapsed ? <PanelLeftOpen size={15} aria-hidden="true" /> : <PanelLeftClose size={15} aria-hidden="true" />}
            </button>
          </Tooltip>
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
              const navLink = (
                <a
                  key={item.key}
                  href={item.href}
                  aria-current={ariaCurrent}
                  aria-label={railCollapsed && !mobileOpen ? item.label : undefined}
                  onClick={mobileOpen ? closeMobileNavigation : undefined}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge !== 0 && (
                    <span className={`nav-badge${item.alert ? ' is-alert' : ''}`}>{item.badge}</span>
                  )}
                </a>
              );
              return railCollapsed && !mobileOpen ? (
                <Tooltip key={item.key} content={item.label} side="right">
                  {navLink}
                </Tooltip>
              ) : (
                navLink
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
    </>
  );
  return (
    <TooltipProvider>
      <div className={`workspace-shell${railCollapsed ? ' is-rail-collapsed' : ''}`}>
        {mobileOpen ? (
          <dialog
            id="mobile-navigation"
            className="workspace-rail is-mobile-open"
            aria-label="Workspace navigation"
            ref={drawerRef}
            onCancel={(event) => {
              event.preventDefault();
              closeMobileNavigation();
            }}
            onClick={(event) => {
              const drawer = event.currentTarget;
              if (event.target !== drawer) return;
              const { left, right, top, bottom } = drawer.getBoundingClientRect();
              if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) {
                closeMobileNavigation();
              }
            }}
          >
            {rail}
          </dialog>
        ) : (
          <header className="workspace-rail">{rail}</header>
        )}
      <div className="workspace-main">
        <div className="workspace-topbar">
          <div className="topbar-left">
            <button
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
                  <span key={`${crumb.href}-${idx}`} className={`topbar-crumb${last ? ' is-last' : ''}`}>
                    {idx > 0 && <ChevronRight size={14} aria-hidden="true" />}
                    {last ? <strong>{crumb.label}</strong> : <a href={crumb.href}>{crumb.label}</a>}
                  </span>
                );
              })}
            </div>
          </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Tooltip content={`Local time (${activeZone}) — click to adjust clock format or theme`}>
                <button
                  type="button"
                  className="clock-pill"
                  aria-label={`Current local time ${clock.timeText}, ${clock.dateText}, ${clock.zoneLabel}`}
                  onClick={() => window.dispatchEvent(new CustomEvent('academiq:open-preferences'))}
                >
                  <Clock size={14} aria-hidden="true" style={{ color: 'var(--royal)' }} />
                  <span>{clock.dateText}</span>
                  <strong>{clock.timeText}</strong>
                  <span className="muted" style={{ fontSize: '0.73rem' }}>{clock.zoneLabel}</span>
                </button>
              </Tooltip>
              <WorkspaceControls searchIndex={searchIndex} navItems={flatNav} workspaceZone={workspaceZone} />
            </div>
          </div>

          <main id="main" tabIndex={-1} className={isCalendarView ? 'is-calendar-canvas' : undefined}>
            {children}
          </main>
        </div>
      </div>
      <ToastRegion />
    </TooltipProvider>
  );
}
