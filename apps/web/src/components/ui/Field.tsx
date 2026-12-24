import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react';

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactElement<Record<string, unknown>>;
}

/** Associates a label, hint and error message with a single form control. */
export function Field({ label, error, hint, required, children }: FieldProps) {
  const id = useId();
  const describedBy =
    // The hint is replaced by the error, so only reference what is rendered.
    (error ? `${id}-error` : hint ? `${id}-hint` : '') || undefined;
  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
        'aria-required': required || undefined,
      })
    : children;
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-xs font-medium uppercase tracking-[0.12em] text-charcoal-800"
      >
        {label}
        {required && <span className="text-gold-700"> *</span>}
      </label>
      {control}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-charcoal-700">
          {hint}
        </p>
      )}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="text-xs text-red-700">
      {children}
    </p>
  );
}
