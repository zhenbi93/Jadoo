import { Link } from 'react-router-dom';

/** Full-width message for loading, empty, error, and not-found states. */
export default function PageMessage({ title, children, action }) {
  return (
    <div className="rounded-2xl border border-line bg-white px-6 py-12 text-center" role="status">
      <p className="font-serif text-xl font-bold">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</div>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** "Try again" button for error messages. */
export function RetryButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="cursor-pointer rounded-[9px] border border-line bg-white px-5 py-2.5 text-[13px]"
    >
      Try again
    </button>
  );
}

/** Message for a `?date=` value in the URL that is not a "YYYY-MM-DD" date. */
export function InvalidDateMessage({ backTo }) {
  return (
    <PageMessage
      title="Date not found"
      action={<Link to={backTo} className="text-sm text-rust underline">Show the whole trip</Link>}
    >
      The date in the link is not valid.
    </PageMessage>
  );
}

/** Message for a failed request: "not found" for 404, otherwise the error with a retry button. */
export function RequestError({ error, notFoundTitle = 'Not found', backTo, backLabel }) {
  if (error?.status === 404) {
    return (
      <PageMessage
        title={notFoundTitle}
        action={backTo && <Link to={backTo} className="text-sm text-rust underline">{backLabel}</Link>}
      >
        It may have been deleted, or the link may be wrong.
      </PageMessage>
    );
  }
  return (
    <PageMessage title="Something went wrong" action={<RetryButton onClick={() => window.location.reload()} />}>
      {error?.message}
    </PageMessage>
  );
}
