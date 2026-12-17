import type { ComponentType, CSSProperties } from 'react';
import {
  Award,
  BookOpen,
  FileCode2,
  Flag,
  FlaskConical,
  GraduationCap,
  Layers,
  Sparkles,
  User
} from 'lucide-react';

export type EventCategoryId =
  | 'LECTURE'
  | 'TUTORIAL'
  | 'STUDY'
  | 'ASSIGNMENT'
  | 'DEADLINE'
  | 'EXAM'
  | 'PERSONAL'
  | 'AI_PROPOSED'
  | 'OTHER';

export type LifecycleStatusId =
  | 'PLANNED'
  | 'COMPLETED'
  | 'MISSED'
  | 'LOCKED'
  | 'CANCELLED'
  | 'AWAITING_APPROVAL';

export interface CategoryMeta {
  id: EventCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  pattern: 'solid' | 'diagonal' | 'dot' | 'dashed' | 'double' | 'grid';
  icon: ComponentType<{ size?: number; className?: string; style?: CSSProperties; 'aria-hidden'?: boolean | 'true' }>;
  commitSelectable: boolean;
}

export const CATEGORY_META: Record<EventCategoryId, CategoryMeta> = {
  LECTURE: {
    id: 'LECTURE',
    label: 'Lectures & classes',
    shortLabel: 'Lecture',
    description: 'Scheduled taught lectures, seminars, and synchronous classes.',
    pattern: 'solid',
    icon: GraduationCap,
    commitSelectable: true
  },
  TUTORIAL: {
    id: 'TUTORIAL',
    label: 'Tutorials & practicals',
    shortLabel: 'Tutorial / Lab',
    description: 'Labs, workshops, recitations, and hands-on practical sessions.',
    pattern: 'dot',
    icon: FlaskConical,
    commitSelectable: true
  },
  STUDY: {
    id: 'STUDY',
    label: 'Study sessions',
    shortLabel: 'Study',
    description: 'Confirmed independent or planned study and revision blocks.',
    pattern: 'solid',
    icon: BookOpen,
    commitSelectable: true
  },
  ASSIGNMENT: {
    id: 'ASSIGNMENT',
    label: 'Assignments & projects',
    shortLabel: 'Assignment',
    description: 'Focused work blocks preparing coursework, projects, or reports.',
    pattern: 'grid',
    icon: FileCode2,
    commitSelectable: true
  },
  DEADLINE: {
    id: 'DEADLINE',
    label: 'Submission deadlines',
    shortLabel: 'Deadline',
    description: 'Official due dates or submission cutoffs for coursework.',
    pattern: 'double',
    icon: Flag,
    commitSelectable: false
  },
  EXAM: {
    id: 'EXAM',
    label: 'Tests & examinations',
    shortLabel: 'Exam / Test',
    description: 'Formal exams, quizzes, midterms, and timed assessment sittings.',
    pattern: 'double',
    icon: Award,
    commitSelectable: true
  },
  PERSONAL: {
    id: 'PERSONAL',
    label: 'Personal commitments',
    shortLabel: 'Personal',
    description: 'Non-academic commitments, athletics, recovery, work, or transit.',
    pattern: 'diagonal',
    icon: User,
    commitSelectable: true
  },
  AI_PROPOSED: {
    id: 'AI_PROPOSED',
    label: 'AI / Solver-proposed',
    shortLabel: 'Proposed',
    description: 'Deterministic solver suggestions awaiting explicit confirmation.',
    pattern: 'dashed',
    icon: Sparkles,
    commitSelectable: false
  },
  OTHER: {
    id: 'OTHER',
    label: 'Other academic',
    shortLabel: 'Other',
    description: 'Peer study groups, advising, or general academic activities.',
    pattern: 'solid',
    icon: Layers,
    commitSelectable: true
  }
};

export const CATEGORY_ORDER: EventCategoryId[] = [
  'LECTURE',
  'TUTORIAL',
  'STUDY',
  'ASSIGNMENT',
  'EXAM',
  'DEADLINE',
  'PERSONAL',
  'AI_PROPOSED',
  'OTHER'
];

