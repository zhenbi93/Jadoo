import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import PageMessage, { RetryButton } from '../components/PageMessage.jsx';
import { useAuth } from '../stores/auth.js';
import { paths } from './paths.js';

/** Layout route: renders its children only for a logged-in user, otherwise redirects to /login?next=… */
export default function RequireAuth() {
  const status = useAuth((state) => state.status);
  const error = useAuth((state) => state.error);
  const load = useAuth((state) => state.load);
  const location = useLocation();

  useEffect(() => {
    if (status === 'unknown') void load();
  }, [status, load]);

  if (status === 'authenticated') return <Outlet />;
  if (status === 'anonymous') {
    return <Navigate to={paths.login({ next: `${location.pathname}${location.search}` })} replace />;
  }

  return (
    <main className="mx-auto max-w-lg px-6 py-24">
      {status === 'error' ? (
        <PageMessage title="Could not reach Jadoo" action={<RetryButton onClick={load} />}>
          {error?.message}
        </PageMessage>
      ) : (
        <PageMessage title="Loading…" />
      )}
    </main>
  );
}
