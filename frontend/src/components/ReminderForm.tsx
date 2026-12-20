import { useState } from 'react';
import { Field, SignedForm } from './SignedForm';

type Timing = { kind?: string; triggerUtcMs?: number; offsetMinutes?: number };

function localInputValue(instant: number) {
  const date = new Date(instant);
  return new Date(instant - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 19);
}

export function ReminderForm({
  ticket, timing, custom = false, edit = false, relative = !custom
}: {
  ticket?: string | null;
  timing?: Timing;
  custom?: boolean;
  edit?: boolean;
  relative?: boolean;
}) {
  const [policy, setPolicy] = useState(relative && (timing?.kind === 'BEFORE_RESOLVED_EVENT' || !timing)
    ? 'BEFORE_RESOLVED_EVENT' : 'EXPLICIT_TRIGGER');
  if (!ticket) return null;
  return (
    <details className="dock-card">
      <summary>{edit ? 'Edit reminder' : 'Create reminder'}</summary>
      <SignedForm ticket={ticket} submitLabel={edit ? 'Save reminder' : 'Create reminder'} submitSize="sm"
        onSubmit={event => {
          if (policy !== 'EXPLICIT_TRIGGER') return;
          const local = event.currentTarget.elements.namedItem('deviceTime') as HTMLInputElement;
          const utc = event.currentTarget.elements.namedItem('trigger') as HTMLInputElement;
          const instant = new Date(local.value);
          if (!Number.isFinite(+instant) || localInputValue(+instant).slice(0, 16) !== local.value.slice(0, 16)) {
            event.preventDefault();
            local.setCustomValidity('Choose a time that exists in your device time zone.');
            local.reportValidity();
            return;
          }
          utc.value = instant.toISOString().replace('.000Z', 'Z');
        }}
      >
        {custom && !edit && <Field label="Reminder name" name="customLabel" required />}
        {relative ? (
          <label className="field-label">
            <span>Reminder timing</span>
            <select name="policyKind" value={policy} onChange={event => setPolicy(event.target.value)}>
              <option value="BEFORE_RESOLVED_EVENT">Before the target time</option>
              <option value="EXPLICIT_TRIGGER">At a specific time</option>
            </select>
          </label>
        ) : <input type="hidden" name="policyKind" value="EXPLICIT_TRIGGER" />}
        {policy === 'BEFORE_RESOLVED_EVENT' ? (
          <Field label="Minutes before target" name="offsetMinutes" type="number"
            defaultValue={timing?.offsetMinutes ?? 15} min={0} max={525600} required />
        ) : (
          <label className="field-label">
            <span>Reminder time (device time zone)</span>
            <input name="deviceTime" type="datetime-local" step={1}
              defaultValue={localInputValue(timing?.triggerUtcMs ?? (Math.floor(Date.now() / 60_000) + 10) * 60_000)}
              onChange={event => event.currentTarget.setCustomValidity('')} required />
            <input type="hidden" name="trigger" />
          </label>
        )}
      </SignedForm>
    </details>
  );
}
