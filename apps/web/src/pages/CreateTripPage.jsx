import { paths } from '../routes/paths.js';
import Placeholder from './Placeholder.jsx';

export default function CreateTripPage() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <Placeholder
        title="Create a trip"
        figma="03 create"
        links={[
          { label: 'Cancel', to: paths.trips() },
          // After POST /api/trips succeeds, navigate to paths.explore(newTrip.id).
          { label: 'Create trip (goes to My trips until the API is connected)', to: paths.trips() },
        ]}
      />
    </main>
  );
}
