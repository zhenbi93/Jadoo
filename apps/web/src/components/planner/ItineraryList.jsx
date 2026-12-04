import { useEffect, useRef, useState } from 'react';
import { reorderEvents } from '../../api/events.js';
import { categoryLabels, formatMoney, statusLabels } from '../../lib/format.js';
import { moveStop } from '../../lib/plannerMap.js';

export default function ItineraryList({ events, trip, date, selectedId, onSelect, onMove, onChanged, onOrderPreview }) {
  const [ordered, setOrdered] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const dragId = useRef(null);
  const busy = useRef(false);
  const items = ordered ?? events;
  useEffect(() => { setOrdered(null); }, [events]);
  async function reorder(id, targetId) {
    if (busy.current) return;
    const next = moveStop(items, id, targetId);
    if (next === items) return;
    busy.current = true; setPending(true); setError(''); setOrdered(next); onOrderPreview(next);
    try {
      const result = await reorderEvents(trip.id, date, next.map(event => event.id));
      setOrdered(result.events); onOrderPreview(result.events); onChanged();
    } catch (failure) { setOrdered(null); onOrderPreview(null); setError(failure.message); onChanged(); }
    finally { busy.current = false; setPending(false); }
  }
  return <div>
    <ol aria-label="Planned stops" aria-busy={pending} className="space-y-3">
      {items.map((event, index) => <li key={event.id} draggable={!pending} onDragStart={e => { dragId.current = event.id; e.dataTransfer.setData('text/plain', event.id); e.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => { dragId.current = null; }} onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }} onDrop={e => { e.preventDefault(); const id = dragId.current ?? e.dataTransfer.getData('text/plain'); dragId.current = null; reorder(id, event.id); }} className={`rounded-xl border bg-white p-4 ${selectedId === event.id ? 'border-brand' : 'border-line'}`}>
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="mt-1 cursor-grab text-muted">⠿</span><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-sm text-white">{index + 1}</span>
          <button className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => onSelect(event.id)}><span className="block text-sm font-medium">{event.name}</span><span className="mt-1 block text-[11px] text-muted">{statusLabels[event.status]} · {categoryLabels[event.category]} · {event.estimatedCostCents === null ? 'Unknown estimate' : `${formatMoney(event.estimatedCostCents, trip.currency)} estimated`}</span>{event.planningNote && <span className="mt-1 block truncate text-xs text-muted">{event.planningNote}</span>}</button>
        </div>
        <div className="mt-3 flex gap-3 pl-7 text-xs text-rust">
          <button disabled={pending || index === 0} aria-label={`Move ${event.name} up`} className="cursor-pointer disabled:opacity-30" onClick={() => reorder(event.id, items[index - 1].id)}>↑ Up</button>
          <button disabled={pending || index === items.length - 1} aria-label={`Move ${event.name} down`} className="cursor-pointer disabled:opacity-30" onClick={() => reorder(event.id, items[index + 1].id)}>↓ Down</button>
          <button disabled={pending} className="ml-auto cursor-pointer" aria-label={`Change day for ${event.name}`} onClick={() => onMove(event)}>Move day…</button>
        </div>
      </li>)}
    </ol>
    <p className="mt-3 text-xs text-muted">{pending ? 'Saving stop order…' : 'Drag stops or use Up / Down to change their planned order.'}</p>
    {error && <p role="alert" className="mt-3 text-sm text-rust">{error} The saved list is being reloaded.</p>}
  </div>;
}
