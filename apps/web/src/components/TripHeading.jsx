import { formatDateRange, plural } from '../lib/format.js';

/** "ROME, ITALY / YOUR TRIP", the trip name, and its dates (Figma trip header). */
export default function TripHeading({ trip }) {
  return (
    <div>
      <p className="text-[11px] whitespace-pre text-rust uppercase">{`${trip.destination}  /  Your trip`}</p>
      <h1 className="mt-[15px] font-serif text-[34px] leading-[1.45] font-bold">{trip.name}</h1>
      <p className="mt-2 text-[13px] whitespace-pre text-muted">
        {`${formatDateRange(trip.startDate, trip.endDate)}  ·  ${plural(trip.totalDays, 'day')}`}
      </p>
    </div>
  );
}
