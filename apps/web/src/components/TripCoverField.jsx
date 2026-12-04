import { useRef, useState } from 'react';
import { defaultTripCover, getTripCoverImage } from '../lib/tripCovers.js';

const accepted = ['image/jpeg', 'image/png', 'image/webp'];
const maxBytes = 5 * 1024 * 1024;

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export default function TripCoverField({ trip, cover, onChange, reading, onReading, saving }) {
  const [error, setError] = useState(null);
  const fileInput = useRef(null);
  const source = cover?.dataUrl ?? getTripCoverImage(cover === null ? { ...trip, customCoverUrl: null } : trip);
  const hasCustomCover = Boolean(cover || (cover === undefined && trip?.customCoverUrl));

  async function choosePhoto(event) {
    const input = event.currentTarget;
    const [file] = input.files;
    input.value = '';
    if (!file) return;
    setError(null);
    if (!accepted.includes(file.type) || file.size > maxBytes) {
      setError('Choose a JPEG, PNG, or WebP photo up to 5 MB.');
      return;
    }

    onReading(true);
    try {
      const dataUrl = await readPhoto(file);
      const image = new Image();
      image.src = dataUrl;
      await image.decode();
      onChange({ name: file.name, mimeType: file.type, dataUrl });
    } catch {
      setError('This photo could not be opened. Choose a different image.');
    } finally {
      onReading(false);
    }
  }

  function changeSelection(next) {
    setError(null);
    onChange(next);
    fileInput.current.focus();
  }

  return (
    <fieldset className="create-trip-cover">
      <legend className="create-trip-location-label">Cover photo <span>Optional</span></legend>
      <div className="create-trip-cover-content">
        <img
          className={source === defaultTripCover ? 'trip-default-cover' : undefined}
          src={source}
          alt={source === defaultTripCover ? 'Default Earth cover' : 'Trip cover preview'}
        />
        <div className="create-trip-cover-details">
          <div className="create-trip-cover-caption">
            <p className="create-trip-cover-name" aria-live="polite">
              {cover?.name ?? (source === defaultTripCover ? 'Default cover' : 'Current cover')}
            </p>
            {!trip && !cover && (
              <p className="create-trip-location-note">If you skip this step, your trip will use the default Earth photo.</p>
            )}
            <p id="trip-cover-formats" className="create-trip-location-note">JPEG, PNG, or WebP up to 5 MB.</p>
          </div>
          <div className="create-trip-cover-actions">
            <input
              className="sr-only"
              id="trip-cover-file"
              ref={fileInput}
              type="file"
              accept={accepted.join(',')}
              aria-describedby="trip-cover-formats"
              disabled={saving || reading}
              onChange={choosePhoto}
            />
            <label htmlFor="trip-cover-file" className="create-trip-cover-button">
              {reading ? 'Opening photo…' : hasCustomCover ? 'Change photo' : 'Choose photo'}
            </label>
            {cover !== undefined ? (
              <button type="button" className="create-trip-cover-reset" disabled={saving || reading}
                onClick={() => changeSelection(undefined)}>
                {cover === null ? 'Undo removal' : 'Clear selection'}
              </button>
            ) : trip?.customCoverUrl && (
              <button type="button" className="create-trip-cover-reset" disabled={saving || reading}
                onClick={() => changeSelection(null)}>
                Remove custom cover
              </button>
            )}
          </div>
        </div>
      </div>
      {error && <p className="create-trip-error" role="alert">{error}</p>}
    </fieldset>
  );
}
