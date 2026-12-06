import { useEffect, useRef, useState } from 'react';
import { deleteTrip } from '../api/trips.js';

export default function DeleteTripDialog({ trip, onCancel, onDeleted }) {
  const dialog = useRef(null);
  const cancel = useRef(null);
  const deleting = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    cancel.current.focus();
    return () => element.close();
  }, []);

  async function confirmDelete() {
    if (deleting.current) return;
    deleting.current = true;
    setPending(true);
    setError(null);
    try {
      await deleteTrip(trip.id);
    } catch (error) {
      if (error.status !== 404) {
        setError(error.message);
        deleting.current = false;
        setPending(false);
        return;
      }
    }
    dialog.current?.close();
    onDeleted();
  }

  function cancelDelete() {
    if (deleting.current) return;
    dialog.current.close();
    onCancel();
  }

  return (
    <dialog
      className="trip-delete-dialog"
      ref={dialog}
      aria-labelledby="trip-delete-heading"
      aria-describedby="trip-delete-description"
      aria-busy={pending}
      onCancel={(event) => {
        event.preventDefault();
        cancelDelete();
      }}
    >
      <h2 id="trip-delete-heading">Delete this trip?</h2>
      <p id="trip-delete-description">
        This will permanently delete “{trip.name}” and its photos, journal entries, and expenses.
      </p>
      {error && <p className="trip-delete-error" role="alert">{error}</p>}
      <div className="trip-delete-actions">
        <button type="button" ref={cancel} disabled={pending} onClick={cancelDelete}>Cancel</button>
        <button type="button" className="trip-delete-confirm" disabled={pending} onClick={confirmDelete}>
          {pending ? 'Deleting…' : 'Delete trip'}
        </button>
      </div>
    </dialog>
  );
}
