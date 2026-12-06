import { calculateRoute } from '../../api/routes.js';
import { routeSummary } from '../../lib/plannerMap.js';
import { useMutation } from '../../lib/useMutation.js';
import { primaryButton } from './Modal.jsx';

export default function RoutePanel({ tripId, date, stops, data, sorting, onChanged }) {
  const mutation = useMutation();
  const unscheduled = date === 'unscheduled';
  const insufficient = stops < 2 || unscheduled;
  const status = sorting ? 'stale' : data?.status;
  return <div className="mt-3 rounded-xl border border-line bg-white p-4" aria-label="Driving route">
    <div className="flex flex-wrap items-center justify-between gap-3"><div>
      <p className="text-sm">{insufficient ? (unscheduled ? 'Choose a day to connect these places.' : 'At least two stops are needed for a route.') : data?.route ? routeSummary(data.route) : 'Connect your stops with a driving route.'}</p>
      {!insufficient && <p role="status" className="mt-1 text-xs text-muted">{mutation.pending ? 'Updating your route…' : status === 'up_to_date' ? 'Route is up to date.' : status === 'stale' ? 'Stops changed. Update the route to match your plan.' : 'No route calculated yet.'}</p>}
    </div>
    {!insufficient && <button className={primaryButton} disabled={mutation.pending || sorting || stops > 27 || !data} onClick={() => mutation.run(async () => {
      try { return await calculateRoute(tripId, date); }
      catch (error) { if (error.code === 'ROUTE_CHANGED') onChanged(); throw error; }
    }, onChanged)}>{mutation.pending ? 'Updating…' : mutation.error ? 'Retry route' : 'Update route'}</button>}
    </div>
    <p className="mt-3 text-[11px] text-muted">Driving only · excludes time at stops · uses average traffic conditions</p>
    {stops > 27 && <p className="mt-2 text-sm text-rust">A route supports at most 27 stops. Move some stops to another day.</p>}
    {mutation.error && <p role="alert" className="mt-3 text-sm text-rust">{mutation.error.message} Your events and their order stay saved.</p>}
  </div>;
}
