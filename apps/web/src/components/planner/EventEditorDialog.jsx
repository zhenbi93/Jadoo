import { useState } from 'react';
import { createEvent, updateEvent } from '../../api/events.js';
import { useMutation } from '../../lib/useMutation.js';
import EventForm from './EventForm.jsx';
import Modal from './Modal.jsx';
import { useDraftGuard } from './DraftGuard.jsx';

export default function EventEditorDialog({ trip, event, place, defaultDate, onSaved, onClose }) {
  const [dirty, setDirty] = useState(false);
  const mutation = useMutation();
  const guard = useDraftGuard(dirty, mutation.pending, () => setDirty(false));
  const close = () => guard.attempt(onClose);
  return (
    <>
      <Modal title={event ? 'Edit event' : 'New event'} onClose={close} busy={mutation.pending}>
        <EventForm trip={trip} event={event} place={place ?? event?.place} defaultDate={defaultDate}
          pending={mutation.pending} error={mutation.error} onDirtyChange={setDirty} onEdit={mutation.clearError}
          onCancel={close} onSubmit={payload => mutation.run(
            () => event ? updateEvent(event.id, payload) : createEvent(trip.id, payload),
            result => guard.allow(() => onSaved(result.event)),
          )} />
      </Modal>
      {guard.dialog}
    </>
  );
}
