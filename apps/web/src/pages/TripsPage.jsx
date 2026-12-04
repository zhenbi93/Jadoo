import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getTrips } from '../api/trips.js';
import DeleteTripDialog from '../components/DeleteTripDialog.jsx';
import PageMessage, { RequestError } from '../components/PageMessage.jsx';
import TripCardActions from '../components/TripCardActions.jsx';
import { formatDateRange, localToday, plural } from '../lib/format.js';
import { defaultTripCover, getTripCoverImage } from '../lib/tripCovers.js';
import { useApiData } from '../lib/useApiData.js';
import { paths } from '../routes/paths.js';
import { useAuth } from '../stores/auth.js';
import '../trips.css';

const labels = { in_progress: 'In progress', upcoming: 'Upcoming', completed: 'Completed' };
const filters = [
  { id: 'all', label: 'All trips' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'past', label: 'Past' },
];
const emptyFilterTitles = { upcoming: 'No upcoming trips', past: 'No past trips' };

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

function TripCard({ trip, filter, onDelete }) {
  const cover = getTripCoverImage(trip);
  const [failedCover, setFailedCover] = useState(null);
  const image = failedCover === cover ? defaultTripCover : cover;

  return (
    <article className="trip-card">
      <img
        className={image === defaultTripCover ? 'trip-default-cover' : undefined}
        src={image}
        onError={image === defaultTripCover ? undefined : () => setFailedCover(cover)}
        alt=""
        width="920"
        height="420"
        loading="lazy"
      />
      <TripCardActions trip={trip} editTo={paths.editTrip(trip.id, { filter })} onDelete={onDelete} />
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
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [revision, setRevision] = useState(0);
  const listHeading = useRef(null);
  const focusAfterDelete = useRef(false);
  const filter = filters.find(({ id }) => id === searchParams.get('filter'))?.id ?? 'all';
  const today = localToday();
  const { data, status, error } = useApiData((signal) => getTrips({ filter, today }, signal), [filter, today, revision]);
  const current = data?.current;
  const emptyAccount = status === 'success' && data.counts.all === 0;

  useEffect(() => {
    if (status === 'success' && focusAfterDelete.current) {
      listHeading.current?.focus();
      focusAfterDelete.current = false;
    }
  }, [status, data]);

  if (status === 'loading' && !data) {
    return (
      <div className="trips-page">
        <main className="trip-container trip-main">
          <PageMessage title="Loading trips…" />
        </main>
      </div>
    );
  }

  return (
    <div className="trips-page">
      <main className="trip-container trip-main">
        <TripsIntro>
          {!emptyAccount && (
            <Link to={paths.newTrip()} className="trip-action trip-create"><span aria-hidden="true">+</span> Create trip</Link>
          )}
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
            <h2 id="your-trips-heading" ref={listHeading} tabIndex={-1}>Your trips</h2>
            {data && !emptyAccount && <p>{plural(data.counts.all, 'trip')}</p>}
          </div>
          {!emptyAccount && (
            <nav className="trip-filters" aria-label="Filter trips">
              {filters.map(({ id, label }) => (
                <Link key={id} to={paths.trips({ filter: id })} aria-current={filter === id ? 'page' : undefined}>
                  <span className="trip-filter-label">
                    {label} {data && <span>{data.counts[id]}</span>}
                  </span>
                </Link>
              ))}
            </nav>
          )}
          {emptyAccount && (
            <div className="trip-list-empty">
              <h3>No trips yet</h3>
              <p>Create a trip to start planning your itinerary.</p>
              <Link to={paths.newTrip()} className="trip-action"><span aria-hidden="true">+</span> Create trip</Link>
            </div>
          )}
          {status === 'loading' && <PageMessage title="Loading trips…" />}
          {status === 'error' && <RequestError error={error} />}
          {status === 'success' && !emptyAccount && (
            data.trips.length > 0 ? (
              <div className="trip-grid">
                {data.trips.map((trip) => (
                  <TripCard key={trip.id} trip={trip} filter={filter} onDelete={(trip, trigger) => setDeleteTarget({ trip, trigger })} />
                ))}
              </div>
            ) : (
              <div className="trip-list-empty">
                <h3>{emptyFilterTitles[filter]}</h3>
                <Link className="trip-list-empty-link" to={paths.trips()}>View all trips <span aria-hidden="true">→</span></Link>
              </div>
            )
          )}
        </section>
      </main>
      {deleteTarget && (
        <DeleteTripDialog
          trip={deleteTarget.trip}
          onCancel={() => {
            deleteTarget.trigger.focus();
            setDeleteTarget(null);
          }}
          onDeleted={() => {
            focusAfterDelete.current = true;
            setDeleteTarget(null);
            setRevision((value) => value + 1);
          }}
        />
      )}
    </div>
  );
}
