import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getEvent } from '../../api/events.js';
import { categoryLabels, formatLongDate, formatMoney, statusLabels } from '../../lib/format.js';
import { useApiData } from '../../lib/useApiData.js';
import { paths } from '../../routes/paths.js';
import { RequestError } from '../PageMessage.jsx';
import EventEditorDialog from './EventEditorDialog.jsx';
import { DeleteEventDialog, MoveEventDialog } from './EventActionDialogs.jsx';
import Modal, { primaryButton, secondaryButton } from './Modal.jsx';

/** Shared planning detail; the existing Event & gallery page keeps its own role. */
export default function PlannerEventDialog({ trip, eventId, onClose, onChanged }) {
  const resource = useApiData(signal => getEvent(eventId, signal), [trip.id, eventId, trip.updatedAt]);
  const [view, setView] = useState('detail');
  const event = resource.data?.event;
  const mismatch = event && event.tripId !== trip.id;
  const changed = updated => { resource.reload(); setView('detail'); onChanged?.(updated); };
  if (event && !mismatch) {
    if (view === 'edit') return <EventEditorDialog trip={trip} event={event} onSaved={changed} onClose={() => setView('detail')} />;
    if (view === 'move' || view === 'unschedule') return <MoveEventDialog trip={trip} event={event} defaultDate={view === 'unschedule' ? 'unscheduled' : undefined} onSaved={changed} onClose={() => setView('detail')} />;
    if (view === 'delete') return <DeleteEventDialog event={event} onClose={() => setView('detail')}
      onMove={event.origin === 'planned' ? () => setView('unschedule') : undefined}
      onDeleted={() => { onChanged?.(null); onClose(); }} />;
  }
  return (
    <Modal title="Event details" onClose={onClose}>
      {(resource.error || mismatch) && <RequestError error={mismatch ? { status: 404 } : resource.error} notFoundTitle="Event not found" />}
      {!event && !resource.error && <p role="status" className="text-sm text-muted">Loading event…</p>}
      {event && !mismatch && <div className="space-y-4">
        <h3 className="font-serif text-xl font-bold">{event.name}</h3>
        <p className="text-sm text-muted">{event.place.address}</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-3 text-sm">
          <dt className="text-muted">Planned day</dt><dd>{event.plannedDate ? formatLongDate(event.plannedDate) : 'Unscheduled'}</dd>
          <dt className="text-muted">Category</dt><dd>{categoryLabels[event.category]}</dd>
          <dt className="text-muted">Estimated cost</dt><dd>{event.estimatedCostCents === null ? 'Unknown' : formatMoney(event.estimatedCostCents, trip.currency)}</dd>
        </dl>
        <div className="rounded-lg bg-peach p-4 text-sm"><p className="mb-2 text-xs text-rust">Planning note</p><p className="whitespace-pre-wrap">{event.planningNote || 'No planning note yet.'}</p></div>
        <p className="text-xs text-muted">{statusLabels[event.status]} · Actual visits, spending, photos and reflections are managed in Journal.</p>
        {event.origin === 'planned' && <div className="flex flex-wrap gap-3">
          <button className={primaryButton} onClick={() => setView('edit')}>Edit event</button>
          <button className={secondaryButton} onClick={() => setView('move')}>Move event</button>
          <Link className={secondaryButton} to={paths.itinerary(trip.id, event.plannedDate ?? 'unscheduled')}>View itinerary</Link>
        </div>}
        <div className="flex flex-wrap items-center gap-4 border-t border-line pt-4 text-sm text-rust">
          <Link to={paths.journal(trip.id, event.visit?.visitDate ?? event.plannedDate ?? undefined, { event: event.id })}>Record / edit in Journal</Link>
          <Link to={paths.memories(trip.id, { event: event.id })}>View memories</Link>
          <button className="ml-auto cursor-pointer underline" onClick={() => setView('delete')}>Delete event</button>
        </div>
      </div>}
    </Modal>
  );
}
