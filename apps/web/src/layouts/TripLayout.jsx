import { Link, NavLink, Outlet, useParams } from 'react-router-dom';
import { paths, tripTabs } from '../routes/paths.js';

// Shared header for the five trip tabs (Figma 04–08).
export default function TripLayout() {
  const { tripId } = useParams();

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <Link to={paths.trips()} className="text-sm text-slate-600">← My trips</Link>
      {/* Replace with the trip name and dates from GET /api/trips/:tripId. */}
      <h1 className="mt-3 text-3xl font-semibold">Trip {tripId}</h1>

      <nav className="mt-6 flex gap-8 border-b border-slate-200" aria-label="Trip sections">
        {tripTabs.map(({ id, label }) => (
          <NavLink
            key={id}
            to={paths.tripTab(tripId, id)}
            className={({ isActive }) => (
              isActive ? '-mb-px border-b-2 border-orange-600 pb-3 text-orange-700' : 'pb-3 text-slate-600'
            )}
          >
            {label}
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </main>
  );
}
