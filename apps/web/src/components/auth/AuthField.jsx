import { useId, useState } from 'react';

/**
 * Labelled text input for the auth forms, with an optional hint and an error message.
 * Password fields get a Show / Hide toggle.
 */
export default function AuthField({ label, type = 'text', error, hint, ...inputProps }) {
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === 'password';
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

  return (
    <div>
      <label htmlFor={id} className="block text-[13px]">{label}</label>
      <div className="relative mt-2">
        <input
          id={id}
          type={isPassword && revealed ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`block w-full rounded-[9px] border bg-white px-4 py-3 text-sm outline-none transition-colors placeholder:text-muted/60 focus:border-ink focus:ring-2 focus:ring-ink/10 ${
            error ? 'border-rust' : 'border-line'
          } ${isPassword ? 'pr-16' : ''}`}
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            aria-pressed={revealed}
            className="absolute inset-y-0 right-0 cursor-pointer px-4 text-xs text-muted hover:text-ink"
          >
            {revealed ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {hint && !error && <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1.5 text-xs text-rust">{error}</p>}
    </div>
  );
}

/** Full-width primary button for the auth forms. */
export function SubmitButton({ busy, busyLabel, children }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="w-full cursor-pointer rounded-[9px] bg-brand py-3 text-[13px] text-ink transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-70"
    >
      {busy ? busyLabel : children}
    </button>
  );
}

/** Banner for errors that are not about one field (wrong password, server unreachable). */
export function FormAlert({ children }) {
  if (!children) return null;
  return (
    <div role="alert" className="rounded-[9px] border border-rust/25 bg-peach px-4 py-3 text-[13px] text-rust">
      {children}
    </div>
  );
}

/** First message for each field of a VALIDATION_ERROR response. */
export function fieldErrorsFrom(error) {
  if (error?.code !== 'VALIDATION_ERROR' || !error.details) return {};
  return Object.fromEntries(Object.entries(error.details).map(([field, messages]) => [field, messages[0]]));
}
