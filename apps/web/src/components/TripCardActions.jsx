import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

export default function TripCardActions({ trip, editTo, onDelete }) {
  const [open, setOpen] = useState(false);
  const actions = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return;

    function dismiss(event) {
      if (!actions.current?.contains(event.target)) setOpen(false);
    }

    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);

  return (
    <div
      className="trip-card-actions"
      ref={actions}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.stopPropagation();
          setOpen(false);
          trigger.current.focus();
        }
      }}
    >
      <button
        type="button"
        className="trip-card-actions-toggle"
        ref={trigger}
        aria-label={`Actions for ${trip.name}`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden="true">•••</span>
      </button>
      {open && (
        <div className="trip-card-actions-menu">
          <Link to={editTo}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="m16 3 5 5M3 21l5-1L21 7l-4-4L4 16l-1 5Z" strokeLinejoin="round" />
            </svg>
            Edit trip
          </Link>
          <button type="button" onClick={() => {
            setOpen(false);
            onDelete(trip, trigger.current);
          }}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Delete trip
          </button>
        </div>
      )}
    </div>
  );
}
