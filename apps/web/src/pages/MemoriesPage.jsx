import { useParams, useSearchParams } from 'react-router-dom';
import { paths } from '../routes/paths.js';
import Placeholder, { demo } from './Placeholder.jsx';

export default function MemoriesPage() {
  const { tripId } = useParams();
  const [searchParams] = useSearchParams();
  const date = searchParams.get('date') ?? 'all';

  return (
    <Placeholder
      title="Memory board"
      figma="07"
      links={[
        { label: 'Date picker: Whole trip', to: paths.memories(tripId) },
        { label: `Date picker: ${demo.date}`, to: paths.memories(tripId, { date: demo.date }) },
        { label: 'Select a memory', to: paths.memories(tripId, { date, event: demo.eventId }) },
        { label: 'Open event & gallery →', to: paths.event(tripId, demo.eventId) },
      ]}
    />
  );
}
