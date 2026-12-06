import { Link, NavLink, Outlet, useMatch, useNavigate } from 'react-router-dom';
import { requestPlanAction } from '../components/planner/DraftGuard.jsx';
import { paths } from '../routes/paths.js';
import { useAuth } from '../stores/auth.js';

// Site navigation bar from the Figma prototype. Inside a trip it shows "← My trips" instead of the My trips tab.
export default function MainLayout() {
  const user = useAuth((state) => state.user);
  const logout = useAuth((state) => state.logout);
  const navigate = useNavigate();
  const tripMatch = useMatch({ path: '/trips/:tripId', end: false });
  const newTripMatch = useMatch('/trips/new');
  const inTrip = Boolean(tripMatch) && !newTripMatch;

  async function logOut() {
    try {
      await logout();
    } catch {
      // The store has already logged the user out locally; the server session expires on its own.
    }
    navigate(paths.login(), { replace: true });
  }

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line bg-ink">
        <div className="mx-auto flex h-[87px] max-w-[1440px] items-center gap-4 px-4 sm:gap-6 sm:px-6 md:px-12">
          <Link to={paths.trips()} className="shrink-0 text-2xl leading-none text-brand sm:text-[29px] md:w-[160px]">Jadoo.</Link>
          <nav aria-label="Main navigation" className="md:ml-10">
            {inTrip ? (
              <Link to={paths.trips()} className="text-sm whitespace-pre text-white">{'←  My trips'}</Link>
            ) : (
              <NavLink
                to={paths.trips()}
                end
                className={({ isActive }) => `border-b-2 pb-1 text-sm text-white ${isActive ? 'border-brand' : 'border-transparent'}`}
              >
                My trips
              </NavLink>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-4 md:gap-8">
            {user && <span className="hidden text-sm text-white sm:inline">{user.name}</span>}
            <button
              type="button"
              onClick={() => requestPlanAction(logOut)}
              className="h-11 shrink-0 cursor-pointer rounded-[9px] border border-line bg-white px-4 text-[13px] text-ink sm:w-28 sm:px-0"
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
