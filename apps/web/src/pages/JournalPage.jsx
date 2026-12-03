import { useParams } from 'react-router-dom';
import { paths } from '../routes/paths.js';
import Placeholder, { demo } from './Placeholder.jsx';

// Without :date, the real page picks a default day (today during the trip, otherwise day 1).
export default function JournalPage() {
  const { tripId, date = demo.date } = useParams();

  return (
    <Placeholder
      title="Travel journal"
      figma="06"
      links={[
        { label: `Day: ${demo.date}`, to: paths.journal(tripId, demo.date) },
        { label: "Today's places: select a place", to: paths.journal(tripId, date, { event: demo.eventId }) },
      ]}
    />
  );
}
