import { formatDateRange, plural } from '../lib/format.js';

/** "ROME, ITALY / YOUR TRIP", the trip name, and its dates (Figma trip header). */
export default function TripHeading({ trip, onEditDates }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <p className="text-[11px] whitespace-pre text-rust uppercase">{`${trip.destination}  /  Your trip`}</p>
        <h1 className="mt-[15px] font-serif text-[34px] leading-[1.45] font-bold">{trip.name}</h1>
        <p className="mt-2 text-[13px] whitespace-pre-wrap text-muted">
          {`${formatDateRange(trip.startDate, trip.endDate)}  ·  ${plural(trip.totalDays, 'day')}`}
        </p>
      </div>
      {onEditDates && <button type="button" onClick={onEditDates} className="shrink-0 cursor-pointer self-start rounded-[9px] border border-line bg-white px-4 py-3 text-[13px] sm:mt-7">Edit travel dates</button>}
    </div>
  );
}
