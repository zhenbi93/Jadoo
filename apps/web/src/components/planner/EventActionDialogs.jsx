import { useState } from 'react';
import { deleteEvent, updateEvent } from '../../api/events.js';
import { isTripDate } from '../../lib/planning.js';
import { useMutation } from '../../lib/useMutation.js';
import DaySelect from './DaySelect.jsx';
import Modal, { Field, FormError, primaryButton, secondaryButton } from './Modal.jsx';

export function MoveEventDialog({ trip, event, defaultDate, onSaved, onClose }) {
  const [date, setDate] = useState(defaultDate ?? event.plannedDate ?? 'unscheduled');
  const mutation = useMutation();
  const valid = date === 'unscheduled' || isTripDate(trip, date);
  return (
    <Modal title="Move this event" onClose={onClose} busy={mutation.pending}>
      <p className="mb-4 text-sm text-muted">{event.name} is kept. Only its planned day changes.</p>
      <form onSubmit={e => { e.preventDefault(); if (valid) mutation.run(() => updateEvent(event.id, { plannedDate: date === 'unscheduled' ? null : date }), result => onSaved(result.event)); }}>
        <Field label="Planned day"><DaySelect trip={trip} value={date} disabled={mutation.pending} onChange={value => { setDate(value); mutation.clearError(); }} /></Field>
        <FormError error={mutation.error} />
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" className={secondaryButton} disabled={mutation.pending} onClick={onClose}>Cancel</button>
          <button className={primaryButton} disabled={mutation.pending || !valid}>{mutation.pending ? 'Moving…' : 'Move event'}</button>
        </div>
      </form>
    </Modal>
  );
}

export function DeleteEventDialog({ event, onDeleted, onClose, onMove }) {
  const mutation = useMutation();
  return (
    <Modal title="Delete this event?" onClose={onClose} busy={mutation.pending}>
      <p className="text-sm">{event.name}</p>
      <p className="mt-3 text-sm text-muted">This permanently removes the event and any visit record, expense items and photos attached to it.</p>
      {onMove && <button type="button" className="mt-3 cursor-pointer text-sm text-rust underline" disabled={mutation.pending} onClick={onMove}>Keep it in Unscheduled instead</button>}
      <FormError error={mutation.error} />
      <div className="mt-5 flex justify-end gap-3">
        <button className={secondaryButton} disabled={mutation.pending} onClick={onClose}>Keep event</button>
        <button className={`${primaryButton} bg-rust text-white`} disabled={mutation.pending} onClick={() => mutation.run(() => deleteEvent(event.id), onDeleted)}>{mutation.pending ? 'Deleting…' : 'Delete event'}</button>
      </div>
    </Modal>
  );
}
