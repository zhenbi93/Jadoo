import { useState } from 'react';
import { updateTrip } from '../../api/trips.js';
import { localToday } from '../../lib/format.js';
import { travelDateErrors } from '../../lib/planning.js';
import { useMutation } from '../../lib/useMutation.js';
import Modal, { Field, FormError, inputStyle, primaryButton, secondaryButton } from './Modal.jsx';

export default function TravelDatesDialog({ trip, onSaved, onClose }) {
  const [draft, setDraft] = useState({ startDate: trip.startDate, endDate: trip.endDate });
  const [errors, setErrors] = useState({});
  const mutation = useMutation();
  const message = name => errors[name] ?? mutation.error?.details?.[name]?.[0];
  return (
    <Modal title="Travel dates" onClose={onClose} busy={mutation.pending}>
      <form noValidate onSubmit={e => {
        e.preventDefault();
        const found = travelDateErrors(draft);
        setErrors(found);
        if (!Object.keys(found).length) mutation.run(() => updateTrip(trip.id, draft, { today: localToday() }), onSaved);
      }} className="space-y-4">
        {['startDate', 'endDate'].map(name => <Field key={name} label={name === 'startDate' ? 'Start date' : 'End date'} error={message(name)}>
          <input type="date" className={inputStyle} value={draft[name]} disabled={mutation.pending} onChange={e => {
            setDraft(current => ({ ...current, [name]: e.target.value })); setErrors({}); mutation.clearError();
          }} />
        </Field>)}
        <p className="text-xs leading-relaxed text-muted">Extending keeps existing plans on their dates. Shortening moves plans outside the new dates to Unscheduled. Actual visits stay recorded.</p>
        <FormError error={mutation.error} />
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className={secondaryButton} disabled={mutation.pending} onClick={onClose}>Cancel</button>
          <button className={primaryButton} disabled={mutation.pending}>{mutation.pending ? 'Saving…' : 'Save travel dates'}</button>
        </div>
      </form>
    </Modal>
  );
}
