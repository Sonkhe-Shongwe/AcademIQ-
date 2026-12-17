import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  Sparkles,
  XCircle,
  CircleDashed
} from 'lucide-react';

interface StatusBadgeProps {
  state: string;
  label?: string;
  tone?: 'success' | 'warning' | 'danger' | 'royal' | 'ai' | 'neutral';
  locked?: boolean;
}

export function StatusBadge({ state, label, tone, locked }: StatusBadgeProps) {
  const upper = state.toUpperCase();
  const display =
    label ??
    (upper === 'IN_PROGRESS'
      ? 'In progress'
      : upper === 'NOT_STARTED'
        ? 'Not started'
        : upper === 'KEEP_MANUAL'
          ? 'Keep manual'
          : upper === 'READY_FOR_REVIEW'
            ? 'Ready for review'
            : upper.charAt(0) + upper.slice(1).toLowerCase().replace(/_/g, ' '));

  let icon = <CircleDashed size={13} aria-hidden="true" />;
  if (['COMPLETED', 'COVERED', 'VALID', 'CLEAR', 'SUCCEEDED', 'GRANTED', 'SUBMITTED'].includes(upper)) {
    icon = <CheckCircle2 size={13} aria-hidden="true" />;
  } else if (['OVERDUE', 'URGENT', 'CONFLICTING', 'FAILED', 'REJECTED', 'WITHDRAWN', 'CANCELLED'].includes(upper)) {
    icon = <XCircle size={13} aria-hidden="true" />;
  } else if (['MISSED', 'HIGH', 'PENDING', 'IN_PROGRESS', 'DUE', 'PARTIAL', 'AMBIGUOUS', 'MISSING'].includes(upper)) {
    icon = <AlertTriangle size={13} aria-hidden="true" />;
  } else if (['PLANNED', 'UPCOMING'].includes(upper)) {
    icon = <Clock size={13} aria-hidden="true" />;
  } else if (tone === 'ai') {
    icon = <Sparkles size={13} aria-hidden="true" />;
  }

  return (
    <span className="state-pill" data-state={upper} data-tone={tone}>
      {icon}
      <span>{display}</span>
      {locked && <Lock size={11} aria-hidden="true" />}
    </span>
  );
}
