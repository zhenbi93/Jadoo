import { padNumber } from '../../lib/format.js';

/** Photo card for one memory (Figma 07 "memory card"). Selected cards get an orange border. */
export default function MemoryCard({ memory, selected, onSelect, className = '' }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`block w-[224px] cursor-pointer overflow-hidden rounded-xl bg-white p-[6px] text-left shadow-sm ${
        selected ? 'border-2 border-brand' : 'border border-line'
      } ${className}`}
    >
      {memory.coverPhotoUrl ? (
        <img src={memory.coverPhotoUrl} alt="" className="h-[104px] w-full rounded-[9px] object-cover" />
      ) : (
        <span className="flex h-[104px] items-center justify-center rounded-[9px] bg-mist text-[11px] text-muted">No photo yet</span>
      )}
      <span className="block px-[5px] pt-2 pb-[6px]">
        <span className="block truncate text-[13px] leading-[1.45] text-ink">{memory.name}</span>
        <span className="mt-1 block truncate text-[10px] leading-[1.45] whitespace-pre text-muted">
          {`${padNumber(memory.number)}  ·  ${memory.reflection ?? 'Visited'}`}
        </span>
      </span>
    </button>
  );
}

/** Numbered map pin (Figma "Stop 1"). */
export function MemoryPin({ number, selected }) {
  return (
    <span
      className={`flex size-[38px] items-center justify-center rounded-full border-[3px] border-white text-sm shadow ${
        selected ? 'bg-brand text-ink' : 'bg-ink text-white'
      }`}
    >
      {number}
    </span>
  );
}

/** A memory card above its numbered pin, joined by a dashed line. Used by the card grid shown without a map. */
export function MemoryMarker({ memory, selected, onSelect }) {
  return (
    <div className="flex flex-col items-center">
      <MemoryCard memory={memory} selected={selected} onSelect={onSelect} />
      <span className="h-5 border-l-2 border-dashed border-brand" />
      <MemoryPin number={memory.number} selected={selected} />
    </div>
  );
}
