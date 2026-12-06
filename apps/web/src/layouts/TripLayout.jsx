import { NavLink, Outlet, useParams } from 'react-router-dom';
import { getTrip } from '../api/trips.js';
import { RequestError } from '../components/PageMessage.jsx';
import TripHeading from '../components/TripHeading.jsx';
import { localToday } from '../lib/format.js';
import { useApiData } from '../lib/useApiData.js';
import { paths, tripTabs } from '../routes/paths.js';

// Trip header and the five trip tabs (Figma 04–08). Child pages read the trip with useOutletContext().
export default function TripLayout() {
  const { tripId } = useParams();
  const { status, data, error } = useApiData(
    (signal) => getTrip(tripId, { today: localToday() }, signal),
    [tripId],
  );
  const trip = data?.trip?.id === tripId ? data.trip : null;

  return (
    <main className="mx-auto max-w-[1440px] px-6 pb-16 md:px-12">
      {status === 'error' && (
        <div className="pt-10">
          <RequestError error={error} notFoundTitle="Trip not found" backTo={paths.trips()} backLabel="Back to My trips" />
        </div>
      )}
      {status !== 'error' && !trip && <p className="pt-[25px] text-sm text-muted" role="status">Loading trip…</p>}
      {trip && (
        <>
          <div className="pt-[25px]">
            <TripHeading trip={trip} />
          </div>

          <nav className="mt-[42px] flex overflow-x-auto border-b border-line [scrollbar-width:none]" aria-label="Trip sections">
            {tripTabs.map(({ id, label }) => (
              <NavLink
                key={id}
                to={paths.tripTab(tripId, id)}
                ref={(link) => {
                  // On narrow screens the tab row scrolls; keep the active tab visible.
                  if (link?.getAttribute('aria-current') === 'page') link.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                }}
                className={({ isActive }) => `relative shrink-0 pr-7 pb-[17px] text-sm md:w-[151px] md:pr-0 ${isActive ? 'text-rust' : 'text-muted'}`}
              >
                {({ isActive }) => (
                  <span className="relative inline-block">
                    {label}
                      {isActive && (
                  <span className="absolute left-0 right-0 bottom-[-17px] h-[3px] rounded-full bg-brand" />
                )}
              </span>
            )}
              </NavLink>
            ))}
          </nav>

          <Outlet context={{ trip }} />
        </>
      )}
    </main>
  );
}
