import { Link, useParams } from 'react-router-dom';
import { paths } from '../routes/paths.js';
import Placeholder, { demo } from './Placeholder.jsx';

export default function EventDetailPage() {
  const { tripId, eventId } = useParams();

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <Link to={paths.memories(tripId)} className="text-sm text-slate-600">← Memories</Link>
      <Placeholder
        title="Event & gallery"
        figma="07-1"
        links={[
          // Use the event's visitDate once the page loads GET /api/events/:eventId.
          { label: 'Edit in Journal →', to: paths.journal(tripId, demo.date, { event: eventId }) },
        ]}
      />
    </main>
  );
}
