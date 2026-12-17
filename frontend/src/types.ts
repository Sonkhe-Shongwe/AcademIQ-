export interface Breadcrumb {
  label: string;
  href: string;
}

export interface WorkspaceCounts {
  programmes: number;
  periods: number;
  modules: number;
  assessments: number;
  assessmentsPending: number;
  assessmentsSubmitted: number;
  assessmentsCompleted: number;
  assessmentsWithdrawn: number;
  openTasks: number;
  urgentTasks: number;
  highTasks: number;
  completedTasks: number;
  totalRemainingMinutes: number;
  documents: number;
  pendingCandidates: number;
  openChangeSets: number;
  aiConsents: number;
}

export interface SummaryModule {
  id: string;
  label: string;
  code: string | null;
  programme_id: string;
  programme_label: string;
  credits_milli: number | null;
  start_date: string | null;
  end_date: string | null;
  scope_known: number;
  archived: number;
  assessment_count: number;
  open_task_count: number;
  document_count: number;
  pending_candidate_count: number;
  open_changeset_count: number;
  ai_consented: number;
}

export interface SummaryProgramme {
  id: string;
  label: string;
  institution: string | null;
  qualification: string | null;
  archived: number;
  period_count: number;
  module_count: number;
}

export interface SummaryPeriod {
  id: string;
  programme_id: string;
  label: string;
  start_date: string | null;
  end_date: string | null;
  zone: string | null;
  archived: number;
}

export interface ProviderInfo {
  id: string;
  version: string;
  license: string;
  modelDigest: string;
  predictedPeakBytes: number;
  offlineOnly: boolean;
  externalNetworkAllowed: boolean;
  paidFallbackAllowed: boolean;
  candidateOnly: boolean;
  costUsd: number;
  exploratoryEx02Enabled: boolean;
}

export interface SearchIndex {
  modules: Array<{ id: string; title: string; code: string | null; programme: string; href: string }>;
  assessments: Array<{ id: string; moduleId: string; title: string; module: string; code: string | null; status: string; weightBp: number | null; href: string }>;
  tasks: Array<{ id: string; moduleId: string | null; title: string; module: string | null; code: string | null; priority: string; state: string; remainingMinutes: number; href: string }>;
  documents: Array<{ id: string; moduleId: string; title: string; issuer: string | null; module: string; code: string | null; revisions: number; href: string }>;
}

export interface WorkspaceSummary {
  workspace?: { label: string; zone: string };
  counts: WorkspaceCounts;
  programmes: SummaryProgramme[];
  periods: SummaryPeriod[];
  modules: SummaryModule[];
  recentJobs: any[];
  recentCandidates: any[];
  openChangeSets: any[];
}

export interface V2State {
  nowMs: number;
  route: {
    view: 'overview' | 'calendar' | 'programmes' | 'programme' | 'period' | 'module' | 'assessment' | 'task' | 'work' | 'area' | 'reminders' | 'search' | 'review' | 'error';
    area: 'assessments' | 'documents' | 'curriculum' | 'tasks' | 'organisation' | null;
    query?: Record<string, string>;
    title: string;
    breadcrumbs: Breadcrumb[];
  };
  summary: WorkspaceSummary | null;
  provider: ProviderInfo;
  searchIndex: SearchIndex;
  tickets: Record<string, string | null>;
  data: any;
}
