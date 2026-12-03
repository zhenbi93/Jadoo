import { useParams } from 'react-router-dom';
import { paths } from '../routes/paths.js';
import Placeholder, { demo } from './Placeholder.jsx';

export default function ExplorePage() {
  const { tripId } = useParams();

  return (
    <Placeholder
      title="Explore"
      figma="04"
      links={[
        { label: 'Select a map pin', to: paths.explore(tripId, { event: demo.eventId }) },
        { label: 'Saved event: View itinerary', to: paths.itinerary(tripId, demo.date) },
        { label: 'Open event details', to: paths.event(tripId, demo.eventId) },
      ]}
    />
  );
}