export const COMMITMENT_CATEGORY_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'LECTURE', label: 'Lectures & classes' },
  { id: 'TUTORIAL', label: 'Tutorials & practicals' },
  { id: 'EXAM', label: 'Tests & examinations' },
  { id: 'PERSONAL', label: 'Personal commitments' },
  { id: 'ASSIGNMENT', label: 'Assignments & projects' },
  { id: 'STUDY', label: 'Study sessions' },
  { id: 'OTHER', label: 'Other academic activity' }
];

export const LIFECYCLE_META: Record<LifecycleStatusId, { label: string; tone: string }> = {
  PLANNED: { label: 'Planned', tone: 'royal' },
  LOCKED: { label: 'Locked', tone: 'neutral' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  MISSED: { label: 'Missed', tone: 'warning' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
  AWAITING_APPROVAL: { label: 'Awaiting approval', tone: 'ai' }
};

export function minsFromIso(localStamp: string): number {
  return Number(localStamp.slice(11, 13)) * 60 + Number(localStamp.slice(14, 16));
}

export function hmToMins(hm: string): number {
  const [hh, mm] = hm.split(':').map(Number);
  return (hh || 0) * 60 + (mm || 0);
}

export function fmtClock24(m: number): string {
  const clamped = Math.max(0, Math.min(1440, m));
  if (clamped === 1440) return '24:00';
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
}

export function projectRuleForDay(
  rule: any,
  d: string,
  firstHour: number,
  lastHour: number
): { startMin: number; endMin: number } | null {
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

export function detectSlotConflicts(params: {
  day: string;
  startMin: number;
  endMin: number;
  excludeSessionId?: string | null;
  commitments: any[];
  availability: any[];
  sessions: any[];
  cutoffLocal?: string | null;
}): {
  hasCommitmentOverlap: boolean;
  hasSessionOverlap: boolean;
  outsideAvailability: boolean;
  pastCutoff: boolean;
  warnings: string[];
} {
  const { day, startMin, endMin, excludeSessionId, commitments, availability, sessions, cutoffLocal } = params;
  const warnings: string[] = [];

  const overlappingCommits = commitments.filter((c) => {
    const band = projectRuleForDay(c, day, 0, 1440);
    return band && band.startMin < endMin && startMin < band.endMin;
  });
  const hasCommitmentOverlap = overlappingCommits.length > 0;
  if (hasCommitmentOverlap) {
    warnings.push(`Overlaps fixed commitment: ${overlappingCommits[0].label}`);
  }

  const overlappingSessions = sessions.filter((s) => {
    if (s.id === excludeSessionId || s.state === 'MISSED') return false;
    const sd = s.startLocal.slice(0, 10);
    const ed = s.endLocal.slice(0, 10);
    if (day < sd || day > ed) return false;
    const sm = day === sd ? minsFromIso(s.startLocal) : 0;
    const em = day === ed ? minsFromIso(s.endLocal) : 1440;
    return sm < endMin && startMin < em;
  });
  const hasSessionOverlap = overlappingSessions.length > 0;
  if (hasSessionOverlap) {
    warnings.push(`Concurrent with ${overlappingSessions[0].title}`);
  }

  let coveredByAvail = false;
  if (availability.length > 0) {
    for (const av of availability) {
      const band = projectRuleForDay(av, day, 0, 1440);
      if (band && band.startMin <= startMin && band.endMin >= endMin) {
        coveredByAvail = true;
        break;
      }
    }
  }
  const outsideAvailability = availability.length > 0 && !coveredByAvail;
  if (outsideAvailability) {
    warnings.push('Outside declared study availability window');
  }

  const candidateEndLocal = `${day}T${fmtClock24(endMin)}`;
  const pastCutoff = Boolean(cutoffLocal && candidateEndLocal > cutoffLocal);
  if (pastCutoff) {
    warnings.push(`Ends after task cutoff (${cutoffLocal?.replace('T', ' ')})`);
  }

  return { hasCommitmentOverlap, hasSessionOverlap, outsideAvailability, pastCutoff, warnings };
}
