import { placesLanguage } from './googleMaps.js';

/** Normalize Google Places (New) data separately from the user's event name. */
export function placeCandidate(place) {
  const lat = typeof place.location?.lat === 'function' ? place.location.lat() : place.location?.lat;
  const lng = typeof place.location?.lng === 'function' ? place.location.lng() : place.location?.lng;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error('This place has no map location. Try dropping a pin.');
  return { name: place.displayName || null, googlePlaceId: place.id || null, address: place.formattedAddress || `Coordinates: ${lat.toFixed(5)}, ${lng.toFixed(5)}`, lat, lng };
}
export const pinCandidate = ({ lat, lng }) => ({ name: null, googlePlaceId: null, address: `Coordinates: ${lat.toFixed(5)}, ${lng.toFixed(5)}`, lat, lng });

/** Move any stop to another position, retaining the relative order of all others. */
export function moveStop(events, id, targetId) {
  const from = events.findIndex(event => event.id === id);
  const to = events.findIndex(event => event.id === targetId);
  if (from < 0 || to < 0 || from === to) return events;
  const next = [...events];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

/** Standard Google encoded polyline (precision 5), returned as map coordinates. */
export function decodePolyline(encoded) {
  let index = 0, lat = 0, lng = 0;
  const points = [];
  function delta() {
    let value = 0, shift = 0, byte;
    do {
      if (index >= encoded.length || shift > 30) throw new Error('Invalid route geometry.');
      byte = encoded.charCodeAt(index++) - 63;
      value |= (byte & 31) << shift;
      shift += 5;
    } while (byte >= 32);
    return value & 1 ? ~(value >> 1) : value >> 1;
  }
  while (index < encoded.length) { lat += delta(); lng += delta(); points.push({ lat: lat / 1e5, lng: lng / 1e5 }); }
  return points;
}
export function routeSummary(route) {
  return `${(route.distanceMeters / 1000).toFixed(1)} km · ${Math.max(1, Math.round(route.durationSeconds / 60))} min driving`;
}

/** English result labels; retain the trip's geographic bias and user's query. */
export function placeSearchRequest(query, center) {
  return {
    textQuery: query.trim(), fields: ['id', 'displayName', 'formattedAddress', 'location'],
    language: placesLanguage,
    locationBias: { center, radius: 15000 }, maxResultCount: 8,
  };
}
