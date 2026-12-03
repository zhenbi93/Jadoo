import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { getMemories } from '../api/trips.js';
import DateScopeSelect from '../components/DateScopeSelect.jsx';
import MemoryMap from '../components/memories/MemoryMap.jsx';
import MemoryPanel from '../components/memories/MemoryPanel.jsx';
import PageMessage, { InvalidDateMessage, RequestError } from '../components/PageMessage.jsx';
import { datesInRange, isDateString, plural } from '../lib/format.js';
import { useApiData } from '../lib/useApiData.js';
import { paths } from '../routes/paths.js';

// Figma 07 · Memory board. URL: ?date=YYYY-MM-DD (default: whole trip) and ?event=<eventId> (selected memory).
export default function MemoriesPage() {
  const { tripId } = useParams();
  const { trip } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const date = searchParams.get('date') ?? 'all';
  const validDate = date === 'all' || isDateString(date);

  const request = useApiData(
    (signal) => (validDate ? getMemories(tripId, { date }, signal) : Promise.resolve(null)),
    [tripId, date],
  );
  const { status, error } = request;
  // While switching to an invalid date, the hook still holds the previous date's data for a moment.
  const data = validDate ? request.data : null;
  const memories = data?.memories ?? [];
  const selected = memories.find((memory) => memory.eventId === searchParams.get('event')) ?? memories[0];
  const dates = data?.dates.map((item) => item.date) ?? datesInRange(trip.startDate, trip.endDate);

  // Keeps the selected memory when it is also in the new date range.
  function changeDate(value) {
    const next = new URLSearchParams();
    if (value !== 'all') next.set('date', value);
    if (searchParams.get('event')) next.set('event', searchParams.get('event'));
    setSearchParams(next);
  }

  function select(eventId) {
    const next = new URLSearchParams(searchParams);
    next.set('event', eventId);
    setSearchParams(next, { replace: true });
  }

  return (
    <section className="pt-[28px]" aria-labelledby="memories-heading">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="memories-heading" className="font-serif text-[27px] leading-[1.45] font-bold">Little moments. Lasting memories.</h2>
          <p className="mt-1 text-[13px] whitespace-pre text-muted">
            {data
              ? `${plural(data.summary.visitedCount, 'visited place')}  ·  ${plural(data.summary.photoCount, 'photo')}`
              : ' '}
          </p>
        </div>
        <DateScopeSelect label="Show memories from" dates={dates} value={date} onChange={changeDate} />
      </div>

      <div className="mt-[31px]">
        {!validDate && <InvalidDateMessage backTo={paths.memories(tripId)} />}
        {status === 'error' && <RequestError error={error} />}
        {validDate && status === 'loading' && !data && <PageMessage title="Loading memories…" />}
        {data && memories.length === 0 && (
          <PageMessage
            title={date === 'all' ? 'No memories yet' : 'No memories for this day'}
            action={<Link to={paths.journal(tripId, date === 'all' ? undefined : date)} className="text-sm text-rust underline">Record a visit in the Journal</Link>}
          >
            Places you mark as visited in the Journal appear here with their photos and notes.
          </PageMessage>
        )}
        {data && selected && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,872fr)_minmax(0,448fr)]">
            <MemoryMap
              memories={memories}
              selectedId={selected.eventId}
              onSelect={select}
              center={{ lat: trip.lat ?? selected.lat, lng: trip.lng ?? selected.lng }}
            />
            <MemoryPanel key={selected.eventId} tripId={tripId} memory={selected} />
          </div>
        )}
      </div>

      {data && memories.length > 0 && (
        <p className="mt-4 text-xs text-muted">A pin or memory card opens its event and photo gallery.</p>
      )}
    </section>
  );
}
