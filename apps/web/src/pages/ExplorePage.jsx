import { useLayoutEffect, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { createEvent, getEvents, updateEvent } from '../api/events.js';
import EventForm from '../components/planner/EventForm.jsx';
import PlannerEventDialog from '../components/planner/PlannerEventDialog.jsx';
import PlanningMap from '../components/planner/PlanningMap.jsx';
import { useDraftGuard } from '../components/planner/DraftGuard.jsx';
import { secondaryButton } from '../components/planner/Modal.jsx';
import { RequestError } from '../components/PageMessage.jsx';
import { isTripDate } from '../lib/planning.js';
import { useApiData } from '../lib/useApiData.js';
import { useMutation } from '../lib/useMutation.js';
import { paths } from '../routes/paths.js';

export default function ExplorePage({ MapComponent = PlanningMap }) {
  const { trip } = useOutletContext();
  return <ExploreWorkspace key={trip.id} trip={trip} MapComponent={MapComponent} />;
}
function ExploreWorkspace({ trip, MapComponent }) {
  const [query, setQuery] = useSearchParams();
  const date = query.get('date') ?? 'unscheduled';
  const selectedId = query.get('event');
  const resource = useApiData(signal => getEvents(trip.id, {}, signal), [trip.id, trip.updatedAt]);
  const events = (resource.data?.events ?? []).filter(event => event.origin === 'planned');
  const selected = events.find(event => event.id === selectedId);
  const [candidate, setCandidate] = useState(null);
  const [dropping, setDropping] = useState(false);
  const [editKey, setEditKey] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [details, setDetails] = useState(false);
  const [notice, setNotice] = useState('');
  const mutation = useMutation();
  const guard = useDraftGuard(dirty, mutation.pending, () => {
    setDirty(false); setCandidate(null); setEditKey(value => value + 1);
  });
  useLayoutEffect(() => {
    setCandidate(null); setDirty(false); setDetails(false); setEditKey(value => value + 1);
  }, [date, selectedId]);
  const valid = date === 'unscheduled' || isTripDate(trip, date);
  function choose(id, place = null) {
    setEditKey(value => value + 1); setDirty(false); setCandidate(place); setDropping(false); setNotice(''); mutation.clearError();
    const next = new URLSearchParams(query);
    if (id) next.set('event', id); else next.delete('event');
    // A candidate is transient; refreshing still returns to the last saved event.
    if (!place) setQuery(next, { replace: true });
  }
  function saved(result) {
    setDirty(false); setCandidate(null); setNotice('Event saved.');
    resource.reload();
    const next = new URLSearchParams(query); next.set('event', result.event.id); guard.allow(() => setQuery(next, { replace: true }));
  }
  if (!valid) return <p role="alert" className="mt-8 text-rust">Choose a date within this trip.</p>;
  return <section className="pt-6" aria-label="Map event planner">
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="font-serif text-[26px] font-bold">{dropping ? 'Choose a spot on the map.' : 'Find your next stop.'}</h2><p className="mt-1 text-[13px] text-muted">Search a place, save an event, and give it a day.</p></div>
      <button className={secondaryButton} disabled={mutation.pending} onClick={() => guard.attempt(() => { choose(null); setDropping(!dropping); })}>{dropping ? 'Cancel pin placement' : '+ Drop a pin'}</button>
    </div>
    {notice && <p role="status" className="mb-3 text-sm text-forest">{notice}</p>}
    {resource.error && <RequestError error={resource.error} />}
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.66fr)_minmax(330px,1fr)]">
      <div className="min-w-0"><MapComponent trip={trip} events={events} selectedId={candidate ? null : selectedId} candidate={candidate} dropping={dropping} searchable disabled={mutation.pending} onSelect={id => guard.attempt(() => choose(id))} onCandidate={place => guard.attempt(() => choose(null, place))} />
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Saved places">{events.map((event, i) => <button key={event.id} className={`cursor-pointer rounded-lg border px-3 py-2 text-xs ${event.id === selectedId ? 'border-brand bg-peach' : 'border-line bg-white'}`} disabled={mutation.pending} onClick={() => guard.attempt(() => choose(event.id))}>{i + 1}. {event.name}</button>)}</div>
      </div>
      <aside className="rounded-xl border border-line bg-white p-6">
        {candidate || selected ? <>
          <span className="rounded-full bg-peach px-3 py-1 text-xs text-rust">{candidate ? 'New event · not saved' : 'Planned event'}</span>
          <h3 className="mt-4 mb-4 font-serif text-2xl font-bold">{candidate?.name ?? (candidate ? 'Pinned location' : selected.name)}</h3>
          <EventForm key={`${editKey}:${candidate ? JSON.stringify(candidate) : `${selected.id}:${selected.updatedAt}`}`} trip={trip} event={candidate ? undefined : selected} place={candidate ?? selected.place} defaultDate={date} pending={mutation.pending} error={mutation.error} onDirtyChange={setDirty} onEdit={mutation.clearError} onCancel={() => guard.attempt(() => choose(null))} onSubmit={payload => mutation.run(() => candidate ? createEvent(trip.id, payload) : updateEvent(selected.id, payload), saved)} />
          {!candidate && <div className="mt-4 flex flex-wrap gap-4 border-t border-line pt-4 text-sm text-rust"><button className="cursor-pointer underline" onClick={() => guard.attempt(() => { choose(selected.id); setDetails(true); })}>Open event details</button><Link to={paths.itinerary(trip.id, selected.plannedDate ?? 'unscheduled', { event: selected.id })}>View itinerary →</Link></div>}
        </> : <><h3 className="font-serif text-2xl font-bold">A place for your next idea.</h3><p className="mt-3 text-sm text-muted">Search for a place or drop a pin to create an event. Select a saved place to edit its plan.</p>{resource.status === 'loading' && <p role="status" className="mt-3 text-sm">Loading saved events…</p>}{selectedId && resource.status === 'success' && <p role="alert" className="mt-3 text-sm text-rust">Planned event not found in this trip.</p>}</>}
      </aside>
    </div>
    <Link className="mt-5 inline-block text-sm text-rust" to={paths.itinerary(trip.id, date)}>← Return to itinerary</Link>
    {details && selected && <PlannerEventDialog trip={trip} eventId={selected.id} onClose={() => setDetails(false)} onChanged={updated => { resource.reload(); if (!updated) choose(null); setNotice(updated ? 'Event updated.' : 'Event deleted.'); }} />}
    {guard.dialog}
  </section>;
}
