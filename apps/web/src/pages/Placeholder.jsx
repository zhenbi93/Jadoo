import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';

// Sample ids for links on placeholder pages. They match the demo data from `npm run db:seed`
// ("A Roman holiday" and its Colosseum event), so the links open real records.
export const demo = {
  tripId: '0f9a2c44-1b3d-4e5f-8a6b-7c8d9e0f1a2b',
  eventId: 'e1c0a3f2-6b4d-4c8e-9a1f-3d5e7f9b1c20',
  date: '2027-06-13',
};

// Temporary page body: shows the current URL values and the page's main navigation links.
// Replace each page's use of this component with the real page.
export default function Placeholder({ title, figma, links = [] }) {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const query = Object.fromEntries(searchParams);

  return (
    <section className="mt-8 rounded-lg border border-dashed border-slate-300 bg-white p-6">
      <p className="text-xs font-semibold tracking-wide text-orange-700 uppercase">
        Placeholder{figma && ` · Figma ${figma}`}
      </p>
      <h2 className="mt-2 text-2xl font-semibold">{title}</h2>

      <dl className="mt-4 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 font-mono text-sm">
        <dt className="text-slate-500">URL</dt>
        <dd>{location.pathname}{location.search}</dd>
        <dt className="text-slate-500">params</dt>
        <dd>{JSON.stringify(params)}</dd>
        <dt className="text-slate-500">query</dt>
        <dd>{JSON.stringify(query)}</dd>
      </dl>

      {links.length > 0 && (
        <nav className="mt-6" aria-label="Page links">
          <h3 className="text-sm font-semibold text-slate-600">Links on this page</h3>
          <ul className="mt-2 space-y-1">
            {links.map(({ label, to }) => (
              <li key={label}>
                <Link to={to} className="text-orange-700 underline">{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </section>
  );
}
