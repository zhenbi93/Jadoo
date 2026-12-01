import { paths } from '../routes/paths.js';
import Placeholder, { demo } from './Placeholder.jsx';

export default function TripsPage() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <Placeholder
        title="My trips"
        figma="03"
        links={[
          { label: '+ Create trip', to: paths.newTrip() },
          { label: 'Trip card: Open →', to: paths.trip(demo.tripId) },
          { label: 'Happening now: Continue today →', to: paths.itinerary(demo.tripId, demo.date) },
          { label: 'Filter: All trips', to: paths.trips({ filter: 'all' }) },
          { label: 'Filter: Upcoming', to: paths.trips({ filter: 'upcoming' }) },
          { label: 'Filter: Past', to: paths.trips({ filter: 'past' }) },
        ]}
      />
    </main>
  );
}
