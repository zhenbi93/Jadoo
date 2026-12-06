import { useState } from 'react';
import { NavLink, Outlet, useLocation, useMatch, useNavigate, useParams } from 'react-router-dom';
import { getTrip } from '../api/trips.js';
import { RequestError } from '../components/PageMessage.jsx';
import TripHeading from '../components/TripHeading.jsx';
import { requestPlanAction } from '../components/planner/DraftGuard.jsx';
import TravelDatesDialog from '../components/planner/TravelDatesDialog.jsx';
import { localToday } from '../lib/format.js';
import { useApiData } from '../lib/useApiData.js';
import { paths, tripTabs } from '../routes/paths.js';
import { isTripDate } from '../lib/planning.js';

// Trip header and the five trip tabs (Figma 04–08). Child pages read the trip with useOutletContext().
export default function TripLayout() {
  const { tripId } = useParams();
  const [editingDates, setEditingDates] = useState(false);
  const [notice, setNotice] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const itineraryMatch = useMatch('/trips/:tripId/itinerary/:date');
  const { status, data, error, reload } = useApiData(
    (signal) => getTrip(tripId, { today: localToday() }, signal),
    [tripId],
  );
  const trip = data?.trip?.id === tripId ? data.trip : null;
  function datesSaved({ trip: updated, movedToUnscheduled }) {
    setEditingDates(false);
    setNotice(`Travel dates saved.${movedToUnscheduled ? ` ${movedToUnscheduled} event(s) moved to Unscheduled.` : ''}`);
    reload();
    const date = itineraryMatch?.params.date;
    if (date && date !== 'unscheduled' && !isTripDate(updated, date)) {
      navigate(paths.itinerary(tripId, updated.startDate), { replace: true });
    } else if (location.pathname.endsWith('/explore')) {
      const query = new URLSearchParams(location.search);
      const contextDate = query.get('date');
      if (contextDate && contextDate !== 'unscheduled' && !isTripDate(updated, contextDate)) {
        query.set('date', 'unscheduled');
        navigate({ pathname: location.pathname, search: query.toString() }, { replace: true });
      }
    }
  }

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
            <TripHeading trip={trip} onEditDates={() => requestPlanAction(() => setEditingDates(true))} />
            {notice && <p role="status" className="mt-3 text-sm text-forest">{notice}</p>}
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

          <Outlet context={{ trip, refreshTrip: reload }} />
          {editingDates && <TravelDatesDialog key={trip.id} trip={trip} onSaved={datesSaved} onClose={() => setEditingDates(false)} />}
        </>
      )}
    </main>
  );
}
