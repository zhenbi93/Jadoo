import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { paths, safeNextPath } from '../../routes/paths.js';
import { useAuth } from '../../stores/auth.js';

/**
 * Shared state for the login and register pages: checks the session once and returns where to go
 * afterwards (`?next=`, if it is an internal path, otherwise My trips).
 */
export function useGuestPage() {
  const status = useAuth((state) => state.status);
  const load = useAuth((state) => state.load);
  const [searchParams] = useSearchParams();
  const rawNext = safeNextPath(searchParams.get('next'));

  useEffect(() => {
    if (status === 'unknown') void load();
  }, [status, load]);

  return { status, next: rawNext ?? paths.trips(), rawNext };
}

const highlights = [
  { title: 'Plan on a map', text: 'Pin the places you want to see and shape them into days.' },
  { title: 'Record what happened', text: 'Notes, photos, and costs for every stop along the way.' },
  { title: 'Look back', text: 'A memory board and an expense overview when you get home.' },
];

// Decorative route line with three pins for the brand panel.
function RouteArt() {
  return (
    <svg viewBox="0 0 320 120" className="h-auto w-full max-w-[340px]" aria-hidden="true">
      <path
        d="M20 95 C 80 20, 130 110, 170 60 S 260 15, 300 40"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="2 8"
        strokeLinecap="round"
        className="text-white/40"
      />
      {[[20, 95], [170, 60], [300, 40]].map(([x, y], index) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <circle r="11" className={index === 2 ? 'fill-brand' : 'fill-ocean'} />
          <circle r="4" className="fill-white" />
        </g>
      ))}
    </svg>
  );
}

/** Two-column page for login and registration: brand panel on the left, form card on the right. */
export default function AuthLayout({ eyebrow, title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-ink px-12 py-12 text-white lg:flex lg:flex-col xl:px-16">
        <Link to={paths.home()} className="text-[29px] leading-none text-brand">Jadoo.</Link>

        <div className="my-auto max-w-[440px] py-12">
          <p className="text-[11px] tracking-wide text-brand uppercase">Your travel notebook</p>
          <p className="mt-4 font-serif text-[38px] leading-[1.3] font-bold">
            Every trip, from the first pin to the last photo.
          </p>
          <div className="mt-10"><RouteArt /></div>
          <ul className="mt-10 space-y-5">
            {highlights.map(({ title: itemTitle, text }) => (
              <li key={itemTitle} className="flex gap-3">
                <span className="mt-[7px] size-2 shrink-0 rounded-full bg-brand" aria-hidden="true" />
                <div>
                  <p className="text-sm">{itemTitle}</p>
                  <p className="mt-0.5 text-[13px] text-white/65">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-[11px] text-white/45">© Jadoo travel notebook</p>
        <div className="pointer-events-none absolute -right-24 -bottom-24 size-72 rounded-full bg-brand/10" aria-hidden="true" />
      </aside>

      <main className="flex flex-col items-center justify-center px-5 py-12 sm:px-8">
        <Link to={paths.home()} className="mb-8 text-[29px] leading-none text-brand lg:hidden">Jadoo.</Link>
        <div className="w-full max-w-[440px] rounded-2xl border border-line bg-white px-6 py-9 shadow-[0_12px_40px_-24px_rgba(19,41,75,0.35)] sm:px-10">
          {eyebrow && <p className="text-[11px] tracking-wide text-rust uppercase">{eyebrow}</p>}
          <h1 className="mt-3 font-serif text-[31px] leading-[1.3] font-bold">{title}</h1>
          {subtitle && <p className="mt-2 text-[13px] text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
        {footer && <div className="mt-6 text-[13px] text-muted">{footer}</div>}
      </main>
    </div>
  );
}
