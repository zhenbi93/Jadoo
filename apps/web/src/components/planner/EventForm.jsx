import { useEffect, useState } from 'react';
import { categoryLabels } from '../../lib/format.js';
import { eventDraft, eventPayload } from '../../lib/planning.js';
import DaySelect from './DaySelect.jsx';
import { Field, FormError, inputStyle, primaryButton, secondaryButton } from './Modal.jsx';

/** Reusable in a dialog or a map sidebar. Remount for a different event/place. */
export default function EventForm({ trip, event, place = event?.place, defaultDate, pending, error, onSubmit, onCancel, onDirtyChange, onEdit }) {
  const [initial] = useState(() => eventDraft({ event, place, date: defaultDate }));
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState({});
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);
  const message = name => errors[name] ?? error?.details?.[name]?.[0];
  function change(name, value) {
    setDraft(current => ({ ...current, [name]: value }));
    setErrors({});
    onEdit?.();
  }
  function submit(submission) {
    submission.preventDefault();
    const result = eventPayload(trip, draft, place);
    setErrors(result.errors);
    if (!Object.keys(result.errors).length) onSubmit(result.payload);
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {place?.name && <p className="text-sm text-muted">{place.name}</p>}
      {message('place') && <p role="alert" className="text-sm text-rust">{message('place')}</p>}
      <Field label="Event name" error={message('name')}>
        <input className={inputStyle} value={draft.name} maxLength={200} disabled={pending} onChange={e => change('name', e.target.value)} />
      </Field>
      <Field label="Location description" error={message('place.address')}>
        <input className={inputStyle} value={draft.address} disabled={pending} onChange={e => change('address', e.target.value)} />
      </Field>
      <Field label="Category" error={message('category')}>
        <select className={inputStyle} value={draft.category} disabled={pending} onChange={e => change('category', e.target.value)}>
          {Object.entries(categoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Field>
      <Field label="Planning note" error={message('planningNote')}>
        <textarea className={inputStyle} rows={3} value={draft.planningNote} maxLength={2000} disabled={pending} onChange={e => change('planningNote', e.target.value)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Planned day" error={message('plannedDate')}>
          <DaySelect trip={trip} value={draft.plannedDate} disabled={pending} onChange={value => change('plannedDate', value)} />
        </Field>
        <Field label={`Estimated cost · ${trip.currency}`} error={message('estimatedCostCents')}>
          <input className={inputStyle} inputMode="decimal" placeholder="Unknown" value={draft.estimatedCost} disabled={pending} onChange={e => change('estimatedCost', e.target.value)} />
        </Field>
      </div>
      <p className="text-xs text-muted">Leave the cost blank if unknown. Enter 0 for a free event.</p>
      <FormError error={error} />
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" className={secondaryButton} disabled={pending} onClick={onCancel}>Cancel</button>
        <button className={primaryButton} disabled={pending}>{pending ? 'Saving…' : event ? 'Save changes' : 'Save event'}</button>
      </div>
    </form>
  );
}
