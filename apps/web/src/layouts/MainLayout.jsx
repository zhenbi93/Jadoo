import { Link, NavLink, Outlet } from 'react-router-dom';
import { paths } from '../routes/paths.js';

// Site navigation bar shared by My trips, the trip pages, and the event page.
export default function MainLayout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-slate-900 text-white">
        <div className="mx-auto flex max-w-6xl items-center gap-8 px-6 py-4">
          <Link to={paths.trips()} className="text-2xl font-semibold text-orange-500">Jadoo.</Link>
          <nav aria-label="Main navigation">
            <NavLink
              to={paths.trips()}
              className={({ isActive }) => (isActive ? 'border-b-2 border-orange-500 pb-1' : 'pb-1 text-slate-300')}
            >
              My trips
            </NavLink>
          </nav>
          {/* Log out will call POST /api/auth/logout once authentication is added. */}
          <Link to={paths.login()} className="ml-auto rounded-lg bg-white px-4 py-2 text-sm text-slate-900">
            Log out
          </Link>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
