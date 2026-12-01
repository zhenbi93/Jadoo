import { useParams } from 'react-router-dom';
import { paths } from '../routes/paths.js';
import Placeholder, { demo } from './Placeholder.jsx';

export default function ExpensesPage() {
  const { tripId } = useParams();

  return (
    <Placeholder
      title="Expense overview"
      figma="08"
      links={[
        { label: 'Date: Whole trip', to: paths.expenses(tripId) },
        { label: `Date: ${demo.date}`, to: paths.expenses(tripId, { date: demo.date }) },
        { label: 'Missing cost: Add cost in journal →', to: paths.journal(tripId, demo.date, { event: demo.eventId }) },
      ]}
    />
  );
}
