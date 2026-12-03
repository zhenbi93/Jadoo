import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getEvent } from '../../api/events.js';
import { formatLongDate, padNumber } from '../../lib/format.js';
import { useApiData } from '../../lib/useApiData.js';
import { paths } from '../../routes/paths.js';

/** "Selected memory" panel (Figma 07). Loads the event to show its photos and captions. */
export default function MemoryPanel({ tripId, memory }) {
  const { status, data } = useApiData((signal) => getEvent(memory.eventId, signal), [memory.eventId]);
  const photos = data?.event?.id === memory.eventId ? data.event.photos : [];
  const [photoIndex, setPhotoIndex] = useState(0);
  const photo = photos[Math.min(photoIndex, photos.length - 1)];

  const when = [formatLongDate(memory.visitDate), memory.visitTime, 'Visited'].filter(Boolean).join('  ·  ');

  return (
    <aside className="flex flex-col rounded-2xl border border-line bg-white p-[23px] lg:h-[550px]" aria-labelledby="selected-memory-heading">
      <p className="text-[11px] whitespace-pre text-rust uppercase">{`Selected memory  /  ${padNumber(memory.number)}`}</p>
      <h2 id="selected-memory-heading" className="mt-3 font-serif text-[28px] leading-[1.45] font-bold">{memory.name}</h2>
      <p className="mt-[3px] text-xs whitespace-pre text-ocean">{when}</p>

      <div className="mt-[17px] h-[219px] shrink-0 overflow-hidden rounded-[9px] bg-mist">
        {photo ? (
          <img src={photo.url} alt={photo.caption ?? `Photo from ${memory.name}`} className="h-full w-full object-cover" />
        ) : (
          <p className="flex h-full items-center justify-center text-xs text-muted">
            {status === 'loading' ? 'Loading photos…' : 'No photos for this visit yet.'}
          </p>
        )}
      </div>

      <div className="mt-[14px] flex items-center gap-3 text-[11px] text-muted">
        <p className="min-w-0 flex-1 truncate whitespace-pre">
          {photo
            ? `${photos.indexOf(photo) + 1} / ${photos.length} photos${photo.caption ? `  ·  ${photo.caption}` : ''}`
            : `${memory.photoCount} photos`}
        </p>
        {photos.length > 1 && (
          <div className="flex gap-1">
            <button type="button" aria-label="Previous photo" onClick={() => setPhotoIndex((photos.indexOf(photo) - 1 + photos.length) % photos.length)} className="cursor-pointer rounded border border-line px-2">‹</button>
            <button type="button" aria-label="Next photo" onClick={() => setPhotoIndex((photos.indexOf(photo) + 1) % photos.length)} className="cursor-pointer rounded border border-line px-2">›</button>
          </div>
        )}
      </div>

      {memory.reflection && (
        <blockquote className="mt-[18px] line-clamp-3 text-sm leading-[1.45] text-ink">“{memory.reflection}”</blockquote>
      )}

      <Link
        to={paths.event(tripId, memory.eventId)}
        className="mt-6 flex h-11 shrink-0 items-center justify-center rounded-[9px] bg-brand text-[13px] whitespace-pre text-ink lg:mt-auto"
      >
        {'Open event & gallery  →'}
      </Link>
    </aside>
  );
}
