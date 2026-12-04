import { AdvancedMarker, APIProvider, Map, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { useEffect, useMemo, useRef, useState } from 'react';
import { decodePolyline, pinCandidate, placeCandidate, placeSearchRequest } from '../../lib/plannerMap.js';
import { googleMapsLocale } from '../../lib/googleMaps.js';
import { Field, inputStyle, secondaryButton } from './Modal.jsx';

function PlaceSearch({ center, onCandidate, disabled }) {
  const places = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [state, setState] = useState({ status: 'idle', results: [], error: '' });
  const generation = useRef(0);
  useEffect(() => () => { generation.current++; }, []);
  async function search(e) {
    e.preventDefault();
    if (!query.trim() || !places || disabled) return;
    const request = ++generation.current;
    setState({ status: 'loading', results: [], error: '' });
    try {
      const { places: results } = await places.Place.searchByText(placeSearchRequest(query, center));
      if (request === generation.current) setState({ status: 'success', results: results.map(placeCandidate), error: '' });
    } catch { if (request === generation.current) setState({ status: 'error', results: [], error: 'Place search is unavailable. Try again or drop a pin.' }); }
  }
  return <div className="mb-3 rounded-xl border border-line bg-white p-3">
    <form onSubmit={search} className="flex items-end gap-3">
      <div className="min-w-0 flex-1"><Field label="Search a place or address"><input className={inputStyle} value={query} placeholder="Place name or address" onChange={e => { generation.current++; setQuery(e.target.value); setState({ status: 'idle', results: [], error: '' }); }} /></Field></div>
      <button className={secondaryButton} disabled={!places || disabled || state.status === 'loading' || !query.trim()}>{state.status === 'loading' ? 'Searching…' : 'Search'}</button>
    </form>
    {state.error && <p role="alert" className="mt-3 text-sm text-rust">{state.error}</p>}
    {state.status === 'success' && !state.results.length && <p role="status" className="mt-3 text-sm text-muted">No matching places. Try another search or drop a pin.</p>}
    {!!state.results.length && <ul aria-label="Place results" className="mt-3 max-h-60 overflow-y-auto divide-y divide-line">{state.results.map((place, index) => <li key={place.googlePlaceId ?? index}><button disabled={disabled} className="w-full cursor-pointer rounded-lg px-2 py-3 text-left hover:bg-peach disabled:opacity-50" onClick={() => { onCandidate(place); setState({ status: 'idle', results: [], error: '' }); }}><span className="block text-sm">{place.name}</span><span className="text-xs text-muted">{place.address}</span></button></li>)}</ul>}
  </div>;
}

function MapContents({ events, selectedId, candidate, polyline, stale }) {
  const map = useMap();
  const routePath = useMemo(() => { try { return polyline ? decodePolyline(polyline) : []; } catch { return []; } }, [polyline]);
  const positions = [...events.map(event => event.place), ...routePath];
  const boundsKey = JSON.stringify(positions.map(({ lat, lng }) => [lat, lng]));
  useEffect(() => {
    if (!map || !positions.length) return;
    if (positions.length === 1) { map.setCenter(positions[0]); map.setZoom(15); }
    else { const bounds = new window.google.maps.LatLngBounds(); positions.forEach(point => bounds.extend(point)); map.fitBounds(bounds, 55); }
  }, [map, boundsKey]);
  useEffect(() => { if (map && candidate) { map.panTo(candidate); map.setZoom(Math.max(map.getZoom() ?? 14, 15)); } }, [map, candidate]);
  useEffect(() => {
    if (!map || !routePath.length) return;
    const line = new window.google.maps.Polyline({ map, path: routePath, strokeColor: stale ? '#5d6879' : '#b23d00', strokeOpacity: stale ? 0.5 : 0.9, strokeWeight: 4 });
    return () => line.setMap(null);
  }, [map, routePath, stale]);
  useEffect(() => { const selected = events.find(event => event.id === selectedId); if (map && selected) map.panTo(selected.place); }, [map, selectedId]);
  return null;
}

export default function PlanningMap({ events = [], selectedId, onSelect, trip, candidate, onCandidate, dropping = false, searchable = false, disabled = false, polyline, stale = false }) {
  const apiKey = import.meta.env?.VITE_GOOGLE_MAPS_API_KEY;
  const [failed, setFailed] = useState(false);
  const center = { lat: trip.lat ?? events[0]?.place.lat ?? 0, lng: trip.lng ?? events[0]?.place.lng ?? 0 };
  if (!apiKey || failed) return <div role="status" className="flex min-h-[426px] items-center justify-center rounded-[18px] bg-mist p-8 text-center text-sm text-muted">Map unavailable. Saved events remain available in the list. {failed ? 'Please retry by reloading the page.' : 'Map configuration is needed for search and pin placement.'}</div>;
  return <APIProvider apiKey={apiKey} {...googleMapsLocale} onError={() => setFailed(true)}>
    {searchable && <PlaceSearch center={center} onCandidate={onCandidate} disabled={disabled} />}
    <div className="relative h-[426px] overflow-hidden rounded-[18px] bg-mist md:h-[522px]">
      <Map mapId={import.meta.env?.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID'} defaultCenter={center} defaultZoom={13} gestureHandling="cooperative" disableDefaultUI zoomControl clickableIcons={false} className="h-full w-full" onClick={e => { if (dropping && !disabled && e.detail.latLng) onCandidate(pinCandidate(e.detail.latLng)); }}>
        {events.map((event, index) => <AdvancedMarker key={event.id} position={event.place} title={`${index + 1}. ${event.name}`} onClick={() => !disabled && onSelect?.(event.id)} zIndex={event.id === selectedId ? 100 : index + 1}><button aria-label={`Select ${event.name}`} className={`flex size-[38px] cursor-pointer items-center justify-center rounded-full border-[3px] border-white text-sm text-white shadow ${event.id === selectedId ? 'bg-brand' : 'bg-ink'}`}>{index + 1}</button></AdvancedMarker>)}
        {candidate && <AdvancedMarker position={candidate} title="Unsaved location"><span className="flex size-10 items-center justify-center rounded-full border-[3px] border-white bg-brand text-white shadow">+</span></AdvancedMarker>}
        <MapContents events={events} selectedId={selectedId} candidate={candidate} polyline={polyline} stale={stale} />
      </Map>
      <p className="pointer-events-none absolute bottom-8 left-3 rounded bg-white px-3 py-2 text-xs text-muted">{dropping ? 'Click the map to preview a location. Nothing is saved yet.' : 'Select a numbered pin to view its event.'}</p>
    </div>
  </APIProvider>;
}
