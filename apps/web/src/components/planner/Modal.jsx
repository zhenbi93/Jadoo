import { useEffect, useId, useRef } from 'react';

export const primaryButton = 'cursor-pointer rounded-[9px] bg-brand px-5 py-3 text-sm text-ink disabled:cursor-wait disabled:opacity-60';
export const secondaryButton = 'cursor-pointer rounded-[9px] border border-line bg-white px-5 py-3 text-sm disabled:cursor-wait disabled:opacity-60';
export const inputStyle = 'mt-1.5 w-full rounded-[9px] border border-line bg-white px-3 py-3 text-sm text-ink focus:outline-2 focus:outline-brand disabled:bg-mist';

/** Native modal supplies focus containment and Escape; restore the opener on close. */
export default function Modal({ title, onClose, busy = false, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const opener = document.activeElement;
    const dialog = ref.current;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      className="fixed m-auto max-h-[90vh] w-[min(36rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-line bg-white p-6 text-ink shadow-xl backdrop:bg-ink/40">
      <div className="mb-5 flex items-start justify-between gap-4">
        <h2 id={titleId} className="font-serif text-2xl font-bold">{title}</h2>
        <button type="button" onClick={onClose} disabled={busy} aria-label="Close dialog" className="cursor-pointer rounded px-2 text-xl disabled:opacity-40">×</button>
      </div>
      {children}
    </dialog>
  );
}

export function FormError({ error }) {
  return error ? <p role="alert" className="my-3 text-sm text-rust">{error.message}</p> : null;
}

export function Field({ label, error, children }) {
  return (
    <label className="block text-[13px] text-muted">
      {label}{children}
      {error && <span role="alert" className="mt-1 block text-xs text-rust">{error}</span>}
    </label>
  );
}
