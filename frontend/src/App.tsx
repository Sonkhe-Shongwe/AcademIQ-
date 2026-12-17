import type { V2State } from './types';
import { AppShell } from './components/AppShell';
import { TodayOverviewView } from './views/TodayOverviewView';
import { CalendarView } from './views/CalendarView';
import { PeriodDetailView, ProgrammeDetailView, ProgrammesView } from './views/ProgrammesViews';
import { AssessmentsHubView } from './views/AssessmentsView';
import { DocumentsHubView } from './views/DocumentsView';
import { CurriculumHubView } from './views/CurriculumView';
import { RemindersView, TasksHubView } from './views/TasksAndRemindersViews';
import { LocalAiStudioView } from './views/LocalAiStudioView';
import { ModuleWorkspaceView, ScopedAreaView, TaskDetailView } from './views/ModuleWorkspaceView';
import { ErrorView, ReviewPreviewView, SearchView } from './views/SearchAndReviewViews';

function renderRoute(state: V2State) {
  const { view, area } = state.route;

  if (view === 'error') return <ErrorView state={state} />;
  if (view === 'review') return <ReviewPreviewView state={state} />;
  if (view === 'search') return <SearchView state={state} />;
  if (view === 'overview') return <TodayOverviewView state={state} />;
  if (view === 'calendar') return <CalendarView state={state} />;
  if (view === 'reminders') return <RemindersView state={state} />;
  if (view === 'programmes') return <ProgrammesView state={state} />;
  if (view === 'programme') return <ProgrammeDetailView state={state} />;
  if (view === 'period') return <PeriodDetailView state={state} />;
  if (view === 'module' || view === 'assessment' || view === 'task') {
    return <ModuleWorkspaceView state={state} />;
  }
  if (view === 'work') {
    if (state.data?.selectedTask) {
      return <TaskDetailView task={state.data.selectedTask} module={null} />;
    }
    const { tasks = [] } = state.data;
    const items = tasks.map((t: any) => ({
      ...t,
      timeLabel: t.targetLabel,
      module: null,
      href: `/?work=1&task=${encodeURIComponent(t.id)}`
    }));
    return (
      <TasksHubView
        state={{
          ...state,
          data: {
            find: '',
            status: '',
            page: 0,
            items,
            hasMore: false,
            createTicketsByModule: { '': state.tickets.createTask }
          }
        }}
      />
    );
  }
  if (view === 'area') {
    if (state.data?.scopedModule) {
      return <ScopedAreaView state={state} />;
    }
    if (area === 'assessments') return <AssessmentsHubView state={state} />;
    if (area === 'documents') return <DocumentsHubView state={state} />;
    if (area === 'curriculum') return <CurriculumHubView state={state} />;
    if (area === 'tasks') return <TasksHubView state={state} />;
    if (area === 'organisation') return <LocalAiStudioView state={state} />;
  }
  return <ProgrammesView state={state} />;
}

export function App({ state }: { state: V2State }) {
  // Error state renders outside full nav summary if summary is null
  if (state.route.view === 'error' && !state.summary) {
    return (
      <div className="workspace-shell">
        <header className="workspace-rail">
          <a className="wordmark" href="/">
            <span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span>
            <strong>Academ<span>IQ</span></strong>
          </a>
        </header>
        <div className="workspace-main">
          <div className="workspace-topbar">
            <div className="topbar-left">
              <strong>Request not completed</strong>
            </div>
          </div>
          <main id="main" tabIndex={-1}>
            <ErrorView state={state} />
          </main>
        </div>
      </div>
    );
  }

  return <AppShell state={state}>{renderRoute(state)}</AppShell>;
}
