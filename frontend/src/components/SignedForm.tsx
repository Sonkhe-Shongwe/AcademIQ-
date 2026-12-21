import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';

interface SignedFormProps {
  ticket: string | null | undefined;
  className?: string;
  id?: string;
  encType?: 'multipart/form-data';
  children?: React.ReactNode;
  submitLabel?: string;
  submittingLabel?: string;
  submitVariant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  submitSize?: 'sm' | 'md';
  submitDisabled?: boolean;
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function SignedForm({
  ticket,
  className = 'v2-form',
  id,
  encType,
  children,
  submitLabel,
  submittingLabel,
  submitVariant = 'primary',
  submitSize = 'md',
  submitDisabled = false,
  onSubmit
}: SignedFormProps) {
  const [submitting, setSubmitting] = useState(false);

  if (!ticket) return null;
  const btnCls =
    'btn' +
    (submitVariant !== 'primary' ? ` btn-${submitVariant}` : '') +
    (submitSize === 'sm' ? ' btn-sm' : '');

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    if (submitting) {
      e.preventDefault();
      return;
    }
    onSubmit?.(e);
    if (!e.defaultPrevented) {
      setSubmitting(true);
    }
  };

  return (
    <form method="post" action="/command" encType={encType} className={className} id={id} onSubmit={handleSubmit} aria-busy={submitting || undefined}>
      <input type="hidden" name="ticket" value={ticket} />
      {children}
      {submitLabel && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="submit" className={btnCls} disabled={submitting || submitDisabled}>
            {submitting && <Loader2 size={15} className="spin" aria-hidden="true" />}
            <span>{submitting ? (submittingLabel ?? `${submitLabel}…`) : submitLabel}</span>
          </button>
        </div>
      )}
    </form>
  );
}

interface FieldProps {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string | number;
  required?: boolean;
  placeholder?: string;
  min?: number;
  max?: number;
  step?: string | number;
  id?: string;
  onChange?: (val: string) => void;
}

export function Field({
  label,
  name,
  type = 'text',
  defaultValue = '',
  required = false,
  placeholder,
  min,
  max,
  step,
  id,
  onChange
}: FieldProps) {
  return (
    <label className="field-label" htmlFor={id}>
      <span>{label}</span>
      <input
        id={id}
        name={name}
        type={type}
        defaultValue={defaultValue}
        required={required}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      />
    </label>
  );
}

interface SelectOption {
  id: string;
  label: string;
}

interface SelectFieldProps {
  label: string;
  name: string;
  options: SelectOption[];
  defaultValue?: string;
  required?: boolean;
  id?: string;
  onChange?: (val: string) => void;
}

export function SelectField({
  label,
  name,
  options,
  defaultValue,
  required = false,
  id,
  onChange
}: SelectFieldProps) {
  return (
    <label className="field-label" htmlFor={id}>
      <span>{label}</span>
      <select
        id={id}
        name={name}
        defaultValue={defaultValue ?? options[0]?.id ?? ''}
        required={required}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function CheckField({
  label,
  name,
  defaultChecked = false,
  required = false,
  value = 'yes'
}: {
  label: string;
  name: string;
  defaultChecked?: boolean;
  required?: boolean;
  value?: string;
}) {
  return (
    <label className="check-label">
      <input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} required={required} />
      <span>{label}</span>
    </label>
  );
}
