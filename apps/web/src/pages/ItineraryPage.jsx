import { useEffect, useState } from 'react';
import { Link, Navigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { getEvents } from '../api/events.js';
import { getRoute } from '../api/routes.js';
import RoutePanel from '../components/planner/RoutePanel.jsx';
import { getDays } from '../api/trips.js';
import { RequestError } from '../components/PageMessage.jsx';
import { MoveEventDialog } from '../components/planner/EventActionDialogs.jsx';
import ItineraryList from '../components/planner/ItineraryList.jsx';
import PlanningMap from '../components/planner/PlanningMap.jsx';
import SelectedEventDialog from '../components/planner/SelectedEventDialog.jsx';
import { primaryButton } from '../components/planner/Modal.jsx';
import { datesInRange, formatShortDate, formatLongDate, formatMoney } from '../lib/format.js';
import { defaultTripDay, isTripDate } from '../lib/planning.js';
import { useApiData } from '../lib/useApiData.js';
import { paths } from '../routes/paths.js';

export default function ItineraryPage({ MapComponent = PlanningMap }) {
  const { trip } = useOutletContext();
  const { date } = useParams();
  if (!date) return <Navigate to={paths.itinerary(trip.id, defaultTripDay(trip))} replace />;
  if (date !== 'unscheduled' && !isTripDate(trip, date)) return <p role="alert" className="mt-8 text-rust">Choose a date within this trip.</p>;
  return <DayWorkspace key={`${trip.id}:${date}`} trip={trip} date={date} MapComponent={MapComponent} />;
}
function DayWorkspace({ trip, date, MapComponent }) {
  const [query, setQuery] = useSearchParams();
  const [moving, setMoving] = useState(null);
  const [preview, setPreview] = useState(null);
  const resource = useApiData(async signal => {
    const [list, summary, route] = await Promise.all([getEvents(trip.id, { date }, signal), getDays(trip.id, {}, signal), date === 'unscheduled' ? Promise.resolve(null) : getRoute(trip.id, date, signal)]);
    return { ...list, ...summary, route };
  }, [trip.id, date, trip.updatedAt]);
  useEffect(() => { setPreview(null); }, [resource.data]);
  const events = resource.data?.events ?? [];
  const selectedId = query.get('event');
  const day = resource.data?.days.find(day => day.date === date);
  const unscheduled = date === 'unscheduled';
  function select(event) { const next = new URLSearchParams(query); next.set('event', event); setQuery(next); }
  function refresh() { setPreview(null); resource.reload(); }
  return <section className="pt-6" aria-label="Daily itinerary">
    <nav aria-label="Travel days" className="mb-5 flex gap-3 overflow-x-auto pb-2">{[...datesInRange(trip.startDate, trip.endDate), 'unscheduled'].map((value, index) => <Link key={value} aria-current={date === value ? 'date' : undefined} className={`shrink-0 rounded-[9px] px-5 py-3 text-xs ${date === value ? 'bg-peach text-rust' : 'bg-white'}`} to={paths.itinerary(trip.id, value)}>{value === 'unscheduled' ? `Unscheduled${resource.data ? ` (${resource.data.unscheduledCount})` : ''}` : `${formatShortDate(value)} · Day ${index + 1}`}</Link>)}</nav>
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-serif text-[26px] font-bold">{unscheduled ? 'Places to arrange' : `${formatLongDate(date)} · Day ${day?.dayNumber ?? datesInRange(trip.startDate, date).length}`}</h2><p className="mt-1 text-[13px] text-muted">{unscheduled ? 'Saved events without a date.' : `${events.length} stops · ${formatMoney(day?.estimatedTotalCents ?? 0, trip.currency, { compact: true })} estimated`}</p></div><Link className={primaryButton} to={paths.explore(trip.id, { date })}>+ Add event</Link></div>
    {resource.error && <RequestError error={resource.error} />}
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(320px,1fr)_minmax(0,1.62fr)]">
      <div>{resource.status === 'loading' && !resource.data ? <p role="status" className="p-6 text-sm">Loading itinerary…</p> : events.length ? <ItineraryList events={events} trip={trip} date={date} selectedId={selectedId} onSelect={select} onMove={setMoving} onChanged={resource.reload} onOrderPreview={setPreview} /> : <div className="rounded-xl border border-line bg-white p-6"><h3 className="font-serif text-2xl font-bold">{unscheduled ? 'Keep ideas for later.' : 'A little room for discovery.'}</h3><p className="my-4 text-sm text-muted">{unscheduled ? 'Save a place now and choose its date later.' : 'Add a place from Explore to start planning this day.'}</p><Link className="text-sm text-rust" to={paths.explore(trip.id, { date })}>Find a place →</Link></div>}</div>
      <div className="min-w-0"><MapComponent trip={trip} events={preview ?? events} selectedId={selectedId} onSelect={select} polyline={resource.data?.route?.route?.encodedPolyline} stale={Boolean(preview) || resource.data?.route?.status === 'stale'} />
        <RoutePanel tripId={trip.id} date={date} stops={events.length} data={resource.data?.route} sorting={Boolean(preview)} onChanged={resource.reload} />
      </div>
    </div>
    <SelectedEventDialog onChanged={refresh} />
    {moving && <MoveEventDialog trip={trip} event={moving} onClose={() => setMoving(null)} onSaved={() => { setMoving(null); refresh(); }} />}
  </section>;
}
