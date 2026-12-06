import { AdvancedMarker, APIProvider, Map, useMap } from '@vis.gl/react-google-maps';
import { googleMapsLocale } from '../../lib/googleMaps.js';
import { useEffect, useMemo, useState } from 'react';
import { connectorLine, layoutCards } from './cardLayout.js';
import MemoryCard, { MemoryMarker, MemoryPin } from './MemoryCard.jsx';

const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
// Advanced markers need a map ID. DEMO_MAP_ID works for development.
const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';

/**
 * Space around the pins when fitting the map, leaving room for the cards around them.
 * Capped as a share of the map size so small maps still zoom in far enough to separate the pins.
 */
function fitPadding(width, height) {
  return {
    top: Math.min(210, height * 0.35),
    bottom: Math.min(90, height * 0.15),
    left: Math.min(150, width * 0.2),
    right: Math.min(150, width * 0.2),
  };
}

// The legend's box in the map's top-left corner (see Legend), which cards must not cover.
const LEGEND_BOX = { left: 20, top: 20, width: 290, height: 40 };

/**
 * The current zoom and the visible map area in world pixels at that zoom.
 * Updated whenever the map stops moving. Null until the map is ready.
 */
function useMapView(map) {
  const [mapView, setMapView] = useState(null);
  useEffect(() => {
    if (!map) return undefined;
    const update = () => {
      const projection = map.getProjection();
      const zoom = map.getZoom();
      const center = map.getCenter();
      if (!projection || zoom === undefined || !center) return;
      const scale = 2 ** zoom;
      const centerPoint = projection.fromLatLngToPoint(center);
      const { clientWidth: width, clientHeight: height } = map.getDiv();
      const left = centerPoint.x * scale - width / 2;
      const top = centerPoint.y * scale - height / 2;
      setMapView({ projection, scale, view: { left, top, right: left + width, bottom: top + height } });
    };
    update();
    const listener = map.addListener('idle', update);
    return () => listener.remove();
  }, [map]);
  return mapView;
}

/** Numbered pins with photo cards placed so they do not cover each other (see cardLayout.js). */
function MemoryMarkers({ memories, selectedId, onSelect }) {
  const map = useMap();
  const mapView = useMapView(map);

  const offsets = useMemo(() => {
    if (!mapView) return null;
    const { projection, scale, view } = mapView;
    const pins = memories.map((memory) => {
      const point = projection.fromLatLngToPoint({ lat: memory.lat, lng: memory.lng });
      return { id: memory.eventId, x: point.x * scale, y: point.y * scale };
    });
    const legend = {
      left: view.left + LEGEND_BOX.left,
      top: view.top + LEGEND_BOX.top,
      right: view.left + LEGEND_BOX.left + LEGEND_BOX.width,
      bottom: view.top + LEGEND_BOX.top + LEGEND_BOX.height,
    };
    return layoutCards(pins, selectedId, { view, obstacles: [legend] });
  }, [mapView, memories, selectedId]);

  return memories.map((memory) => {
    const selected = memory.eventId === selectedId;
    const offset = offsets?.get(memory.eventId) ?? null;
    const line = offset && connectorLine(offset);
    return (
      <AdvancedMarker
        key={memory.eventId}
        position={{ lat: memory.lat, lng: memory.lng }}
        title={memory.name}
        zIndex={selected ? 1000 : memory.number}
        onClick={() => onSelect(memory.eventId)}
      >
        {/* Zero-size box at the pin centre; the pin, card, and connector are positioned around it. */}
        <div className="relative size-0">
          {line && (
            <svg className="pointer-events-none absolute top-0 left-0 overflow-visible" width="1" height="1" aria-hidden="true">
              <line {...line} className="stroke-brand" strokeWidth="2" strokeDasharray="4 4" />
            </svg>
          )}
          {offset && (
            <div className="absolute" style={{ left: offset.x, top: offset.y }}>
              <MemoryCard memory={memory} selected={selected} onSelect={() => onSelect(memory.eventId)} />
            </div>
          )}
          <div className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2">
            <MemoryPin number={memory.number} selected={selected} />
          </div>
        </div>
      </AdvancedMarker>
    );
  });
}

function FitToMemories({ memories }) {
  const map = useMap();
  useEffect(() => {
    if (!map || memories.length === 0) return;
    if (memories.length === 1) {
      map.setCenter({ lat: memories[0].lat, lng: memories[0].lng });
      map.setZoom(15);
      return;
    }
    const bounds = new window.google.maps.LatLngBounds();
    for (const memory of memories) bounds.extend({ lat: memory.lat, lng: memory.lng });
    const { clientWidth, clientHeight } = map.getDiv();
    map.fitBounds(bounds, fitPadding(clientWidth, clientHeight));
  }, [map, memories]);
  return null;
}

function Legend() {
  return (
    <p className="pointer-events-none absolute top-5 left-5 rounded-lg bg-white px-3 py-[11px] text-[11px] text-ink shadow-sm">
      Visited places only · Select a memory
    </p>
  );
}

/**
 * Map of visited places with a photo card beside each numbered pin (Figma 07).
 * Cards that do not fit without overlapping are hidden until their pin is selected.
 * Without VITE_GOOGLE_MAPS_API_KEY it shows the cards as a grid instead.
 */
export default function MemoryMap({ memories, selectedId, onSelect, center }) {
  if (!apiKey) {
    return (
      <div className="relative min-h-[550px] rounded-[18px] bg-mist p-5">
        <Legend />
        <div className="mt-16 rounded-lg border border-dashed border-line bg-white/70 px-4 py-3 text-[12px] text-muted">
          The map is not available because no Google Maps key is set. Add{' '}
          <code className="text-ink">VITE_GOOGLE_MAPS_API_KEY</code> to <code className="text-ink">apps/web/.env.local</code>{' '}
          and restart the dev server.
        </div>
        <ul className="mt-5 flex flex-wrap gap-5">
          {memories.map((memory) => (
            <li key={memory.eventId}>
              <MemoryMarker memory={memory} selected={memory.eventId === selectedId} onSelect={() => onSelect(memory.eventId)} />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="relative h-[550px] overflow-hidden rounded-[18px] bg-mist">
      <APIProvider apiKey={apiKey} {...googleMapsLocale}>
        <Map
          mapId={mapId}
          defaultCenter={center}
          defaultZoom={14}
          gestureHandling="cooperative"
          disableDefaultUI
          zoomControl
          clickableIcons={false}
          className="h-full w-full"
        >
          <MemoryMarkers memories={memories} selectedId={selectedId} onSelect={onSelect} />
          <FitToMemories memories={memories} />
        </Map>
      </APIProvider>
      <Legend />
    </div>
  );
}
