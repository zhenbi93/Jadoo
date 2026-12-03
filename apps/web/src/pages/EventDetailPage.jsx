import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getEvent } from '../api/events.js';
import { getTrip } from '../api/trips.js';
import PageMessage, { RequestError } from '../components/PageMessage.jsx';
import {
  categoryLabels, formatLongDate, formatMoney, formatShortDateTime, localToday, padNumber, plural, statusLabels,
} from '../lib/format.js';
import { useApiData } from '../lib/useApiData.js';
import { paths } from '../routes/paths.js';

const card = 'rounded-2xl border border-line bg-white';
const cardTitle = 'font-serif text-xl leading-[1.45] font-bold';

function Row({ label, children, className = '' }) {
  return (
    <div className={`flex items-start gap-3 text-[13px] leading-[1.45] ${className}`}>
      <p className="min-w-0 flex-1 text-muted">{label}</p>
      <div className="text-right text-ink">{children}</div>
    </div>
  );
}

const Divider = () => <hr className="border-line" />;

function PhotoGallery({ event, trip }) {
  const [index, setIndex] = useState(0);
  const photos = event.photos;
  const photo = photos[index];

  return (
    <section className={`${card} flex flex-col gap-3 p-5`} aria-labelledby="photos-heading">
      <div className="flex items-start gap-3">
        <h2 id="photos-heading" className={`${cardTitle} flex-1`}>Photos from this visit</h2>
        <p className="text-right text-xs text-muted">{plural(photos.length, 'photo')}</p>
      </div>

      {photo ? (
        <>
          <img src={photo.url} alt={photo.caption ?? `Photo from ${event.name}`} className="h-[348px] w-full rounded-[10px] object-cover" />
          <p className="text-xs whitespace-pre text-muted">
            {`${padNumber(index + 1)} / ${padNumber(photos.length)}${photo.caption ? `   ·   ${photo.caption}` : ''}`}
          </p>
        </>
      ) : (
        <p className="flex h-[200px] items-center justify-center rounded-[10px] bg-mist text-xs text-muted">
          No photos for this visit yet.
        </p>
      )}

      <div className="flex items-start gap-3">
        {photos.length > 0 && (
          <div className="flex flex-wrap gap-3" role="group" aria-label="Choose a photo">
            {photos.map((item, itemIndex) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setIndex(itemIndex)}
                aria-pressed={itemIndex === index}
                aria-label={`Show photo ${itemIndex + 1}`}
                className={`h-[60px] w-[92px] cursor-pointer overflow-hidden rounded-md ${itemIndex === index ? 'border-2 border-rust' : 'border border-line'}`}
              >
                <img src={item.url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
        <div className="min-w-0 flex-1 leading-[1.45]">
          <p className="text-[13px]">{`${event.place.name ?? event.name}, ${trip.city}`}</p>
          <p className="mt-3 text-[11px] text-muted">Only you can see these memories.</p>
        </div>
      </div>
    </section>
  );
}

function PersonalNote({ event, tripId }) {
  const { visit } = event;
  return (
    <section className={`${card} flex flex-col gap-3 p-5`} aria-labelledby="note-heading">
      <div className="flex items-start gap-3">
        <h2 id="note-heading" className={`${cardTitle} flex-1`}>My personal note</h2>
        <Link
          to={paths.journal(tripId, visit?.visitDate ?? event.plannedDate ?? undefined, { event: event.id })}
          className="text-right text-xs text-rust"
        >
          Edit in Journal →
        </Link>
      </div>
      <p className={`text-sm leading-[1.45] ${visit?.reflection ? 'text-ink' : 'text-muted'}`}>
        {visit?.reflection ?? 'No note yet. Add one in the Journal.'}
      </p>
      {visit && (
        <p className="text-[11px] whitespace-pre text-muted">{`Saved with this visit  ·  ${formatLongDate(visit.visitDate)}`}</p>
      )}
    </section>
  );
}

function VisitInfo({ event }) {
  const { visit } = event;
  const statusColor = { visited: 'text-forest', skipped: 'text-rust', planned: 'text-muted' }[event.status];
  let when = 'Not scheduled';
  if (visit) when = formatShortDateTime(visit.visitDate, visit.visitTime);
  else if (event.plannedDate) when = `Planned for ${formatShortDateTime(event.plannedDate)}`;

  return (
    <section className={`${card} flex flex-col gap-[14px] p-6`} aria-labelledby="visit-heading">
      <h2 id="visit-heading" className={cardTitle}>Your visit</h2>
      <Row label="Status"><span className={statusColor}>{statusLabels[event.status]}{event.origin === 'unplanned' ? ' · unplanned' : ''}</span></Row>
      <Row label="Category">{categoryLabels[event.category]}</Row>
      <Row label="When">{when}</Row>
      <Divider />
      <p className="text-xs leading-[1.45] text-muted">{event.place.address}</p>
    </section>
  );
}

function BudgetComparison({ event, currency }) {
  const { visit } = event;
  if (visit?.status === 'skipped') {
    return <p className="rounded-lg bg-canvas p-[10px] text-xs text-muted">Skipped, so nothing was spent.</p>;
  }
  if (event.origin === 'unplanned' || event.estimatedCostCents === null || visit?.actualCostCents == null) return null;

  const difference = visit.actualCostCents - event.estimatedCostCents;
  if (difference > 0) {
    return <p className="rounded-lg bg-peach p-[10px] text-xs text-rust">{formatMoney(difference, currency)} over estimate</p>;
  }
  return (
    <p className="rounded-lg bg-mint p-[10px] text-xs text-forest">
      {difference < 0 ? `${formatMoney(-difference, currency)} under estimate` : 'Right on estimate'}
    </p>
  );
}

function Spending({ event, currency }) {
  const actual = event.visit?.actualCostCents ?? null;
  const items = event.visit?.expenseItems ?? [];

  return (
    <section className={`${card} flex flex-col gap-[14px] p-6`} aria-labelledby="spending-heading">
      <h2 id="spending-heading" className={cardTitle}>What I spent</h2>
      <div className="flex items-center gap-3 leading-[1.45]">
        {actual === null ? (
          <p className="flex-1 font-serif text-xl font-bold text-rust">Not recorded</p>
        ) : (
          <p className="flex-1 font-serif text-[34px] font-bold">{formatMoney(actual, currency)}</p>
        )}
        <p className="text-right text-[11px] text-muted">{`${currency} · Actual cost`}</p>
      </div>
      {actual === null && <p className="-mt-2 text-xs text-muted">It is not counted as {formatMoney(0, currency)}.</p>}
      {event.origin === 'planned' && (
        <Row label="Estimated cost">
          {event.estimatedCostCents === null ? 'Not set' : formatMoney(event.estimatedCostCents, currency)}
        </Row>
      )}
      <BudgetComparison event={event} currency={currency} />
      <Divider />
      <p className="text-[13px]">Expense breakdown</p>
      {items.length === 0 && <p className="text-xs text-muted">No breakdown recorded.</p>}
      {items.map((item) => (
        <Row key={item.id} label={`${item.label} · ${item.quantity} × ${formatMoney(item.unitAmountCents, currency)}`}>
          {formatMoney(item.totalCents, currency)}
        </Row>
      ))}
      <Divider />
      <Row label="Total recorded" className="text-sm">
        {actual === null ? '—' : formatMoney(actual, currency)}
      </Row>
    </section>
  );
}

// Figma 07-1 · Event & gallery.
export default function EventDetailPage() {
  const { tripId, eventId } = useParams();
  const eventState = useApiData((signal) => getEvent(eventId, signal), [eventId]);
  const tripState = useApiData((signal) => getTrip(tripId, { today: localToday() }, signal), [tripId]);
  const event = eventState.data?.event;
  const trip = tripState.data?.trip;
  const failed = eventState.status === 'error' ? eventState.error : tripState.status === 'error' ? tripState.error : null;
  const mismatch = event && trip && event.tripId !== trip.id;

  let content;
  if (failed || mismatch) {
    content = (
      <RequestError
        error={mismatch ? { status: 404 } : failed}
        notFoundTitle="Event not found"
        backTo={trip ? paths.memories(trip.id) : paths.trips()}
        backLabel={trip ? 'Back to Memories' : 'Back to My trips'}
      />
    );
  } else if (!event || !trip || event.id !== eventId) {
    content = <PageMessage title="Loading…" />;
  } else {
    const visitDate = event.visit?.visitDate ?? event.plannedDate;
    const meta = [visitDate && formatLongDate(visitDate), event.visit?.visitTime, trip.destination].filter(Boolean).join('  ·  ');

    content = (
      <>
        <div className="flex flex-col gap-2">
          <Link to={paths.memories(trip.id)} className="text-[13px] whitespace-pre text-rust">
            {`←  Memories  /  ${trip.name}`}
          </Link>
          <h1 className="font-serif text-[34px] leading-[1.45] font-bold">{event.name}</h1>
          <p className="text-[13px] whitespace-pre text-muted">{meta}</p>
        </div>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,824fr)_minmax(0,496fr)]">
          <div className="flex flex-col gap-5">
            <PhotoGallery event={event} trip={trip} />
            <PersonalNote event={event} tripId={trip.id} />
          </div>
          <div className="flex flex-col gap-5">
            <VisitInfo event={event} />
            <Spending event={event} currency={trip.currency} />
            {event.planningNote && (
              <section className="flex flex-col gap-[14px] rounded-2xl border border-line bg-peach p-6 leading-[1.45]" aria-labelledby="next-time-heading">
                <h2 id="next-time-heading" className="font-serif text-lg font-bold">A note for next time</h2>
                <p className="text-[13px]">{event.planningNote}</p>
                <p className="text-[11px] text-muted">From your event notes</p>
              </section>
            )}
          </div>
        </div>
      </>
    );
  }

  return <main className="mx-auto max-w-[1440px] px-6 pt-6 pb-8 md:px-12">{content}</main>;
}
