import { useOutletContext, useSearchParams } from 'react-router-dom';
import PlannerEventDialog from './PlannerEventDialog.jsx';

/** The URL chooses an existing event; closing preserves date/mode context. */
export default function SelectedEventDialog({ onChanged }) {
  const { trip } = useOutletContext();
  const [query, setQuery] = useSearchParams();
  const eventId = query.get('event');
  if (!eventId) return null;
  function close() {
    const next = new URLSearchParams(query);
    next.delete('event');
    setQuery(next, { replace: true });
  }
  return <PlannerEventDialog key={eventId} trip={trip} eventId={eventId} onClose={close} onChanged={onChanged} />;
}
