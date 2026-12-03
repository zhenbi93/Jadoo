import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import rome from '../assets/rome.webp';
import london from '../assets/london.webp';
import helsinki from '../assets/helsinki.webp';
import earth from '../assets/earth-western-hemisphere.jpg';
import { getTrips } from '../api/trips.js';
import PageMessage, { RequestError } from '../components/PageMessage.jsx';
import { formatDateRange, localToday, plural } from '../lib/format.js';
import { useApiData } from '../lib/useApiData.js';
import { paths } from '../routes/paths.js';
import { useAuth } from '../stores/auth.js';
import '../trips.css';

const demoCovers = {
  '0f9a2c44-1b3d-4e5f-8a6b-7c8d9e0f1a2b': rome,
  '2b8e5c13-4f6a-4d7b-9c8e-1a2b3c4d5e6f': london,
  '3c9f6d24-5a7b-4e8c-8d9f-2b3c4d5e6f70': helsinki,
};
const labels = { in_progress: 'In progress', upcoming: 'Upcoming', completed: 'Completed' };
const filters = [
  { id: 'all', label: 'All trips' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'past', label: 'Past' },
];

export function TripsIntro({ children }) {
  const name = useAuth((state) => state.user?.name);
  const firstName = name?.trim().split(/\s+/)[0];

  return (
    <section className="trip-intro" aria-labelledby="trip-page-heading">
      <div>
        <p className="trip-eyebrow">Your personal travel space</p>
        <h1 id="trip-page-heading">{firstName ? `Where to next, ${firstName}?` : 'Where to next?'}</h1>
        <p className="trip-lead">Make a plan worth looking forward to. Keep the moments worth remembering.</p>
      </div>
      {children}
    </section>
  );
}

function TripCard({ trip }) {
  const cover = demoCovers[trip.id] ?? trip.coverPhotoUrl ?? earth;
  const [failedCover, setFailedCover] = useState(null);
  const image = failedCover === cover ? earth : cover;

  return (
    <article className="trip-card">
      <img
        className={image === earth ? 'trip-default-cover' : undefined}
        src={image}
        onError={image === earth ? undefined : () => setFailedCover(cover)}
        alt=""
        width="920"
        height="420"
        loading="lazy"
      />
      <div className="trip-card-body">
        <h3>{trip.name}</h3>
        <p>{trip.destination}</p>
        <p className="trip-card-date">{formatDateRange(trip.startDate, trip.endDate)}</p>
        <div className="trip-card-footer">
          <span className={`trip-badge trip-badge--${trip.status}`}>{labels[trip.status]}</span>
          <Link to={paths.trip(trip.id)} aria-label={`Open ${trip.name}`}>
            Open <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function TripsPage() {
  const [searchParams] = useSearchParams();
  const filter = filters.find(({ id }) => id === searchParams.get('filter'))?.id ?? 'all';
  const today = localToday();
  const { data, status, error } = useApiData((signal) => getTrips({ filter, today }, signal), [filter, today]);
  const current = data?.current;

  return (
    <div className="trips-page">
      <main className="trip-container trip-main">
        <TripsIntro>
          <Link to={paths.newTrip()} className="trip-action trip-create"><span aria-hidden="true">+</span> Create trip</Link>
        </TripsIntro>

        {current && (
          <section className="trip-featured" aria-labelledby="current-trip-heading">
            <div className="trip-featured-content">
              <p className="trip-eyebrow">Happening now</p>
              <h2 id="current-trip-heading">{current.name}</h2>
              <p className="trip-details">
                {formatDateRange(current.startDate, current.endDate)} <span>·</span>
                Day {current.dayNumber} of {current.totalDays} <span>·</span> {current.destination}
              </p>
              <progress className="trip-progress" value={current.dayNumber} max={current.totalDays} aria-label="Trip progress" />
            </div>
            <Link to={paths.itinerary(current.id, today)} className="trip-action trip-continue">
              Continue Day {current.dayNumber} <span aria-hidden="true">→</span>
            </Link>
          </section>
        )}

        <section className="trip-list" aria-labelledby="your-trips-heading">
          <div className="trip-list-heading">
            <h2 id="your-trips-heading">Your trips</h2>
            {data && <p>{plural(data.counts.all, 'trip')}</p>}
          </div>
          <nav className="trip-filters" aria-label="Filter trips">
            {filters.map(({ id, label }) => (
              <Link key={id} to={paths.trips({ filter: id })} aria-current={filter === id ? 'page' : undefined}>
                <span className="trip-filter-label">
                  {label} {data && <span>{data.counts[id]}</span>}
                </span>
              </Link>
            ))}
          </nav>
          {status === 'loading' && <PageMessage title="Loading trips…" />}
          {status === 'error' && <RequestError error={error} />}
          {status === 'success' && (
            data.trips.length > 0 ? (
              <div className="trip-grid">
                {data.trips.map((trip) => <TripCard key={trip.id} trip={trip} />)}
              </div>
            ) : <p className="mt-6 text-muted">No trips to show.</p>
          )}
        </section>
      </main>
    </div>
  );
}
