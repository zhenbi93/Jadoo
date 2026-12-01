import { useParams } from 'react-router-dom';
import { paths } from '../routes/paths.js';
import Placeholder, { demo } from './Placeholder.jsx';

// Without :date, the real page picks a default day (today during the trip, otherwise day 1).
export default function ItineraryPage() {
  const { tripId, date = demo.date } = useParams();

  return (
    <Placeholder
      title="Daily itinerary"
      figma="05"
      links={[
        { label: `Day tab: ${demo.date}`, to: paths.itinerary(tripId, demo.date) },
        { label: 'Day tab: Unscheduled', to: paths.itinerary(tripId, 'unscheduled') },
        { label: 'Route mode: Driving', to: paths.itinerary(tripId, date, { mode: 'driving' }) },
        { label: 'Route mode: Walking', to: paths.itinerary(tripId, date, { mode: 'walking' }) },
        { label: 'Route mode: Cycling', to: paths.itinerary(tripId, date, { mode: 'cycling' }) },
        { label: 'Empty day: Find a place', to: paths.explore(tripId) },
      ]}
    />
  );
}
