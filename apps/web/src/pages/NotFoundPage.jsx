import { Link } from 'react-router-dom';
import { paths } from '../routes/paths.js';

export default function NotFoundPage() {
  return (
    <main className="mx-auto max-w-lg px-6 py-16 text-slate-900">
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="mt-4 text-slate-600">This page does not exist.</p>
      <Link to={paths.trips()} className="mt-6 inline-block text-orange-700 underline">Back to My trips</Link>
    </main>
  );
}
